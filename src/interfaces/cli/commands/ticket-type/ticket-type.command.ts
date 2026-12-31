import {existsSync} from "node:fs";
import {readFile} from "node:fs/promises";
import {extname, resolve as resolvePath} from "node:path";
import {createCommand} from "../../utils/command-factory.js";
import {select, input, confirm} from "@inquirer/prompts";
import chalk from "chalk";
import {Logger} from "../../../../infrastructure/adapters/logger/logger.js";
import {resolveAuditNames, formatAuditDate, toAuditCells, AUDIT_DETAIL_COLUMNS, type AuditNames} from "../../utils/audit.js";
import {resolveColumns} from "../../utils/columns.js";
import {UserRepository} from "../../../../infrastructure/databases/sqlite/repositories/user.repository.js";
import {printMutationResult, countFilledFields, countChangedFields} from "../../utils/mutation-result.js";
import {grayHint} from "../../utils/prompt-style.js";
import {CliActingUserAdapter} from "../../../../infrastructure/adapters/acting-user/cli-acting-user.adapter.js";
import {DbContext} from "../../../../infrastructure/databases/db-context.js";
import {TicketTypeRepository} from "../../../../infrastructure/databases/sqlite/repositories/ticket-type.repository.js";
import {TicketRepository} from "../../../../infrastructure/databases/sqlite/repositories/ticket.repository.js";
import {
    TicketFieldRepository
} from "../../../../infrastructure/databases/sqlite/repositories/ticket-field.repository.js";
import {OrganizationRepository} from "../../../../infrastructure/databases/sqlite/repositories/organization.repository.js";
import {ProjectRepository} from "../../../../infrastructure/databases/sqlite/repositories/project.repository.js";
import {TicketTypeColorEnum} from "../../../../core/entities/ticket-type/ticket-type-color.enum.js";
import type {CreateTicketField} from "../../../../core/entities/ticket-field/create/create-ticket-field.entity.js";
import type {TicketField} from "../../../../core/entities/ticket-field/ticket-field.entity.js";
import {TicketFieldTypeEnum} from "../../../../core/entities/ticket-field/ticket-field-type.enum.js";
import {promptForScope} from "../../utils/scope-prompt.js";
import type {Id} from "../../../../core/data/id.type.js";
import type {TicketType} from "../../../../core/entities/ticket-type/ticket-type.entity.js";
import type {Organization} from "../../../../core/entities/organization/organization.entity.js";
import type {Project} from "../../../../core/entities/project/project.entity.js";
import {formatRows, writeOutput, renderForDisplay, resolveOutputFormat, formatListTotals, formatList, type OutputFormat} from "../../utils/output-formatter.js";
import {parseFilterOption} from "../../utils/filter-parser.js";
import {applyFilters} from "../../utils/apply-filters.js";
import {resolveInputOrPrintError} from "../../utils/resolve-input.js";
import {loadDefaultOutputFormat} from "../../utils/default-output-format.js";
import {
    updateTicketTypeInputSchema,
    applyTicketTypeInputSchema,
} from "../../../../core/entities/ticket-type/ticket-type.input-schema.js";
import {AddFieldToTicketTypeUseCase} from "../../../../application/use-cases/ticket-type/add-field-to-ticket-type.use-case.js";
import {RemoveFieldFromTicketTypeUseCase} from "../../../../application/use-cases/ticket-type/remove-field-from-ticket-type.use-case.js";
import {UpdateFieldOfTicketTypeUseCase} from "../../../../application/use-cases/ticket-type/update-field-of-ticket-type.use-case.js";
import {updateTicketFieldInputSchema, type UpdateTicketFieldInput} from "../../../../core/entities/ticket-field/ticket-field.input-schema.js";
import {markdownTableToObject, MarkdownTableError} from "../../utils/markdown-table.js";

const TICKET_TYPE_COLUMNS = ["color", "slug", "name", "createdAt", "fields"];
const TICKET_TYPE_LIST_COLUMNS = [...TICKET_TYPE_COLUMNS, ...AUDIT_DETAIL_COLUMNS];
const TICKET_TYPE_DETAIL_COLUMNS = [...TICKET_TYPE_COLUMNS, "scope", ...AUDIT_DETAIL_COLUMNS];

const COLOR_EMOJI: Record<TicketTypeColorEnum, string> = {
    [TicketTypeColorEnum.RED]: "🟥",
    [TicketTypeColorEnum.ORANGE]: "🟧",
    [TicketTypeColorEnum.YELLOW]: "🟨",
    [TicketTypeColorEnum.GREEN]: "🟩",
    [TicketTypeColorEnum.BLUE]: "🟦",
    [TicketTypeColorEnum.PURPLE]: "🟪",
    [TicketTypeColorEnum.BROWN]: "🟫",
    [TicketTypeColorEnum.WHITE]: "⬜",
    [TicketTypeColorEnum.BLACK]: "⬛",
};

type ListOptions = {
    format?: OutputFormat;
    json?: boolean;
    md?: boolean;
    output?: string;
    filter?: string;
    columns?: string;
};

type ScopeDisambiguationOptions = {
    organization?: string;
    project?: string;
};

/**
 * Describes an organization or project's slug, for the "scope" column.
 * @param type - The ticket type to describe.
 * @param organizations - The known organizations, used to resolve `organizationId`.
 * @param projects - The known projects, used to resolve `projectId`.
 * @returns A human-readable scope label.
 */
function describeScope(type: TicketType, organizations: Organization[], projects: Project[]): string {
    if (type.organizationId !== null) {
        const organization = organizations.find(candidate => candidate.id === type.organizationId);
        return `organization:${organization?.slug ?? type.organizationId}`;
    }

    const project = projects.find(candidate => candidate.id === type.projectId);
    return `project:${project?.slug ?? type.projectId}`;
}

/**
 * Projects a ticket type entity into a flat, displayable row (the `fields` column is a single total, e.g. `3 fields`).
 * @param type - The ticket type to project.
 * @param fieldCountByTicketTypeId - Number of fields declared by each ticket type.
 * @param audit - Names of the creator and of the last modifier (ADR-0007), empty when unknown.
 * @returns The displayable row.
 */
function toDisplayRow(type: TicketType, fieldCountByTicketTypeId: Map<Id, number>, audit: AuditNames): Record<string, unknown> {
    return {
        color: COLOR_EMOJI[type.color],
        slug: type.slug,
        name: type.name,
        createdAt: type.createdAt.toISOString().slice(0, 10),
        fields: formatListTotals([{label: "fields", count: fieldCountByTicketTypeId.get(type.id) ?? 0}]),
        ...toAuditCells(type, audit),
    };
}

/**
 * Describes a single declared field, for the detailed `fields` list shown
 * by `cat` (Phase 32): name, type, required/optional, default value.
 * @param field - The field to describe.
 * @returns A human-readable, single-line description of the field.
 */
function formatFieldDetail(field: TicketField): string {
    const typeName = TicketFieldTypeEnum[field.type];
    const requiredness = field.required ? "required" : "optional";
    const defaultValue = field.content?._value ?? null;
    const defaultLabel = defaultValue === null ? "none" : String(defaultValue);

    return `${field.name} (${typeName}, ${requiredness}, default: ${defaultLabel})`;
}

/**
 * Projects a ticket type entity into a displayable row including its
 * organization/project scope and the full detail of its declared fields,
 * for the detail ("cat") view — unlike `ls` (Phase 31), which only shows a
 * total.
 * @param type - The ticket type to project.
 * @param fieldCountByTicketTypeId - Number of fields declared by each ticket type.
 * @param organizations - The known organizations, used to resolve the scope.
 * @param projects - The known projects, used to resolve the scope.
 * @param fieldsForType - The fields declared by this specific ticket type.
 * @param audit - Names of the creator and of the last modifier (ADR-0007), empty when unknown.
 * @returns The displayable row, with "scope", a detailed "fields" list and the audit columns.
 */
function toDetailRow(
    type: TicketType,
    fieldCountByTicketTypeId: Map<Id, number>,
    organizations: Organization[],
    projects: Project[],
    fieldsForType: TicketField[],
    audit: AuditNames,
): Record<string, unknown> {
    return {
        ...toDisplayRow(type, fieldCountByTicketTypeId, audit),
        fields: formatList(fieldsForType.map(formatFieldDetail)),
        scope: describeScope(type, organizations, projects),
    };
}

/**
 * Filters, formats and renders already-projected rows, either to the
 * standard output or to a file.
 * @param rows - The rows to render.
 * @param columns - The columns to display, in order.
 * @param options - Rendering options (format, output file, filter).
 * @param defaultFormat - Persisted default format, only passed by the listing commands.
 */
async function renderRows(rows: Record<string, unknown>[], columns: string[], options: ListOptions, defaultFormat?: OutputFormat): Promise<void> {
    const resolved = resolveOutputFormat(options, defaultFormat);

    if (!resolved.ok) {
        console.error(chalk.red(`Error: ${resolved.error}`));
        process.exitCode = 1;
        return;
    }

    let filteredRows = rows;

    if (options.filter) {
        const parsed = parseFilterOption(options.filter);

        if (!parsed.ok) {
            console.error(chalk.red(`Error: ${parsed.error}`));
            process.exitCode = 1;
            return;
        }

        filteredRows = applyFilters(filteredRows, parsed.filters);
    }

    const content = formatRows(filteredRows, columns, {format: resolved.format});

    if (options.output) {
        await writeOutput(content, options.output);
        console.log(chalk.cyan(`✔ - Output written to ${options.output}`));
        return;
    }

    console.log(renderForDisplay(content, resolved.format));
}

/**
 * Finds the ticket types matching a slug, optionally narrowed down to a
 * single organization or project. A ticket type's slug is only unique
 * within its organization or project (see ADR-0003), so several ticket
 * types can share the same slug.
 * @param types - The ticket types to search through.
 * @param organizations - The known organizations, used to resolve `organizationSlug`.
 * @param projects - The known projects, used to resolve `projectSlug`.
 * @param slug - The ticket type slug to match.
 * @param organizationSlug - An optional organization slug to narrow the search down.
 * @param projectSlug - An optional project slug to narrow the search down.
 * @returns The matching ticket types.
 */
function findTicketTypesBySlug(
    types: TicketType[],
    organizations: Organization[],
    projects: Project[],
    slug: string,
    organizationSlug?: string,
    projectSlug?: string,
): TicketType[] {
    let candidates = types.filter(type => type.slug === slug);

    if (organizationSlug) {
        const organization = organizations.find(candidate => candidate.slug === organizationSlug);
        candidates = organization ? candidates.filter(type => type.organizationId === organization.id) : [];
    }

    if (projectSlug) {
        const project = projects.find(candidate => candidate.slug === projectSlug);
        candidates = project ? candidates.filter(type => type.projectId === project.id) : [];
    }

    return candidates;
}

/**
 * Resolves exactly one ticket type by its slug, printing a clear error and
 * setting the process exit code when the slug is not found or ambiguous.
 * @param ticketTypeRepository - Repository used to list the ticket types.
 * @param organizationRepository - Repository used to resolve `organizationSlug`.
 * @param projectRepository - Repository used to resolve `projectSlug`.
 * @param slug - The ticket type slug to resolve.
 * @param options - An optional organization/project slug to disambiguate the ticket type.
 * @returns The resolved ticket type, or `null` if it could not be resolved.
 */
async function resolveSingleTicketType(
    ticketTypeRepository: TicketTypeRepository,
    organizationRepository: OrganizationRepository,
    projectRepository: ProjectRepository,
    slug: string,
    options: ScopeDisambiguationOptions,
): Promise<TicketType | null> {
    const {data: types} = await ticketTypeRepository.find();
    const {data: organizations} = await organizationRepository.find();
    const {data: projects} = await projectRepository.find();
    const matches = findTicketTypesBySlug(types, organizations, projects, slug, options.organization, options.project);

    if (matches.length === 0) {
        console.error(chalk.red(`Error: no ticket type found with slug "${slug}"`));
        process.exitCode = 1;
        return null;
    }

    if (matches.length > 1) {
        console.error(
            chalk.red(
                `Error: slug "${slug}" is ambiguous, it exists in ${matches.length} organizations/projects. Use --organization <slug> or --project <slug> to disambiguate.`,
            ),
        );
        process.exitCode = 1;
        return null;
    }

    return matches[0];
}

/**
 * Checks whether tickets are already linked to a ticket type.
 *
 * The `ticket` table is not delivered yet (Lot 4, Phase 17): this is a
 * deliberate no-op placeholder that always reports no linked tickets. It
 * will be completed in Phase 17 once the ticket repository exists.
 * @param _ticketTypeId - Identifier of the ticket type to check.
 * @returns Always `false` until Phase 17.
 */
async function hasLinkedTickets(_ticketTypeId: Id): Promise<boolean> {
    return false;
}

/**
 * Prints the detail of ticket types, the way `cat` does (Phase 51).
 * @param types - The ticket types to display.
 * @param options - Rendering options; none after an `add`/`update`.
 */
async function showTicketTypeDetails(types: TicketType[], options: Omit<ListOptions, "filter">): Promise<void> {
    const db = DbContext.get();
    const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
    const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());
    const ticketFieldRepository = new TicketFieldRepository(new Logger("repository"), db);
    const userRepository = new UserRepository(new Logger("repository"), db, new CliActingUserAdapter());

    const {data: organizations} = await organizationRepository.find();
    const {data: projects} = await projectRepository.find();
    const {data: fields} = await ticketFieldRepository.find();

    const fieldCountByTicketTypeId = new Map<Id, number>();
    for (const field of fields) {
        if (field.ticketTypeId !== null) {
            fieldCountByTicketTypeId.set(field.ticketTypeId, (fieldCountByTicketTypeId.get(field.ticketTypeId) ?? 0) + 1);
        }
    }

    const rows = await Promise.all(types.map(async type => toDetailRow(
        type,
        fieldCountByTicketTypeId,
        organizations,
        projects,
        fields.filter(field => field.ticketTypeId === type.id),
        await resolveAuditNames(userRepository, type),
    )));

    await renderRows(rows, TICKET_TYPE_DETAIL_COLUMNS, options);
}

const createTicketTypeCommand = createCommand()
    .name("add")
    .description("Creates a ticket type with its fields")
    .action(async () => {
        const db = DbContext.get();
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const scope = await promptForScope(organizationRepository, projectRepository, "this type");

        if (!scope) {
            return;
        }

        const name = (await input({
            message: "What's the type name?",
            validate: value => value.trim().length > 0 || "A name is required",
        })).trim();

        const colorKeys = Object.keys(TicketTypeColorEnum) as (keyof typeof TicketTypeColorEnum)[];
        const color = await select({
            message: "Select the type's color",
            choices: colorKeys.map((k) => ({name: k, value: TicketTypeColorEnum[k]})),
        });

        const createTicketFields: CreateTicketField[] = [];

        while (true) {
            console.log(chalk.italic.gray("(Add fields to your new type)"));

            const label: string = await input({
                message: `What's the field name? ${grayHint("(Return empty to stop here)")}`,
            });

            if (!label || label.trim() === "") {
                break;
            }

            const required: boolean = await confirm({
                message: "Is it required?",
                default: true,
            });

            const typeKeys = Object.keys(TicketFieldTypeEnum)
                .filter((k) => Number.isNaN(Number(k)))
                .map((k) => ({name: k, value: TicketFieldTypeEnum[k as keyof typeof TicketFieldTypeEnum]}));

            const fieldType: number = await select({
                message: "Select the field type",
                choices: typeKeys,
            });

            createTicketFields.push({
                type: fieldType,
                label,
                required,
                content: {_value: null},
                ticketTypeId: null,
            });
        }

        const parent = await db.getClient().transaction(async trx => {
            const transactionDb = {getClient: () => trx};
            const logger = new Logger("repository");
            const types = new TicketTypeRepository(logger, transactionDb, new CliActingUserAdapter());
            const fields = new TicketFieldRepository(logger, transactionDb);
            const created = await types.create({name, color, ...scope});
            for (const value of createTicketFields) {
                await fields.create({...value, ticketTypeId: created.id});
            }
            return created;
        });
        await printMutationResult(
            "add",
            countFilledFields({name, color, ...scope}) + createTicketFields.length,
            () => showTicketTypeDetails([parent], {}),
        );
    });

const listTicketTypeCommand = createCommand()
    .name("ls")
    .aliases(["all", "list"])
    .description("Lists ticket types")
    .option("--format <format>", "Output format: table, json, markdown or md")
    .option("--json", "Shorthand for --format json")
    .option("--md", "Shorthand for --format md")
    .option("--output <file>", "Writes the output to a file instead of the standard output")
    .option("--filter <expression>", "Filters rows, e.g. \"name=Epic\"")
    .option("--columns <columns>", "Comma-separated list of columns to display, e.g. \"id,name\"")
    .action(async (options: ListOptions) => {
        const columns = resolveColumns(TICKET_TYPE_LIST_COLUMNS, options);

        if (!columns.ok) {
            console.error(chalk.red(`Error: ${columns.error}`));
            process.exitCode = 1;
            return;
        }

        const db = DbContext.get();
        const ticketTypeRepository = new TicketTypeRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const ticketFieldRepository = new TicketFieldRepository(new Logger("repository"), db);

        const {data: types} = await ticketTypeRepository.find();
        const {data: fields} = await ticketFieldRepository.find();
        const fieldCountByTicketTypeId = new Map<Id, number>();

        for (const field of fields) {
            if (field.ticketTypeId !== null) {
                fieldCountByTicketTypeId.set(field.ticketTypeId, (fieldCountByTicketTypeId.get(field.ticketTypeId) ?? 0) + 1);
            }
        }

        const userRepository = new UserRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const rows = await Promise.all(types.map(async type => toDisplayRow(type, fieldCountByTicketTypeId, await resolveAuditNames(userRepository, type))));

        await renderRows(rows, columns.columns, options, loadDefaultOutputFormat());
    });

const showTicketTypeCommand = createCommand()
    .name("cat")
    .aliases(["show", "detail"])
    .description("Shows a ticket type's details")
    .argument("<slug>", "Slug of the ticket type")
    .option("--organization <slug>", "Disambiguates the ticket type by its organization's slug")
    .option("--project <slug>", "Disambiguates the ticket type by its project's slug")
    .option("--format <format>", "Output format: table, json, markdown or md")
    .option("--json", "Shorthand for --format json")
    .option("--md", "Shorthand for --format md")
    .option("--output <file>", "Writes the output to a file instead of the standard output")
    .action(async (slug: string, options: Omit<ListOptions, "filter"> & ScopeDisambiguationOptions) => {
        const db = DbContext.get();
        const ticketTypeRepository = new TicketTypeRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const ticketFieldRepository = new TicketFieldRepository(new Logger("repository"), db);

        const {data: types} = await ticketTypeRepository.find();
        const {data: organizations} = await organizationRepository.find();
        const {data: projects} = await projectRepository.find();
        const {data: fields} = await ticketFieldRepository.find();
        const matches = findTicketTypesBySlug(types, organizations, projects, slug, options.organization, options.project);

        if (matches.length === 0) {
            console.error(chalk.red(`Error: no ticket type found with slug "${slug}"`));
            process.exitCode = 1;
            return;
        }

        await showTicketTypeDetails(matches, options);
    });

const removeTicketTypeCommand = createCommand()
    .name("rm")
    .aliases(["delete", "erase"])
    .description("Removes a ticket type")
    .argument("<slug>", "Slug of the ticket type")
    .option("--organization <slug>", "Disambiguates the ticket type by its organization's slug")
    .option("--project <slug>", "Disambiguates the ticket type by its project's slug")
    .option("-f, --force", "Removes the ticket type even if tickets are linked to it", false)
    .action(async (slug: string, options: ScopeDisambiguationOptions & {force: boolean}) => {
        const db = DbContext.get();
        const ticketTypeRepository = new TicketTypeRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const type = await resolveSingleTicketType(
            ticketTypeRepository,
            organizationRepository,
            projectRepository,
            slug,
            options,
        );

        if (!type) {
            return;
        }

        if (!options.force && (await hasLinkedTickets(type.id))) {
            console.error(
                chalk.red(`Error: Your project has linked tickets using the "${type.name}" issue type.`),
            );
            process.exitCode = 1;
            return;
        }

        await ticketTypeRepository.delete(type.id);

        console.log(chalk.cyan(`✔ - Ticket type "${type.slug}" removed`));
    });

/**
 * Prompts for a new field's label, required flag, type and default value
 * (Lot 6: "name, is required, type, default value"). For a DATE field, the
 * "today" shortcut is resolved immediately to a fixed value, never
 * recomputed later.
 * @returns The field to create, ready for `AddFieldToTicketTypeUseCase`.
 */
async function promptNewField(): Promise<Omit<CreateTicketField, "ticketTypeId">> {
    const label = (await input({
        message: "What's the field name?",
        validate: value => value.trim().length > 0 || "A name is required",
    })).trim();

    const required = await confirm({message: "Is it required?", default: true});

    const typeKeys = Object.keys(TicketFieldTypeEnum)
        .filter((k) => Number.isNaN(Number(k)))
        .map((k) => ({name: k, value: TicketFieldTypeEnum[k as keyof typeof TicketFieldTypeEnum]}));

    const fieldType: number = await select({message: "Select the field type", choices: typeKeys});

    let defaultValue: unknown = null;

    if (fieldType === TicketFieldTypeEnum.DATE) {
        const choice = await select({
            message: "Default value?",
            choices: [
                {name: "None", value: "none"},
                {name: "Today's date", value: "today"},
                {name: "A fixed date", value: "fixed"},
            ],
        });

        if (choice === "today") {
            defaultValue = new Date().toISOString().slice(0, 10);
        } else if (choice === "fixed") {
            defaultValue = (await input({message: `Default date ${grayHint("(YYYY-MM-DD)")}`})).trim();
        }
    } else if (fieldType === TicketFieldTypeEnum.BOOLEAN) {
        const hasDefault = await confirm({message: "Set a default value?", default: false});
        defaultValue = hasDefault ? await confirm({message: "Default value"}) : null;
    } else {
        const raw = (await input({message: `Default value? ${grayHint("(leave empty for none)")}`})).trim();
        if (raw !== "") {
            defaultValue = fieldType === TicketFieldTypeEnum.NUMBER ? Number(raw) : raw;
        }
    }

    return {label, required, type: fieldType, content: {_value: defaultValue}};
}

const updateTicketTypeCommand = createCommand()
    .name("update")
    .description("Updates an existing ticket type's name and/or color")
    .argument("<slug>", "Slug of the ticket type")
    .argument("[input]", "Inline JSON, or a path to a JSON/Markdown file, used instead of the interactive prompts")
    .option("--organization <slug>", "Disambiguates the ticket type by its organization's slug")
    .option("--project <slug>", "Disambiguates the ticket type by its project's slug")
    .action(async (slug: string, input_: string | undefined, options: ScopeDisambiguationOptions) => {
        const db = DbContext.get();
        const ticketTypeRepository = new TicketTypeRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const type = await resolveSingleTicketType(ticketTypeRepository, organizationRepository, projectRepository, slug, options);

        if (!type) {
            return;
        }

        const resolved = await resolveInputOrPrintError(input_, updateTicketTypeInputSchema, "update");

        if (resolved === null) {
            return;
        }

        let name = type.name;
        let color = type.color;

        if (resolved.mode === "interactive") {
            const newName = (await input({message: `Name ${grayHint(`(leave empty to keep "${type.name}")`)}`})).trim();
            if (newName !== "") {
                name = newName;
            }

            const colorKeys = Object.keys(TicketTypeColorEnum) as (keyof typeof TicketTypeColorEnum)[];
            color = await select({
                message: "Color",
                choices: colorKeys.map((k) => ({name: k, value: TicketTypeColorEnum[k]})),
                default: type.color,
            });
        } else {
            const payload = resolved.data;
            if (payload.name !== undefined) {
                name = payload.name;
            }
            if (payload.color !== undefined) {
                color = payload.color;
            }
        }

        const patch = {
            name,
            color,
            organizationId: type.organizationId,
            projectId: type.projectId,
        };
        const updated = await ticketTypeRepository.update(type.id, patch);

        await printMutationResult("update", countChangedFields(type, patch), () => showTicketTypeDetails([updated], {}));
    });

const addTicketTypeFieldCommand = createCommand()
    .name("add")
    .description("Adds a field to an existing ticket type, propagating it to its existing tickets")
    .argument("<slug>", "Slug of the ticket type")
    .option("--organization <slug>", "Disambiguates the ticket type by its organization's slug")
    .option("--project <slug>", "Disambiguates the ticket type by its project's slug")
    .action(async (slug: string, options: ScopeDisambiguationOptions) => {
        const db = DbContext.get();
        const ticketTypeRepository = new TicketTypeRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const type = await resolveSingleTicketType(ticketTypeRepository, organizationRepository, projectRepository, slug, options);

        if (!type) {
            return;
        }

        const field = await promptNewField();

        const created = await db.getClient().transaction(async trx => {
            const transactionDb = {getClient: () => trx};
            const logger = new Logger("repository");
            const useCase = new AddFieldToTicketTypeUseCase(
                new TicketFieldRepository(logger, transactionDb),
                new TicketRepository(logger, transactionDb, new CliActingUserAdapter()),
            );
            return await useCase.execute(type.id, field);
        });

        console.log(chalk.cyan(`✔ - Field "${created.label}" added to type "${type.slug}"`));
    });

const removeTicketTypeFieldCommand = createCommand()
    .name("rm")
    .aliases(["delete", "erase"])
    .description("Removes a field from an existing ticket type, propagating the removal to its existing tickets")
    .argument("<slug>", "Slug of the ticket type")
    .argument("<field>", "Name or label of the field to remove")
    .option("--organization <slug>", "Disambiguates the ticket type by its organization's slug")
    .option("--project <slug>", "Disambiguates the ticket type by its project's slug")
    .action(async (slug: string, fieldIdentifier: string, options: ScopeDisambiguationOptions) => {
        const db = DbContext.get();
        const ticketTypeRepository = new TicketTypeRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const ticketFieldRepository = new TicketFieldRepository(new Logger("repository"), db);

        const type = await resolveSingleTicketType(ticketTypeRepository, organizationRepository, projectRepository, slug, options);

        if (!type) {
            return;
        }

        const {data: allFields} = await ticketFieldRepository.find();
        const field = allFields.find(candidate =>
            candidate.ticketTypeId === type.id && (candidate.name === fieldIdentifier || candidate.label === fieldIdentifier));

        if (!field) {
            console.error(chalk.red(`Error: no field named "${fieldIdentifier}" found on type "${type.slug}"`));
            process.exitCode = 1;
            return;
        }

        await db.getClient().transaction(async trx => {
            const transactionDb = {getClient: () => trx};
            const logger = new Logger("repository");
            const useCase = new RemoveFieldFromTicketTypeUseCase(
                new TicketFieldRepository(logger, transactionDb),
                new TicketRepository(logger, transactionDb, new CliActingUserAdapter()),
            );
            return await useCase.execute(field.id);
        });

        console.log(chalk.cyan(`✔ - Field "${field.label}" removed from type "${type.slug}"`));
    });

/**
 * Formats a field's default value for the "leave empty to keep ..." prompts.
 * @param field - The field whose default value is shown.
 * @returns The default value as text, or "none".
 */
function describeDefaultValue(field: TicketField): string {
    const value = field.content?._value;
    return value === undefined || value === null ? "none" : String(value);
}

/**
 * Prompts for the changes to apply to an existing field, each question being
 * pre-filled with the field's current value ("leave empty to keep ...").
 * @param field - The field being updated.
 * @returns The patch to apply; properties left unchanged are omitted.
 */
async function promptFieldUpdate(field: TicketField): Promise<UpdateTicketFieldInput> {
    const patch: UpdateTicketFieldInput = {};

    const label = (await input({message: `Label ${grayHint(`(leave empty to keep "${field.label}")`)}`})).trim();
    if (label !== "") {
        patch.label = label;
    }

    const required = await confirm({message: "Is it required?", default: field.required});
    if (required !== field.required) {
        patch.required = required;
    }

    const typeKeys = Object.keys(TicketFieldTypeEnum)
        .filter((k) => Number.isNaN(Number(k)))
        .map((k) => ({name: k, value: TicketFieldTypeEnum[k as keyof typeof TicketFieldTypeEnum]}));
    const fieldType: number = await select({message: "Select the field type", choices: typeKeys, default: field.type});
    if (fieldType !== field.type) {
        patch.type = fieldType;
    }

    const current = describeDefaultValue(field);

    if (fieldType === TicketFieldTypeEnum.DATE) {
        const choice = await select({
            message: `Default value? ${grayHint(`(currently ${current})`)}`,
            choices: [
                {name: "Keep", value: "keep"},
                {name: "None", value: "none"},
                {name: "Today's date", value: "today"},
                {name: "A fixed date", value: "fixed"},
            ],
        });

        if (choice === "none") {
            patch.defaultValue = null;
        } else if (choice === "today") {
            patch.defaultValue = new Date().toISOString().slice(0, 10);
        } else if (choice === "fixed") {
            patch.defaultValue = (await input({message: `Default date ${grayHint("(YYYY-MM-DD)")}`})).trim();
        }
    } else if (fieldType === TicketFieldTypeEnum.BOOLEAN) {
        const choice = await select({
            message: `Default value? ${grayHint(`(currently ${current})`)}`,
            choices: [
                {name: "Keep", value: "keep"},
                {name: "None", value: "none"},
                {name: "True", value: "true"},
                {name: "False", value: "false"},
            ],
        });

        if (choice === "none") {
            patch.defaultValue = null;
        } else if (choice !== "keep") {
            patch.defaultValue = choice === "true";
        }
    } else {
        const raw = (await input({message: `Default value ${grayHint(`(leave empty to keep "${current}", "-" for none)`)}`})).trim();

        if (raw === "-") {
            patch.defaultValue = null;
        } else if (raw !== "") {
            patch.defaultValue = fieldType === TicketFieldTypeEnum.NUMBER ? Number(raw) : raw;
        }
    }

    return patch;
}

const updateTicketTypeFieldCommand = createCommand()
    .name("update")
    .description("Updates a field of an existing ticket type (label, required, type, default value)")
    .argument("<slug>", "Slug of the ticket type")
    .argument("<field>", "Name or label of the field to update")
    .argument("[input]", "Inline JSON, or a path to a JSON/Markdown file, used instead of the interactive prompts")
    .option("--organization <slug>", "Disambiguates the ticket type by its organization's slug")
    .option("--project <slug>", "Disambiguates the ticket type by its project's slug")
    .action(async (slug: string, fieldIdentifier: string, input_: string | undefined, options: ScopeDisambiguationOptions) => {
        const db = DbContext.get();
        const ticketTypeRepository = new TicketTypeRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const ticketFieldRepository = new TicketFieldRepository(new Logger("repository"), db);

        const type = await resolveSingleTicketType(ticketTypeRepository, organizationRepository, projectRepository, slug, options);

        if (!type) {
            return;
        }

        const {data: allFields} = await ticketFieldRepository.find();
        const field = allFields.find(candidate =>
            candidate.ticketTypeId === type.id && (candidate.name === fieldIdentifier || candidate.label === fieldIdentifier));

        if (!field) {
            console.error(chalk.red(`Error: no field named "${fieldIdentifier}" found on type "${type.slug}"`));
            process.exitCode = 1;
            return;
        }

        const resolved = await resolveInputOrPrintError(input_, updateTicketFieldInputSchema, "update");

        if (resolved === null) {
            return;
        }

        const patch = resolved.mode === "interactive" ? await promptFieldUpdate(field) : resolved.data;

        if (Object.keys(patch).length === 0) {
            console.log(chalk.cyan(`✔ - Field "${field.label}" of type "${type.slug}" unchanged`));
            return;
        }

        const updated = await db.getClient().transaction(async trx => {
            const transactionDb = {getClient: () => trx};
            const logger = new Logger("repository");
            const useCase = new UpdateFieldOfTicketTypeUseCase(
                new TicketFieldRepository(logger, transactionDb),
                new TicketRepository(logger, transactionDb, new CliActingUserAdapter()),
            );
            return await useCase.execute(field.id, patch);
        });

        console.log(chalk.cyan(`✔ - Field "${updated.label}" of type "${type.slug}" updated`));
    });

const ticketTypeFieldCommand = createCommand()
    .name("field")
    .description("Manages a ticket type's fields")
    .addCommand(addTicketTypeFieldCommand)
    .addCommand(updateTicketTypeFieldCommand)
    .addCommand(removeTicketTypeFieldCommand);

const TICKET_TYPE_INPUT_COLUMNS = Object.keys(updateTicketTypeInputSchema.shape);

/**
 * Projects a ticket type entity into the row shape of
 * `updateTicketTypeInputSchema`, for `export`/`apply` round-trips
 * (ADR-0006 point 4): distinct from {@link toDetailRow}, which is tailored
 * for display, not re-ingestion. Does not include `fields` — the generic
 * Markdown "single-row table" contract has no room for a list; the full
 * field definitions are added separately, only for JSON export.
 * @param type - The ticket type to project.
 * @param organizations - The known organizations, used to resolve `organizationSlug`.
 * @param projects - The known projects, used to resolve `projectSlug`.
 * @returns The displayable row, keyed by the input schema's fields.
 */
function toInputRow(type: TicketType, organizations: Organization[], projects: Project[]): Record<string, unknown> {
    const organization = type.organizationId !== null
        ? organizations.find(candidate => candidate.id === type.organizationId)
        : undefined;
    const project = type.projectId !== null
        ? projects.find(candidate => candidate.id === type.projectId)
        : undefined;

    return {
        slug: type.slug,
        name: type.name,
        color: type.color,
        organizationSlug: organization?.slug,
        projectSlug: project?.slug,
    };
}

/**
 * Projects a ticket field into the shape of `ticketTypeFieldExportSchema`,
 * ready for a ticket type's JSON export and a later `apply` diff by `name`.
 * @param field - The ticket field to project.
 * @returns The exportable field definition.
 */
function toFieldExportRow(field: TicketField): Record<string, unknown> {
    return {
        name: field.name,
        label: field.label,
        type: field.type,
        required: field.required,
        defaultValue: field.content?._value ?? null,
    };
}

const exportTicketTypeCommand = createCommand()
    .name("export")
    .description("Exports a ticket type to JSON or Markdown, to the standard output or a file")
    .argument("<slug>", "Slug of the ticket type")
    .option("--organization <slug>", "Disambiguates the ticket type by its organization's slug")
    .option("--project <slug>", "Disambiguates the ticket type by its project's slug")
    .option("--format <format>", "Output format: json or md (default: md)")
    .option("--json", "Shorthand for --format json")
    .option("--md", "Shorthand for --format md")
    .option("--output <file>", "Writes the output to a file instead of the standard output")
    .action(async (slug: string, options: Omit<ListOptions, "filter"> & ScopeDisambiguationOptions) => {
        const resolved = resolveOutputFormat(options);

        if (!resolved.ok) {
            console.error(chalk.red(`Error: ${resolved.error}`));
            process.exitCode = 1;
            return;
        }

        if (resolved.format !== undefined && resolved.format !== "json" && resolved.format !== "md" && resolved.format !== "markdown") {
            console.error(chalk.red(`Error: export only supports "json" or "md" formats, got "${resolved.format}"`));
            process.exitCode = 1;
            return;
        }

        const format = resolved.format === "json" ? "json" : "md";

        const db = DbContext.get();
        const ticketTypeRepository = new TicketTypeRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const ticketFieldRepository = new TicketFieldRepository(new Logger("repository"), db);

        const type = await resolveSingleTicketType(ticketTypeRepository, organizationRepository, projectRepository, slug, options);

        if (!type) {
            return;
        }

        const {data: organizations} = await organizationRepository.find();
        const {data: projects} = await projectRepository.find();
        const row = toInputRow(type, organizations, projects);

        let content: string;

        if (format === "json") {
            const {data: allFields} = await ticketFieldRepository.find();
            const fields = allFields.filter(field => field.ticketTypeId === type.id).map(toFieldExportRow);
            const audit = await resolveAuditNames(new UserRepository(new Logger("repository"), db, new CliActingUserAdapter()), type);
            content = JSON.stringify({
                ...row,
                fields,
                createdAt: formatAuditDate(type.createdAt),
                createdBy: audit.createdBy || null,
                updatedAt: formatAuditDate(type.updatedAt),
                updatedBy: audit.updatedBy || null,
            }, null, 2);
        } else {
            content = formatRows([row], TICKET_TYPE_INPUT_COLUMNS, {format: "md"});
        }

        if (options.output) {
            await writeOutput(content, options.output);
            console.log(chalk.cyan(`✔ - Output written to ${options.output}`));
            return;
        }

        console.log(format === "json" ? content : renderForDisplay(content, "md"));
    });

const applyTicketTypeCommand = createCommand()
    .name("apply")
    .description("Applies a JSON or Markdown file to an existing ticket type (never creates one)")
    .argument("<file>", "Path to a JSON or Markdown file")
    .option("--organization <slug>", "Disambiguates the ticket type by its organization's slug")
    .option("--project <slug>", "Disambiguates the ticket type by its project's slug")
    .action(async (file: string, options: ScopeDisambiguationOptions) => {
        const filePath = resolvePath(file);

        if (!existsSync(filePath)) {
            console.error(chalk.red(`Error: no file found at "${filePath}"`));
            process.exitCode = 1;
            return;
        }

        const extension = extname(filePath).toLowerCase();
        const raw = await readFile(filePath, "utf-8");

        let parsed: unknown;

        if (extension === ".json") {
            try {
                parsed = JSON.parse(raw);
            } catch (error) {
                console.error(chalk.red(`Error: file "${filePath}" is not valid JSON: ${error instanceof Error ? error.message : String(error)}`));
                process.exitCode = 1;
                return;
            }
        } else if (extension === ".md" || extension === ".markdown") {
            try {
                parsed = markdownTableToObject(raw, updateTicketTypeInputSchema);
            } catch (error) {
                const message = error instanceof MarkdownTableError || error instanceof Error ? error.message : String(error);
                console.error(chalk.red(`Error: file "${filePath}" is not a valid Markdown table: ${message}`));
                process.exitCode = 1;
                return;
            }
        } else {
            console.error(chalk.red(`Error: file "${filePath}" has an unsupported extension "${extension}" (expected .json, .md or .markdown)`));
            process.exitCode = 1;
            return;
        }

        const result = applyTicketTypeInputSchema.safeParse(parsed);

        if (!result.success) {
            console.error(chalk.red(`Error: invalid file "${filePath}": ${result.error.issues.map(issue => `${issue.path.join(".") || "(root)"}: ${issue.message}`).join("; ")}`));
            process.exitCode = 1;
            return;
        }

        if (result.data.slug === undefined) {
            console.error(chalk.red(`Error: file "${filePath}" must include a "slug" field to target a ticket type`));
            process.exitCode = 1;
            return;
        }

        const db = DbContext.get();
        const ticketTypeRepository = new TicketTypeRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const ticketFieldRepository = new TicketFieldRepository(new Logger("repository"), db);

        const disambiguation = {
            organization: result.data.organizationSlug ?? options.organization,
            project: result.data.projectSlug ?? options.project,
        };

        const type = await resolveSingleTicketType(ticketTypeRepository, organizationRepository, projectRepository, result.data.slug, disambiguation);

        if (!type) {
            return;
        }

        const name = result.data.name ?? type.name;
        const color = result.data.color ?? type.color;

        let fieldChanges = 0;

        const updated = await db.getClient().transaction(async trx => {
            const transactionDb = {getClient: () => trx};
            const logger = new Logger("repository");
            const types = new TicketTypeRepository(logger, transactionDb, new CliActingUserAdapter());
            const fields = new TicketFieldRepository(logger, transactionDb);
            const tickets = new TicketRepository(logger, transactionDb, new CliActingUserAdapter());

            const updatedType = await types.update(type.id, {name, color, organizationId: type.organizationId, projectId: type.projectId});

            if (result.data.fields === undefined) {
                return updatedType;
            }

            const {data: allFields} = await fields.find();
            const currentFields = allFields.filter(field => field.ticketTypeId === type.id);
            const fileFieldsByName = new Map(result.data.fields.map(field => [field.name, field]));
            const currentFieldsByName = new Map(currentFields.map(field => [field.name, field]));

            const toAdd = result.data.fields.filter(field => !currentFieldsByName.has(field.name));
            const toRemove = currentFields.filter(field => !fileFieldsByName.has(field.name));
            fieldChanges = toAdd.length + toRemove.length;

            for (const field of toAdd) {
                const addFieldUseCase = new AddFieldToTicketTypeUseCase(fields, tickets);
                await addFieldUseCase.execute(type.id, {
                    name: field.name,
                    label: field.label,
                    required: field.required,
                    type: field.type,
                    content: {_value: field.defaultValue ?? null},
                });
            }

            for (const field of toRemove) {
                const removeFieldUseCase = new RemoveFieldFromTicketTypeUseCase(fields, tickets);
                await removeFieldUseCase.execute(field.id);
            }

            return updatedType;
        });

        await printMutationResult(
            "update",
            countChangedFields(type, {name, color}) + fieldChanges,
            () => showTicketTypeDetails([updated], {}),
        );
    });

export const ticketTypeCommand = createCommand()
    .name("type")
    .description("Manages ticket types")
    .addCommand(createTicketTypeCommand)
    .addCommand(listTicketTypeCommand)
    .addCommand(showTicketTypeCommand)
    .addCommand(removeTicketTypeCommand)
    .addCommand(updateTicketTypeCommand)
    .addCommand(ticketTypeFieldCommand)
    .addCommand(exportTicketTypeCommand)
    .addCommand(applyTicketTypeCommand);
