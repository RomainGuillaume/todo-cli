import {existsSync} from "node:fs";
import {readFile} from "node:fs/promises";
import {extname, resolve as resolvePath} from "node:path";
import {createCommand} from "../../utils/command-factory.js";
import {input} from "@inquirer/prompts";
import chalk from "chalk";
import {Logger} from "../../../../infrastructure/adapters/logger/logger.js";
import {DbContext} from "../../../../infrastructure/databases/db-context.js";
import {StatusRepository} from "../../../../infrastructure/databases/sqlite/repositories/status.repository.js";
import {OrganizationRepository} from "../../../../infrastructure/databases/sqlite/repositories/organization.repository.js";
import {ProjectRepository} from "../../../../infrastructure/databases/sqlite/repositories/project.repository.js";
import {CreateStatusUseCase} from "../../../../application/use-cases/status/create-status.use-case.js";
import {promptForScope, type Scope} from "../../utils/scope-prompt.js";
import type {Id} from "../../../../core/data/id.type.js";
import type {Status} from "../../../../core/entities/status/status.entity.js";
import type {Organization} from "../../../../core/entities/organization/organization.entity.js";
import type {Project} from "../../../../core/entities/project/project.entity.js";
import {formatRows, writeOutput, renderForDisplay, resolveOutputFormat, type OutputFormat} from "../../utils/output-formatter.js";
import {parseFilterOption} from "../../utils/filter-parser.js";
import {applyFilters} from "../../utils/apply-filters.js";
import {resolveInputOrPrintError} from "../../utils/resolve-input.js";
import {loadDefaultOutputFormat} from "../../utils/default-output-format.js";
import {markdownTableToObject, MarkdownTableError} from "../../utils/markdown-table.js";
import {createStatusInputSchema, updateStatusInputSchema} from "../../../../core/entities/status/status.input-schema.js";
import {resolveAuditNames, toAuditCells, toAuditJson, AUDIT_DETAIL_COLUMNS, type AuditNames} from "../../utils/audit.js";
import {resolveColumns} from "../../utils/columns.js";
import {UserRepository} from "../../../../infrastructure/databases/sqlite/repositories/user.repository.js";
import {printMutationResult, countFilledFields, countChangedFields} from "../../utils/mutation-result.js";
import {grayHint} from "../../utils/prompt-style.js";
import {CliActingUserAdapter} from "../../../../infrastructure/adapters/acting-user/cli-acting-user.adapter.js";

const STATUS_COLUMNS = ["icon", "slug", "name", "createdAt"];
const STATUS_LIST_COLUMNS = [...STATUS_COLUMNS, ...AUDIT_DETAIL_COLUMNS];
const STATUS_DETAIL_COLUMNS = [...STATUS_COLUMNS, "scope", ...AUDIT_DETAIL_COLUMNS];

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
 * @param status - The status to describe.
 * @param organizations - The known organizations, used to resolve `organizationId`.
 * @param projects - The known projects, used to resolve `projectId`.
 * @returns A human-readable scope label.
 */
function describeScope(status: Status, organizations: Organization[], projects: Project[]): string {
    if (status.organizationId !== null) {
        const organization = organizations.find(candidate => candidate.id === status.organizationId);
        return `organization:${organization?.slug ?? status.organizationId}`;
    }

    const project = projects.find(candidate => candidate.id === status.projectId);
    return `project:${project?.slug ?? status.projectId}`;
}

/**
 * Projects a status entity into a flat, displayable row.
 * @param status - The status to project.
 * @param audit - Names of the creator and of the last modifier (ADR-0007), empty when unknown.
 * @returns The displayable row.
 */
function toDisplayRow(status: Status, audit: AuditNames): Record<string, unknown> {
    return {
        icon: status.icon,
        slug: status.slug,
        name: status.name,
        createdAt: status.createdAt.toISOString().slice(0, 10),
        ...toAuditCells(status, audit),
    };
}

/**
 * Projects a status entity into a displayable row including its
 * organization/project scope, for the detail ("cat") view.
 * @param status - The status to project.
 * @param organizations - The known organizations, used to resolve the scope.
 * @param projects - The known projects, used to resolve the scope.
 * @param audit - Names of the creator and of the last modifier (ADR-0007), empty when unknown.
 * @returns The displayable row, with a "scope" column and the audit columns.
 */
function toDetailRow(status: Status, organizations: Organization[], projects: Project[], audit: AuditNames): Record<string, unknown> {
    return {
        ...toDisplayRow(status, audit),
        scope: describeScope(status, organizations, projects),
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
 * Finds the statuses matching a slug, optionally narrowed down to a single
 * organization or project. A status's slug is only unique within its
 * organization or project (see ADR-0003), so several statuses can share
 * the same slug.
 * @param statuses - The statuses to search through.
 * @param organizations - The known organizations, used to resolve `organizationSlug`.
 * @param projects - The known projects, used to resolve `projectSlug`.
 * @param slug - The status slug to match.
 * @param organizationSlug - An optional organization slug to narrow the search down.
 * @param projectSlug - An optional project slug to narrow the search down.
 * @returns The matching statuses.
 */
function findStatusesBySlug(
    statuses: Status[],
    organizations: Organization[],
    projects: Project[],
    slug: string,
    organizationSlug?: string,
    projectSlug?: string,
): Status[] {
    let candidates = statuses.filter(status => status.slug === slug);

    if (organizationSlug) {
        const organization = organizations.find(candidate => candidate.slug === organizationSlug);
        candidates = organization ? candidates.filter(status => status.organizationId === organization.id) : [];
    }

    if (projectSlug) {
        const project = projects.find(candidate => candidate.slug === projectSlug);
        candidates = project ? candidates.filter(status => status.projectId === project.id) : [];
    }

    return candidates;
}

/**
 * Resolves exactly one status by its slug, printing a clear error and
 * setting the process exit code when the slug is not found or ambiguous.
 * @param statusRepository - Repository used to list the statuses.
 * @param organizationRepository - Repository used to resolve `organizationSlug`.
 * @param projectRepository - Repository used to resolve `projectSlug`.
 * @param slug - The status slug to resolve.
 * @param options - An optional organization/project slug to disambiguate the status.
 * @returns The resolved status, or `null` if it could not be resolved.
 */
async function resolveSingleStatus(
    statusRepository: StatusRepository,
    organizationRepository: OrganizationRepository,
    projectRepository: ProjectRepository,
    slug: string,
    options: ScopeDisambiguationOptions,
): Promise<Status | null> {
    const {data: statuses} = await statusRepository.find();
    const {data: organizations} = await organizationRepository.find();
    const {data: projects} = await projectRepository.find();
    const matches = findStatusesBySlug(statuses, organizations, projects, slug, options.organization, options.project);

    if (matches.length === 0) {
        console.error(chalk.red(`Error: no status found with slug "${slug}"`));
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
 * Resolves an organization-or-project scope from slugs supplied via the
 * JSON/file input mode, printing a clear error (and setting the exit code)
 * when neither/both are given or the slug does not resolve, per ADR-0003.
 * @param organizationRepository - Repository used to resolve `organizationSlug`.
 * @param projectRepository - Repository used to resolve `projectSlug`.
 * @param organizationSlug - The organization slug, if any.
 * @param projectSlug - The project slug, if any.
 * @returns The resolved scope, or `null` if it could not be resolved.
 */
async function resolveScopeFromSlugs(
    organizationRepository: OrganizationRepository,
    projectRepository: ProjectRepository,
    organizationSlug?: string,
    projectSlug?: string,
): Promise<Scope | null> {
    if (organizationSlug && projectSlug) {
        console.error(chalk.red("Error: specify only one of \"organizationSlug\" or \"projectSlug\", not both"));
        process.exitCode = 1;
        return null;
    }

    if (organizationSlug) {
        const {data: organizations} = await organizationRepository.find();
        const organization = organizations.find(candidate => candidate.slug === organizationSlug);

        if (!organization) {
            console.error(chalk.red(`Error: no organization found with slug "${organizationSlug}"`));
            process.exitCode = 1;
            return null;
        }

        return {organizationId: organization.id, projectId: null};
    }

    if (projectSlug) {
        const {data: projects} = await projectRepository.find();
        const project = projects.find(candidate => candidate.slug === projectSlug);

        if (!project) {
            console.error(chalk.red(`Error: no project found with slug "${projectSlug}"`));
            process.exitCode = 1;
            return null;
        }

        return {organizationId: null, projectId: project.id};
    }

    console.error(chalk.red("Error: exactly one of \"organizationSlug\" or \"projectSlug\" is required"));
    process.exitCode = 1;
    return null;
}

/**
 * Projects a status entity into the row shape of `updateStatusInputSchema`,
 * for `export`/`apply` round-trips (ADR-0006 point 4): distinct from
 * {@link toDetailRow}, which is tailored for display, not re-ingestion.
 * @param status - The status to project.
 * @param organizations - The known organizations, used to resolve `organizationSlug`.
 * @param projects - The known projects, used to resolve `projectSlug`.
 * @returns The displayable row, keyed by the input schema's fields.
 */
function toInputRow(status: Status, organizations: Organization[], projects: Project[]): Record<string, unknown> {
    const organization = status.organizationId !== null
        ? organizations.find(candidate => candidate.id === status.organizationId)
        : undefined;
    const project = status.projectId !== null
        ? projects.find(candidate => candidate.id === status.projectId)
        : undefined;

    return {
        slug: status.slug,
        icon: status.icon,
        name: status.name,
        organizationSlug: organization?.slug,
        projectSlug: project?.slug,
    };
}

const STATUS_INPUT_COLUMNS = Object.keys(updateStatusInputSchema.shape);

/**
 * Checks whether tickets are already linked to a status.
 *
 * The `ticket` table is not delivered yet (Lot 4, Phase 17): this is a
 * deliberate no-op placeholder that always reports no linked tickets. It
 * will be completed in Phase 17 once the ticket repository exists.
 * @param _statusId - Identifier of the status to check.
 * @returns Always `false` until Phase 17.
 */
async function hasLinkedTickets(_statusId: Id): Promise<boolean> {
    return false;
}

/**
 * Prints the detail of statuses, the way `cat` does (Phase 51).
 * @param statuses - The statuses to display.
 * @param options - Rendering options; none after an `add`/`update`.
 */
async function showStatusDetails(statuses: Status[], options: Omit<ListOptions, "filter">): Promise<void> {
    const db = DbContext.get();
    const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
    const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());
    const userRepository = new UserRepository(new Logger("repository"), db, new CliActingUserAdapter());

    const {data: organizations} = await organizationRepository.find();
    const {data: projects} = await projectRepository.find();
    const rows = await Promise.all(statuses.map(async status => toDetailRow(status, organizations, projects, await resolveAuditNames(userRepository, status))));

    await renderRows(rows, STATUS_DETAIL_COLUMNS, options);
}

const createStatusCommand = createCommand()
    .name("add")
    .description("Creates a status")
    .argument("[input]", "Inline JSON, or a path to a JSON/Markdown file, used instead of the interactive prompts")
    .action(async (input_: string | undefined) => {
        const db = DbContext.get();
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const statusRepository = new StatusRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const createStatus = new CreateStatusUseCase(statusRepository);

        const resolved = await resolveInputOrPrintError(input_, createStatusInputSchema, "create");

        if (resolved === null) {
            return;
        }

        let icon: string;
        let name: string;
        let scope: Scope;

        if (resolved.mode === "interactive") {
            const promptedScope = await promptForScope(organizationRepository, projectRepository, "this status");

            if (!promptedScope) {
                return;
            }

            scope = promptedScope;

            icon = (await input({
                message: `What's the status icon? ${grayHint("(emoji)")}`,
                validate: value => value.trim().length > 0 || "An icon is required",
            })).trim();

            name = (await input({
                message: "What's the status name?",
                validate: value => value.trim().length > 0 || "A name is required",
            })).trim();
        } else {
            const payload = resolved.data;
            const resolvedScope = await resolveScopeFromSlugs(
                organizationRepository,
                projectRepository,
                payload.organizationSlug,
                payload.projectSlug,
            );

            if (!resolvedScope) {
                return;
            }

            scope = resolvedScope;
            icon = payload.icon;
            name = payload.name;
        }

        const status = await createStatus.execute({icon, name, ...scope});

        await printMutationResult("add", countFilledFields({icon, name, ...scope}), () => showStatusDetails([status], {}));
    });

const listStatusCommand = createCommand()
    .name("ls")
    .aliases(["all", "list"])
    .description("Lists statuses")
    .option("--format <format>", "Output format: table, json, markdown or md")
    .option("--json", "Shorthand for --format json")
    .option("--md", "Shorthand for --format md")
    .option("--output <file>", "Writes the output to a file instead of the standard output")
    .option("--filter <expression>", "Filters rows, e.g. \"name=Done\"")
    .option("--columns <columns>", "Comma-separated list of columns to display, e.g. \"id,name\"")
    .action(async (options: ListOptions) => {
        const columns = resolveColumns(STATUS_LIST_COLUMNS, options);

        if (!columns.ok) {
            console.error(chalk.red(`Error: ${columns.error}`));
            process.exitCode = 1;
            return;
        }

        const db = DbContext.get();
        const statusRepository = new StatusRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const userRepository = new UserRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const {data: statuses} = await statusRepository.find();
        const rows = await Promise.all(statuses.map(async status => toDisplayRow(status, await resolveAuditNames(userRepository, status))));

        await renderRows(rows, columns.columns, options, loadDefaultOutputFormat());
    });

const showStatusCommand = createCommand()
    .name("cat")
    .aliases(["show", "detail"])
    .description("Shows a status's details")
    .argument("<slug>", "Slug of the status")
    .option("--organization <slug>", "Disambiguates the status by its organization's slug")
    .option("--project <slug>", "Disambiguates the status by its project's slug")
    .option("--format <format>", "Output format: table, json, markdown or md")
    .option("--json", "Shorthand for --format json")
    .option("--md", "Shorthand for --format md")
    .option("--output <file>", "Writes the output to a file instead of the standard output")
    .action(async (slug: string, options: Omit<ListOptions, "filter"> & ScopeDisambiguationOptions) => {
        const db = DbContext.get();
        const statusRepository = new StatusRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const {data: statuses} = await statusRepository.find();
        const {data: organizations} = await organizationRepository.find();
        const {data: projects} = await projectRepository.find();
        const matches = findStatusesBySlug(statuses, organizations, projects, slug, options.organization, options.project);

        if (matches.length === 0) {
            console.error(chalk.red(`Error: no status found with slug "${slug}"`));
            process.exitCode = 1;
            return;
        }

        await showStatusDetails(matches, options);
    });

const removeStatusCommand = createCommand()
    .name("rm")
    .aliases(["delete", "erase"])
    .description("Removes a status")
    .argument("<slug>", "Slug of the status")
    .option("--organization <slug>", "Disambiguates the status by its organization's slug")
    .option("--project <slug>", "Disambiguates the status by its project's slug")
    .option("-f, --force", "Removes the status even if tickets are linked to it", false)
    .action(async (slug: string, options: ScopeDisambiguationOptions & {force: boolean}) => {
        const db = DbContext.get();
        const statusRepository = new StatusRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const status = await resolveSingleStatus(
            statusRepository,
            organizationRepository,
            projectRepository,
            slug,
            options,
        );

        if (!status) {
            return;
        }

        if (!options.force && (await hasLinkedTickets(status.id))) {
            console.error(
                chalk.red(`Error: Your project has linked tickets using the "${status.name}" status.`),
            );
            process.exitCode = 1;
            return;
        }

        await statusRepository.delete(status.id);

        console.log(chalk.cyan(`✔ - Status "${status.slug}" removed`));
    });

const exportStatusCommand = createCommand()
    .name("export")
    .description("Exports a status to JSON or Markdown, to the standard output or a file")
    .argument("<slug>", "Slug of the status")
    .option("--organization <slug>", "Disambiguates the status by its organization's slug")
    .option("--project <slug>", "Disambiguates the status by its project's slug")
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
        const statusRepository = new StatusRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const status = await resolveSingleStatus(statusRepository, organizationRepository, projectRepository, slug, options);

        if (!status) {
            return;
        }

        const {data: organizations} = await organizationRepository.find();
        const {data: projects} = await projectRepository.find();
        const row = toInputRow(status, organizations, projects);
        const audit = await resolveAuditNames(new UserRepository(new Logger("repository"), db, new CliActingUserAdapter()), status);

        const content = format === "json"
            ? JSON.stringify({...row, ...toAuditJson(status, audit)}, null, 2)
            : formatRows([row], STATUS_INPUT_COLUMNS, {format: "md"});

        if (options.output) {
            await writeOutput(content, options.output);
            console.log(chalk.cyan(`✔ - Output written to ${options.output}`));
            return;
        }

        console.log(format === "json" ? content : renderForDisplay(content, "md"));
    });

const applyStatusCommand = createCommand()
    .name("apply")
    .description("Applies a JSON or Markdown file to an existing status (never creates one)")
    .argument("<file>", "Path to a JSON or Markdown file")
    .option("--organization <slug>", "Disambiguates the status by its organization's slug")
    .option("--project <slug>", "Disambiguates the status by its project's slug")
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
                parsed = markdownTableToObject(raw, updateStatusInputSchema);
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

        const result = updateStatusInputSchema.safeParse(parsed);

        if (!result.success) {
            console.error(chalk.red(`Error: invalid file "${filePath}": ${result.error.issues.map(issue => `${issue.path.join(".") || "(root)"}: ${issue.message}`).join("; ")}`));
            process.exitCode = 1;
            return;
        }

        if (result.data.slug === undefined) {
            console.error(chalk.red(`Error: file "${filePath}" must include a "slug" field to target a status`));
            process.exitCode = 1;
            return;
        }

        const db = DbContext.get();
        const statusRepository = new StatusRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const status = await resolveSingleStatus(statusRepository, organizationRepository, projectRepository, result.data.slug, options);

        if (!status) {
            return;
        }

        let icon = status.icon;
        let name = status.name;
        let organizationId = status.organizationId;
        let projectId = status.projectId;

        if (result.data.icon !== undefined) {
            icon = result.data.icon;
        }
        if (result.data.name !== undefined) {
            name = result.data.name;
        }

        if (result.data.organizationSlug !== undefined || result.data.projectSlug !== undefined) {
            const scope = await resolveScopeFromSlugs(
                organizationRepository,
                projectRepository,
                result.data.organizationSlug,
                result.data.projectSlug,
            );

            if (!scope) {
                return;
            }

            organizationId = scope.organizationId;
            projectId = scope.projectId;
        }

        const patch = {icon, name, organizationId, projectId};
        const updated = await statusRepository.update(status.id, patch);

        await printMutationResult("update", countChangedFields(status, patch), () => showStatusDetails([updated], {}));
    });

export const statusCommand = createCommand()
    .name("status")
    .description("Manages statuses")
    .addCommand(createStatusCommand)
    .addCommand(listStatusCommand)
    .addCommand(showStatusCommand)
    .addCommand(removeStatusCommand)
    .addCommand(exportStatusCommand)
    .addCommand(applyStatusCommand);
