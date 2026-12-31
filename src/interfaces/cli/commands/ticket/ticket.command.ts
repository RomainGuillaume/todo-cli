import {createCommand} from "../../utils/command-factory.js";
import {select, input, confirm} from "@inquirer/prompts";
import chalk from "chalk";
import {existsSync} from "node:fs";
import {readFile} from "node:fs/promises";
import {extname, resolve as resolvePath} from "node:path";
import {Logger} from "../../../../infrastructure/adapters/logger/logger.js";
import {printMutationResult, countFilledFields, countChangedFields} from "../../utils/mutation-result.js";
import {grayHint} from "../../utils/prompt-style.js";
import {CliActingUserAdapter} from "../../../../infrastructure/adapters/acting-user/cli-acting-user.adapter.js";
import {DbContext} from "../../../../infrastructure/databases/db-context.js";
import {TicketRepository} from "../../../../infrastructure/databases/sqlite/repositories/ticket.repository.js";
import {ProjectRepository} from "../../../../infrastructure/databases/sqlite/repositories/project.repository.js";
import {TicketTypeRepository} from "../../../../infrastructure/databases/sqlite/repositories/ticket-type.repository.js";
import {StatusRepository} from "../../../../infrastructure/databases/sqlite/repositories/status.repository.js";
import {
    TicketFieldRepository
} from "../../../../infrastructure/databases/sqlite/repositories/ticket-field.repository.js";
import {CreateTicketUseCase} from "../../../../application/use-cases/ticket/create-ticket.use-case.js";
import {UpdateTicketUseCase} from "../../../../application/use-cases/ticket/update-ticket.use-case.js";
import {resolveCurrentProjectOrPrompt, resolveTicketListScope} from "../../utils/current-project.js";
import {loadDefaultOutputFormat} from "../../utils/default-output-format.js";
import {ConfigService} from "../../../../infrastructure/adapters/config/config.service.js";
import {OrganizationRepository} from "../../../../infrastructure/databases/sqlite/repositories/organization.repository.js";
import {escapeTableCell} from "../../utils/markdown-table.js";
import {formatRows, writeOutput, renderForDisplay, resolveOutputFormat, formatListTotals, formatFieldValues, formatList, type FieldValueStyle, type OutputFormat} from "../../utils/output-formatter.js";
import {parseFilterOption} from "../../utils/filter-parser.js";
import {applyFilters} from "../../utils/apply-filters.js";
import {resolveInputOrPrintError} from "../../utils/resolve-input.js";
import type {Id} from "../../../../core/data/id.type.js";
import type {Project} from "../../../../core/entities/project/project.entity.js";
import type {TicketType} from "../../../../core/entities/ticket-type/ticket-type.entity.js";
import type {Status} from "../../../../core/entities/status/status.entity.js";
import type {TicketField} from "../../../../core/entities/ticket-field/ticket-field.entity.js";
import type {Ticket} from "../../../../core/entities/ticket/ticket.entity.js";
import type {TicketFieldValues} from "../../../../core/entities/ticket/ticket-field-values.type.js";
import type {CreateTicketRelation} from "../../../../core/entities/ticket/create/create-ticket.entity.js";
import type {UpdateTicket} from "../../../../core/entities/ticket/update/update-ticket.entity.js";
import {TicketFieldTypeEnum} from "../../../../core/entities/ticket-field/ticket-field-type.enum.js";
import {TicketTypeColorEnum} from "../../../../core/entities/ticket-type/ticket-type-color.enum.js";
import {createTicketInputSchema, updateTicketInputSchema} from "../../../../core/entities/ticket/ticket.input-schema.js";
import {
    parseTicketMarkdown,
    TicketMarkdownError,
    CREATED_AT_LABEL,
    CREATED_BY_LABEL,
    UPDATED_AT_LABEL,
    UPDATED_BY_LABEL,
} from "../../utils/ticket-markdown.js";
import {resolveAuditNames, formatAuditDate, toAuditCells, type AuditNames} from "../../utils/audit.js";
import {resolveColumns} from "../../utils/columns.js";
import {UserRepository} from "../../../../infrastructure/databases/sqlite/repositories/user.repository.js";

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

const TICKET_COLUMNS = ["type", "id", "status", "broken", "title", "createdAt", "createdBy", "updatedAt", "updatedBy", "fields", "relations"];

/** Columns of the table listing the tickets related to a ticket in its Markdown rendering (Phase 49): those of `ls`, without `broken`/`fields`/`relations`. */
const RELATED_TICKET_COLUMNS = ["type", "id", "status", "title", "createdAt"];

type ListOptions = {
    format?: OutputFormat;
    json?: boolean;
    md?: boolean;
    output?: string;
    filter?: string;
    project?: string;
    columns?: string;
    types?: string;
};

type ShowOptions = {
    format?: OutputFormat;
    json?: boolean;
    md?: boolean;
    output?: string;
    project?: string;
};

/**
 * Whether an organization/project-scoped row (ticket type, status) is
 * visible from a given project: either attached to that exact project, or
 * to the organization it belongs to (ADR-0003).
 * @param scoped - The organization/project rattachment to check.
 * @param project - The project to check visibility from.
 * @returns Whether the scoped row is usable by that project.
 */
function isVisibleFromProject(scoped: {organizationId: Id | null; projectId: Id | null}, project: Project): boolean {
    if (scoped.projectId !== null) {
        return scoped.projectId === project.id;
    }

    return scoped.organizationId === project.organizationId;
}

/**
 * Formats a ticket's fields as `label: value;` pairs, one per field
 * declared by its type (in declaration order), including those the ticket
 * has no value for (displayed empty) — Phase 35.
 * @param ticket - The ticket whose field values are displayed.
 * @param declaredFields - The fields declared by the ticket's type.
 * @param style - Type-based reformatting/coloring of the values (Phase 50); none by default.
 * @returns The formatted pairs.
 */
function formatTicketFields(ticket: Ticket, declaredFields: TicketField[], style?: FieldValueStyle): string {
    return formatFieldValues(
        declaredFields.map(field => ({label: field.label, value: ticket.fields[field.name], type: field.type})),
        style,
    );
}

/**
 * Formats a ticket's relations as `N name;` totals, one per relation name
 * actually present on the ticket, in order of first appearance (Phase 35).
 * @param relations - The ticket's relations.
 * @returns The formatted totals.
 */
function formatTicketRelationTotals(relations: {relationName: string}[]): string {
    const counts = new Map<string, number>();

    for (const relation of relations) {
        counts.set(relation.relationName, (counts.get(relation.relationName) ?? 0) + 1);
    }

    return formatListTotals([...counts].map(([label, count]) => ({label, count})));
}

/**
 * Projects a ticket entity into a flat, displayable row.
 * @param ticket - The ticket to project.
 * @param types - The known ticket types, used to resolve `ticketTypeId`.
 * @param statuses - The known statuses, used to resolve `statusId`.
 * @param declaredFields - The fields declared by the ticket's type, for the `fields` column (Phase 35).
 * @param relations - The ticket's relations, for the `relations` summary column (Phase 31, Phase 35).
 * @param audit - Names of the creator and of the last modifier (ADR-0007); empty when not resolved (e.g. the related-tickets tables of a Markdown export, which do not display them).
 * @param style - Type-based reformatting/coloring of the `fields` column (Phase 50); none by default.
 * @returns The displayable row.
 */
function toDisplayRow(
    ticket: Ticket,
    types: TicketType[],
    statuses: Status[],
    declaredFields: TicketField[],
    relations: {relationName: string}[],
    audit: AuditNames = {createdBy: "", updatedBy: ""},
    style?: FieldValueStyle,
): Record<string, unknown> {
    const type = types.find(candidate => candidate.id === ticket.ticketTypeId);
    const status = statuses.find(candidate => candidate.id === ticket.statusId);

    return {
        type: type ? `${COLOR_EMOJI[type.color]} ${type.slug}` : ticket.ticketTypeId,
        id: ticket.id,
        status: status ? `${status.icon} ${status.name}` : ticket.statusId,
        broken: ticket.broken,
        title: ticket.title,
        createdAt: formatAuditDate(ticket.createdAt),
        fields: formatTicketFields(ticket, declaredFields, style),
        relations: formatTicketRelationTotals(relations),
        ...toAuditCells(ticket, audit),
    };
}

/**
 * Filters, formats and renders already-projected rows, either to the
 * standard output or to a file.
 * @param rows - The rows to render, or a function building them from the field style resolved for the output (Phase 50).
 * @param columns - The columns to display, in order.
 * @param options - Rendering options (format, output file, filter).
 * @param defaultFormat - Persisted default format, only passed by the listing commands.
 */
async function renderRows(rows: Record<string, unknown>[] | ((style: FieldValueStyle) => Record<string, unknown>[]), columns: string[], options: ListOptions, defaultFormat?: OutputFormat): Promise<void> {
    const resolved = resolveOutputFormat(options, defaultFormat);

    if (!resolved.ok) {
        console.error(chalk.red(`Error: ${resolved.error}`));
        process.exitCode = 1;
        return;
    }

    // Phase 50: JSON keeps raw values; table/markdown reformat dates; only the table printed to the terminal is
    // colored: never a file (`--output`), nor Markdown, whose terminal rendering (`marked`) drops ANSI escape characters.
    const decorate = resolved.format !== "json";
    const colorize = decorate && !options.output && resolved.format !== "markdown" && resolved.format !== "md";
    let filteredRows = typeof rows === "function" ? rows({decorate, colorize}) : rows;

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
 * Renders a ticket's detail as Markdown, loosely inspired by
 * `exemples/TestExemple.md` (summary table, "Content" section, one
 * section per relation name) — not a character-for-character
 * reproduction, per the ticket's acceptance criteria.
 * @param ticket - The ticket to render.
 * @param type - The ticket's type.
 * @param status - The ticket's status.
 * @param fields - The ticket type's declared fields, used to resolve field labels.
 * @param relations - The ticket's relations, grouped by relation name.
 * @param audit - Creator/last modifier names (ADR-0007); when given, read-only `Created`/`Updated` rows are added.
 * @param lookups - Types and statuses used to resolve the `type`/`status` columns of the related tickets tables (Phase 49); raw ids are displayed when absent.
 * @returns The Markdown document.
 */
export function renderTicketMarkdown(
    ticket: Ticket,
    type: TicketType | undefined,
    status: Status | undefined,
    fields: TicketField[],
    relations: {relationName: string; ticket: Ticket}[],
    audit?: AuditNames,
    lookups: {types: TicketType[]; statuses: Status[]} = {types: [], statuses: []},
): string {
    const lines: string[] = [];

    lines.push(`| **Type** | ${escapeTableCell(type ? `${COLOR_EMOJI[type.color]} ${type.name}` : String(ticket.ticketTypeId))} |`);
    lines.push("|---|---|");
    lines.push(`| **ID** | \`${ticket.id}\` |`);
    lines.push(`| **Status** | ${escapeTableCell(status ? `${status.icon} ${status.name}` : String(ticket.statusId))} |`);
    lines.push(`| **Title** | ${escapeTableCell(ticket.title)} |`);

    for (const [key, value] of Object.entries(ticket.fields)) {
        const field = fields.find(candidate => candidate.name === key);
        lines.push(`| **${escapeTableCell(field?.label ?? key)}** | ${escapeTableCell(String(value))} |`);
    }

    if (audit) {
        lines.push(`| **${CREATED_AT_LABEL}** | ${formatAuditDate(ticket.createdAt)} |`);
        lines.push(`| **${CREATED_BY_LABEL}** | ${escapeTableCell(audit.createdBy)} |`);
        lines.push(`| **${UPDATED_AT_LABEL}** | ${formatAuditDate(ticket.updatedAt)} |`);
        lines.push(`| **${UPDATED_BY_LABEL}** | ${escapeTableCell(audit.updatedBy)} |`);
    }

    lines.push("");
    lines.push("##### Content");
    lines.push("");
    lines.push(ticket.content || "_No content_");

    const relationNames = [...new Set(relations.map(relation => relation.relationName))];

    for (const relationName of relationNames) {
        lines.push("");
        lines.push(`##### ${relationName}`);
        lines.push("");

        const rows = relations
            .filter(candidate => candidate.relationName === relationName)
            .map(relation => toDisplayRow(relation.ticket, lookups.types, lookups.statuses, [], []));

        lines.push(formatRows(rows, RELATED_TICKET_COLUMNS, {format: "md"}));
    }

    return lines.join("\n");
}

/**
 * Prompts the user to attach relations to a ticket, one relation name +
 * related ticket id at a time, repeatable; an empty relation name stops the
 * loop (same pattern as the field-adding loop in `tea type add`). A ticket
 * can have relations to any ticket type, no protection is added (explicit
 * decision, cf. Lot 6).
 * @returns The declared relations, in input order.
 */
async function promptTicketRelations(): Promise<CreateTicketRelation[]> {
    const relations: CreateTicketRelation[] = [];

    while (true) {
        console.log(chalk.italic.gray("(Attach relations to this ticket)"));

        const relationName = (await input({
            message: `What's the relation name? ${grayHint("(Return empty to stop here)")}`,
        })).trim();

        if (!relationName) {
            break;
        }

        const childTicketId = await input({
            message: "What's the related ticket's id?",
            validate: value => /^\d+$/.test(value.trim()) || "A numeric ticket id is required",
        });

        relations.push({relationName, childTicketId: Number(childTicketId.trim())});
    }

    return relations;
}

/**
 * Prints a ticket's detail in the given format, the way `cat` does (Phase 51).
 * @param ticket - The ticket to display.
 * @param format - The resolved output format (`undefined` for the default table).
 * @param options - Rendering options; none after an `add`/`update`.
 */
async function showTicketDetail(ticket: Ticket, format: OutputFormat | undefined, options: ShowOptions): Promise<void> {
    const db = DbContext.get();
    const ticketRepository = new TicketRepository(new Logger("repository"), db, new CliActingUserAdapter());
    const ticketTypeRepository = new TicketTypeRepository(new Logger("repository"), db, new CliActingUserAdapter());
    const statusRepository = new StatusRepository(new Logger("repository"), db, new CliActingUserAdapter());
    const ticketFieldRepository = new TicketFieldRepository(new Logger("repository"), db);

    const [type, status, {data: fields}, relations] = await Promise.all([
        ticketTypeRepository.findOne(ticket.ticketTypeId),
        statusRepository.findOne(ticket.statusId),
        ticketFieldRepository.find(),
        ticketRepository.listRelations(ticket.id),
    ]);

    const {data: allTypes} = await ticketTypeRepository.find();
    const {data: allStatuses} = await statusRepository.find();
    const audit = await resolveAuditNames(new UserRepository(new Logger("repository"), db, new CliActingUserAdapter()), ticket);

    if (format === "markdown" || format === "md") {
        const content = renderTicketMarkdown(
            ticket,
            type ?? undefined,
            status ?? undefined,
            fields.filter(field => field.ticketTypeId === ticket.ticketTypeId),
            relations,
            audit,
            {types: allTypes, statuses: allStatuses},
        );

        if (options.output) {
            await writeOutput(content, options.output);
            console.log(chalk.cyan(`✔ - Output written to ${options.output}`));
            return;
        }

        console.log(renderForDisplay(content, format));
        return;
    }

    const buildRow = (style: FieldValueStyle): Record<string, unknown> => ({
        type: type ? `${COLOR_EMOJI[type.color]} ${type.slug}` : ticket.ticketTypeId,
        id: ticket.id,
        status: status ? `${status.icon} ${status.name}` : ticket.statusId,
        broken: ticket.broken,
        title: ticket.title,
        content: ticket.content,
        fields: formatTicketFields(ticket, fields.filter(field => field.ticketTypeId === ticket.ticketTypeId), style),
        relations: formatList(relations.map(relation => `${relation.relationName}: #${relation.ticket.id} ${relation.ticket.title}`)),
        createdAt: formatAuditDate(ticket.createdAt),
        createdBy: audit.createdBy,
        updatedAt: formatAuditDate(ticket.updatedAt),
        updatedBy: audit.updatedBy,
    });

    await renderRows(style => [buildRow(style)], Object.keys(buildRow({})), {format, output: options.output});
}

export const createTicketCommand = createCommand()
    .name("add")
    .description("Creates a ticket")
    .argument("[input]", "Inline JSON, or a path to a JSON/Markdown file, used instead of the interactive prompts")
    .option("--project <slug>", "Slug of the project to create the ticket in")
    .action(async (input_: string | undefined, options: {project?: string}) => {
        const db = DbContext.get();
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const ticketTypeRepository = new TicketTypeRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const statusRepository = new StatusRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const ticketFieldRepository = new TicketFieldRepository(new Logger("repository"), db);
        const ticketRepository = new TicketRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const createTicket = new CreateTicketUseCase(ticketRepository, ticketFieldRepository);

        const resolved = await resolveInputOrPrintError(input_, createTicketInputSchema, "create");

        if (resolved === null) {
            return;
        }

        if (resolved.mode !== "interactive") {
            const payload = resolved.data;

            const {data: allProjects} = await projectRepository.find();
            const project = allProjects.find(candidate => candidate.slug === payload.project);

            if (!project) {
                console.error(chalk.red(`Error: no project found with slug "${payload.project}"`));
                process.exitCode = 1;
                return;
            }

            const {data: allTypes} = await ticketTypeRepository.find();
            const type = allTypes.filter(candidate => isVisibleFromProject(candidate, project))
                .find(candidate => candidate.slug === payload.type);

            if (!type) {
                console.error(chalk.red(`Error: no ticket type found with slug "${payload.type}" visible from project "${project.slug}"`));
                process.exitCode = 1;
                return;
            }

            const {data: allStatuses} = await statusRepository.find();
            const status = allStatuses.filter(candidate => isVisibleFromProject(candidate, project))
                .find(candidate => candidate.slug === payload.status);

            if (!status) {
                console.error(chalk.red(`Error: no status found with slug "${payload.status}" visible from project "${project.slug}"`));
                process.exitCode = 1;
                return;
            }

            const ticket = await createTicket.execute({
                projectId: project.id,
                ticketTypeId: type.id,
                statusId: status.id,
                title: payload.title,
                content: payload.content,
                fields: payload.fields as TicketFieldValues | undefined,
                relations: payload.relations,
            });

            await printMutationResult(
                "add",
                countFilledFields({project: project.slug, type: type.slug, status: status.slug, title: payload.title, content: payload.content, fields: payload.fields, relations: payload.relations}),
                () => showTicketDetail(ticket, "table", {}),
            );
            return;
        }

        const project = await resolveCurrentProjectOrPrompt(
            projectRepository,
            options.project,
            new ConfigService().load().currentProjectSlug,
        );

        if (!project) {
            return;
        }

        const {data: allTypes} = await ticketTypeRepository.find();
        const types = allTypes.filter(type => isVisibleFromProject(type, project));

        if (types.length === 0) {
            console.error(chalk.red('Error: no ticket type visible from this project. Create one with "tea type add".'));
            process.exitCode = 1;
            return;
        }

        const type = await select({
            message: "Which type of ticket?",
            choices: types.map(candidate => ({name: `${COLOR_EMOJI[candidate.color]} ${candidate.name}`, value: candidate})),
        });

        const title = (await input({
            message: "What's the title?",
            validate: value => value.trim().length > 0 || "A title is required",
        })).trim();

        const content = await input({message: `What's the content? ${grayHint("(optional)")}`});

        const {data: allFields} = await ticketFieldRepository.find();
        const fieldsForType = allFields.filter(field => field.ticketTypeId === type.id);

        const fields: TicketFieldValues = {};

        for (const field of fieldsForType) {
            const label = `${field.label}${field.required ? "" : ` ${grayHint("(optional)")}`}`;

            if (field.type === TicketFieldTypeEnum.BOOLEAN) {
                fields[field.name] = await confirm({message: label, default: false});
                continue;
            }

            const value = await input({
                message: label,
                validate: value => field.required
                    ? (value.trim().length > 0 || "This field is required")
                    : true,
            });

            if (value.trim() !== "") {
                fields[field.name] = field.type === TicketFieldTypeEnum.NUMBER ? Number(value) : value;
            }
        }

        const {data: allStatuses} = await statusRepository.find();
        const statuses = allStatuses.filter(status => isVisibleFromProject(status, project));

        if (statuses.length === 0) {
            console.error(chalk.red('Error: no status visible from this project. Create one with "tea status add".'));
            process.exitCode = 1;
            return;
        }

        const status = await select({
            message: "What's the initial status?",
            choices: statuses.map(candidate => ({name: `${candidate.icon} ${candidate.name}`, value: candidate})),
        });

        const relations = await promptTicketRelations();

        const ticket = await createTicket.execute({
            projectId: project.id,
            ticketTypeId: type.id,
            statusId: status.id,
            title,
            content,
            fields,
            relations,
        });

        await printMutationResult(
            "add",
            countFilledFields({project: project.slug, type: type.slug, status: status.slug, title, content, fields, relations}),
            () => showTicketDetail(ticket, "table", {}),
        );
    });

export const listTicketCommand = createCommand()
    .name("ls")
    .aliases(["all", "list"])
    .description("Lists tickets")
    .option("--types <types>", "Comma-separated list of ticket type slugs to filter by, e.g. \"epic,us\"")
    .option("--project <slug>", "Slug of the project to list tickets from")
    .option("--format <format>", "Output format: table, json, markdown or md")
    .option("--json", "Shorthand for --format json")
    .option("--md", "Shorthand for --format md")
    .option("--output <file>", "Writes the output to a file instead of the standard output")
    .option("--filter <expression>", "Filters rows, e.g. \"title=Bug\"")
    .option("--columns <columns>", "Comma-separated list of columns to display, e.g. \"id,title\"")
    .action(async (options: ListOptions) => {
        const columns = resolveColumns(TICKET_COLUMNS, options);

        if (!columns.ok) {
            console.error(chalk.red(`Error: ${columns.error}`));
            process.exitCode = 1;
            return;
        }

        const db = DbContext.get();
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const ticketRepository = new TicketRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const ticketTypeRepository = new TicketTypeRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const statusRepository = new StatusRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const ticketFieldRepository = new TicketFieldRepository(new Logger("repository"), db);

        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const config = new ConfigService().load();

        const {data: allProjects} = await projectRepository.find();
        const {data: allOrganizations} = await organizationRepository.find();
        const scope = resolveTicketListScope(
            {
                projectSlug: options.project,
                preferredProjectSlug: config.currentProjectSlug,
                preferredOrganizationSlug: config.currentOrganizationSlug,
            },
            allProjects,
            allOrganizations,
        );

        if (!scope.ok) {
            console.error(chalk.red(`Error: ${scope.error}`));
            process.exitCode = 1;
            return;
        }

        for (const warning of scope.warnings) {
            console.error(chalk.yellow(`Warning: ${warning}`));
        }

        const {data: allTickets} = await ticketRepository.find();
        const {data: allTypes} = await ticketTypeRepository.find();
        const {data: allStatuses} = await statusRepository.find();
        const {data: allFields} = await ticketFieldRepository.find();

        let tickets = scope.projectIds === null
            ? allTickets
            : allTickets.filter(ticket => scope.projectIds!.has(ticket.projectId));

        if (options.types) {
            const typeSlugs = options.types.split(",").map(slug => slug.trim()).filter(Boolean);
            const matchingTypeIds = new Set(
                allTypes.filter(type => typeSlugs.includes(type.slug)).map(type => type.id),
            );
            tickets = tickets.filter(ticket => matchingTypeIds.has(ticket.ticketTypeId));
        }

        const userRepository = new UserRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const ticketsRelations = await Promise.all(
            tickets.map(ticket => ticketRepository.listRelations(ticket.id)),
        );
        const ticketsAudit = await Promise.all(
            tickets.map(ticket => resolveAuditNames(userRepository, ticket)),
        );

        await renderRows(
            style => tickets.map((ticket, index) => toDisplayRow(
                ticket,
                allTypes,
                allStatuses,
                allFields.filter(field => field.ticketTypeId === ticket.ticketTypeId),
                ticketsRelations[index],
                ticketsAudit[index],
                style,
            )),
            columns.columns,
            options,
            loadDefaultOutputFormat(),
        );
    });

export const showTicketCommand = createCommand()
    .name("cat")
    .aliases(["show", "detail"])
    .description("Shows a ticket's details")
    .argument("<id>", "Identifier of the ticket")
    .option("--format <format>", "Output format: table, json, markdown or md")
    .option("--json", "Shorthand for --format json")
    .option("--md", "Shorthand for --format md")
    .option("--output <file>", "Writes the output to a file instead of the standard output")
    .action(async (id: string, options: ShowOptions) => {
        const resolved = resolveOutputFormat(options);

        if (!resolved.ok) {
            console.error(chalk.red(`Error: ${resolved.error}`));
            process.exitCode = 1;
            return;
        }

        const ticketRepository = new TicketRepository(new Logger("repository"), DbContext.get(), new CliActingUserAdapter());

        const ticket = await ticketRepository.findOne(Number(id));

        if (!ticket) {
            console.error(chalk.red(`Error: no ticket found with id "${id}"`));
            process.exitCode = 1;
            return;
        }

        await showTicketDetail(ticket, resolved.format, options);
    });

/**
 * Counts the fields of an update patch that really differ from the ticket
 * as it is stored (Phase 51): title, content, each custom field, the
 * status, and the relations not already linked.
 * @param ticketRepository - Repository used to list the ticket's existing relations.
 * @param ticket - The ticket before the update.
 * @param patch - The update about to be applied.
 * @returns The number of really modified fields.
 */
async function countTicketChanges(ticketRepository: TicketRepository, ticket: Ticket, patch: UpdateTicket): Promise<number> {
    const {relations, ...fieldsPatch} = patch;
    const newRelations = relations === undefined ? [] : await filterUnlinkedRelations(ticketRepository, ticket.id, relations);

    return countChangedFields(ticket, fieldsPatch) + newRelations.length;
}

export const updateTicketCommand = createCommand()
    .name("update")
    .description("Updates a ticket (title, content, custom fields, status); every field is optional")
    .argument("<id>", "Identifier of the ticket")
    .argument("[input]", "Inline JSON, or a path to a JSON/Markdown file, used instead of the interactive prompts")
    .action(async (id: string, input_: string | undefined) => {
        const db = DbContext.get();
        const ticketRepository = new TicketRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const statusRepository = new StatusRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const ticketFieldRepository = new TicketFieldRepository(new Logger("repository"), db);
        const updateTicket = new UpdateTicketUseCase(ticketRepository, ticketFieldRepository);

        const ticket = await ticketRepository.findOne(Number(id));

        if (!ticket) {
            console.error(chalk.red(`Error: no ticket found with id "${id}"`));
            process.exitCode = 1;
            return;
        }

        const project = await projectRepository.get(ticket.projectId);

        const resolved = await resolveInputOrPrintError(input_, updateTicketInputSchema, "update");

        if (resolved === null) {
            return;
        }

        if (resolved.mode !== "interactive") {
            const payload = resolved.data;
            const patch: UpdateTicket = {};

            if (payload.title !== undefined) {
                patch.title = payload.title;
            }

            if (payload.content !== undefined) {
                patch.content = payload.content;
            }

            if (payload.fields !== undefined) {
                patch.fields = {...ticket.fields, ...payload.fields} as TicketFieldValues;
            }

            if (payload.status !== undefined) {
                const {data: allStatuses} = await statusRepository.find();
                const status = allStatuses.filter(candidate => isVisibleFromProject(candidate, project))
                    .find(candidate => candidate.slug === payload.status);

                if (!status) {
                    console.error(chalk.red(`Error: no status found with slug "${payload.status}" visible from project "${project.slug}"`));
                    process.exitCode = 1;
                    return;
                }

                patch.statusId = status.id;
            }

            if (payload.relations !== undefined) {
                patch.relations = payload.relations;
            }

            const changed = await countTicketChanges(ticketRepository, ticket, patch);
            const updated = await updateTicket.execute(ticket.id, patch);

            await printMutationResult("update", changed, () => showTicketDetail(updated, "table", {}));
            return;
        }

        const patch: UpdateTicket = {};

        const title = await input({message: `Title ${grayHint(`(leave empty to keep "${ticket.title}")`)}`});
        if (title.trim() !== "") {
            patch.title = title.trim();
        }

        const content = await input({message: `Content ${grayHint("(leave empty to keep it unchanged)")}`});
        if (content.trim() !== "") {
            patch.content = content;
        }

        const {data: allFields} = await ticketFieldRepository.find();
        const fieldsForType = allFields.filter(field => field.ticketTypeId === ticket.ticketTypeId);

        if (fieldsForType.length > 0) {
            const fields: TicketFieldValues = {...ticket.fields};
            let fieldsChanged = false;

            for (const field of fieldsForType) {
                const current = ticket.fields[field.name];

                if (field.type === TicketFieldTypeEnum.BOOLEAN) {
                    const value = await confirm({message: field.label, default: Boolean(current)});
                    if (value !== current) {
                        fields[field.name] = value;
                        fieldsChanged = true;
                    }
                    continue;
                }

                const value = await input({
                    message: `${field.label} ${grayHint(`(leave empty to keep "${current ?? ""}")`)}`,
                });

                if (value.trim() !== "") {
                    fields[field.name] = field.type === TicketFieldTypeEnum.NUMBER ? Number(value) : value;
                    fieldsChanged = true;
                }
            }

            if (fieldsChanged) {
                patch.fields = fields;
            }
        }

        const {data: allStatuses} = await statusRepository.find();
        const statuses = allStatuses.filter(status => isVisibleFromProject(status, project));
        const currentStatus = statuses.find(status => status.id === ticket.statusId);

        const status = await select({
            message: "Status",
            choices: statuses.map(candidate => ({
                name: `${candidate.icon} ${candidate.name}${candidate.id === ticket.statusId ? " (current)" : ""}`,
                value: candidate,
            })),
            default: currentStatus,
        });

        if (status.id !== ticket.statusId) {
            patch.statusId = status.id;
        }

        const addRelations = await confirm({message: "Attach relations to this ticket?", default: false});

        if (addRelations) {
            patch.relations = await promptTicketRelations();
        }

        const changed = await countTicketChanges(ticketRepository, ticket, patch);
        const updated = await updateTicket.execute(ticket.id, patch);

        await printMutationResult("update", changed, () => showTicketDetail(updated, "table", {}));
    });

/**
 * Finds a status visible from a ticket's project by matching its slug or
 * its name against a human-readable text (used to resolve the `Status` row
 * of a Markdown export, ADR-0006 point 4: resolved by slug, not by id).
 * @param statuses - The statuses to search through.
 * @param text - The slug or name to match.
 * @returns The matching status, if any.
 */
function findStatusByText(statuses: Status[], text: string): Status | undefined {
    return statuses.find(candidate => candidate.slug === text || candidate.name === text);
}

/**
 * Filters out relations that are already linked to a ticket, so that
 * re-applying an unmodified export (round-trip) is idempotent instead of
 * failing on a duplicate relation.
 * @param ticketRepository - Repository used to list the ticket's existing relations.
 * @param ticketId - Identifier of the ticket the relations would be attached to.
 * @param relations - The candidate relations to attach.
 * @returns Only the relations not already linked under the same relation name.
 */
async function filterUnlinkedRelations(
    ticketRepository: TicketRepository,
    ticketId: Id,
    relations: CreateTicketRelation[],
): Promise<CreateTicketRelation[]> {
    const existingRelations = await ticketRepository.listRelations(ticketId);

    return relations.filter(relation => !existingRelations.some(
        existing => existing.relationName === relation.relationName && existing.ticket.id === relation.childTicketId,
    ));
}

export const exportTicketCommand = createCommand()
    .name("export")
    .description("Exports a ticket to JSON or Markdown, to the standard output or a file")
    .argument("<id>", "Identifier of the ticket")
    .option("--format <format>", "Output format: json or md (default: md)")
    .option("--json", "Shorthand for --format json")
    .option("--md", "Shorthand for --format md")
    .option("--output <file>", "Writes the output to a file instead of the standard output")
    .action(async (id: string, options: ShowOptions) => {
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
        const ticketRepository = new TicketRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const ticketTypeRepository = new TicketTypeRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const statusRepository = new StatusRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const ticketFieldRepository = new TicketFieldRepository(new Logger("repository"), db);

        const ticket = await ticketRepository.findOne(Number(id));

        if (!ticket) {
            console.error(chalk.red(`Error: no ticket found with id "${id}"`));
            process.exitCode = 1;
            return;
        }

        const [type, status, {data: fields}, relations] = await Promise.all([
            ticketTypeRepository.findOne(ticket.ticketTypeId),
            statusRepository.findOne(ticket.statusId),
            ticketFieldRepository.find(),
            ticketRepository.listRelations(ticket.id),
        ]);

        const {data: allTypes} = await ticketTypeRepository.find();
        const {data: allStatuses} = await statusRepository.find();
        const audit = await resolveAuditNames(new UserRepository(new Logger("repository"), db, new CliActingUserAdapter()), ticket);

        const content = format === "json"
            ? JSON.stringify({
                id: ticket.id,
                title: ticket.title,
                status: status?.slug,
                content: ticket.content,
                fields: ticket.fields,
                relations: relations.map(relation => ({relationName: relation.relationName, childTicketId: relation.ticket.id})),
                createdAt: formatAuditDate(ticket.createdAt),
                createdBy: audit.createdBy || null,
                updatedAt: formatAuditDate(ticket.updatedAt),
                updatedBy: audit.updatedBy || null,
            }, null, 2)
            : renderTicketMarkdown(
                ticket,
                type ?? undefined,
                status ?? undefined,
                fields.filter(field => field.ticketTypeId === ticket.ticketTypeId),
                relations,
                audit,
                {types: allTypes, statuses: allStatuses},
            );

        if (options.output) {
            await writeOutput(content, options.output);
            console.log(chalk.cyan(`✔ - Output written to ${options.output}`));
            return;
        }

        console.log(format === "json" ? content : renderForDisplay(content, "md"));
    });

export const applyTicketCommand = createCommand()
    .name("apply")
    .description("Applies a JSON or Markdown file to an existing ticket (never creates one)")
    .argument("<file>", "Path to a JSON or Markdown file")
    .action(async (file: string) => {
        const filePath = resolvePath(file);

        if (!existsSync(filePath)) {
            console.error(chalk.red(`Error: no file found at "${filePath}"`));
            process.exitCode = 1;
            return;
        }

        const extension = extname(filePath).toLowerCase();
        const raw = await readFile(filePath, "utf-8");

        const db = DbContext.get();
        const ticketRepository = new TicketRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const statusRepository = new StatusRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const ticketFieldRepository = new TicketFieldRepository(new Logger("repository"), db);
        const updateTicket = new UpdateTicketUseCase(ticketRepository, ticketFieldRepository);

        const patch: UpdateTicket = {};
        let ticketId: number;

        if (extension === ".json") {
            let parsed: unknown;

            try {
                parsed = JSON.parse(raw);
            } catch (error) {
                console.error(chalk.red(`Error: file "${filePath}" is not valid JSON: ${error instanceof Error ? error.message : String(error)}`));
                process.exitCode = 1;
                return;
            }

            const result = updateTicketInputSchema.safeParse(parsed);

            if (!result.success) {
                console.error(chalk.red(`Error: invalid JSON file "${filePath}": ${result.error.issues.map(issue => `${issue.path.join(".") || "(root)"}: ${issue.message}`).join("; ")}`));
                process.exitCode = 1;
                return;
            }

            if (result.data.id === undefined) {
                console.error(chalk.red(`Error: file "${filePath}" must include an "id" field to target a ticket`));
                process.exitCode = 1;
                return;
            }

            ticketId = result.data.id;

            if (result.data.title !== undefined) {
                patch.title = result.data.title;
            }
            if (result.data.content !== undefined) {
                patch.content = result.data.content;
            }
            if (result.data.fields !== undefined) {
                patch.fields = result.data.fields as TicketFieldValues;
            }

            const ticket = await ticketRepository.findOne(ticketId);

            if (!ticket) {
                console.error(chalk.red(`Error: no ticket found with id "${ticketId}"`));
                process.exitCode = 1;
                return;
            }

            if (result.data.relations !== undefined && result.data.relations.length > 0) {
                patch.relations = await filterUnlinkedRelations(ticketRepository, ticket.id, result.data.relations);
            }

            if (result.data.status !== undefined) {
                const project = await projectRepository.get(ticket.projectId);
                const {data: allStatuses} = await statusRepository.find();
                const status = allStatuses.filter(candidate => isVisibleFromProject(candidate, project))
                    .find(candidate => candidate.slug === result.data.status);

                if (!status) {
                    console.error(chalk.red(`Error: no status found with slug "${result.data.status}" visible from project "${project.slug}"`));
                    process.exitCode = 1;
                    return;
                }

                patch.statusId = status.id;
            }

            const changed = await countTicketChanges(ticketRepository, ticket, patch);
            const updated = await updateTicket.execute(ticket.id, patch);

            await printMutationResult("update", changed, () => showTicketDetail(updated, "table", {}));
            return;
        }

        if (extension !== ".md" && extension !== ".markdown") {
            console.error(chalk.red(`Error: file "${filePath}" has an unsupported extension "${extension}" (expected .json, .md or .markdown)`));
            process.exitCode = 1;
            return;
        }

        let parsed;
        try {
            parsed = parseTicketMarkdown(raw);
        } catch (error) {
            const message = error instanceof TicketMarkdownError || error instanceof Error ? error.message : String(error);
            console.error(chalk.red(`Error: file "${filePath}" is not a valid ticket Markdown document: ${message}`));
            process.exitCode = 1;
            return;
        }

        const ticket = await ticketRepository.findOne(parsed.id);

        if (!ticket) {
            console.error(chalk.red(`Error: no ticket found with id "${parsed.id}"`));
            process.exitCode = 1;
            return;
        }

        if (parsed.title !== undefined) {
            patch.title = parsed.title;
        }
        patch.content = parsed.content;

        const {data: allFields} = await ticketFieldRepository.find();
        const fieldsForType = allFields.filter(field => field.ticketTypeId === ticket.ticketTypeId);
        const fields: TicketFieldValues = {...ticket.fields};

        for (const [label, rawValue] of Object.entries(parsed.fieldLabels)) {
            const field = fieldsForType.find(candidate => candidate.label === label);

            if (!field) {
                console.error(chalk.red(`Error: file "${filePath}" references unknown field "${label}" for this ticket's type`));
                process.exitCode = 1;
                return;
            }

            fields[field.name] = field.type === TicketFieldTypeEnum.NUMBER
                ? Number(rawValue)
                : field.type === TicketFieldTypeEnum.BOOLEAN
                    ? rawValue === "true"
                    : rawValue;
        }

        patch.fields = fields;

        if (parsed.statusText !== undefined) {
            const project = await projectRepository.get(ticket.projectId);
            const {data: allStatuses} = await statusRepository.find();
            const status = findStatusByText(allStatuses.filter(candidate => isVisibleFromProject(candidate, project)), parsed.statusText);

            if (!status) {
                console.error(chalk.red(`Error: no status found matching "${parsed.statusText}" visible from this ticket's project`));
                process.exitCode = 1;
                return;
            }

            patch.statusId = status.id;
        }

        if (parsed.relations.length > 0) {
            patch.relations = await filterUnlinkedRelations(ticketRepository, ticket.id, parsed.relations);
        }

        const changed = await countTicketChanges(ticketRepository, ticket, patch);
        const updated = await updateTicket.execute(ticket.id, patch);

        await printMutationResult("update", changed, () => showTicketDetail(updated, "table", {}));
    });


