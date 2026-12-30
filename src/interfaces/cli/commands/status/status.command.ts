import {Command} from "commander";
import {input} from "@inquirer/prompts";
import chalk from "chalk";
import {Logger} from "../../../../infrastructure/adapters/logger/logger.js";
import {DbContext} from "../../../../infrastructure/databases/db-context.js";
import {StatusRepository} from "../../../../infrastructure/databases/sqlite/repositories/status.repository.js";
import {OrganizationRepository} from "../../../../infrastructure/databases/sqlite/repositories/organization.repository.js";
import {ProjectRepository} from "../../../../infrastructure/databases/sqlite/repositories/project.repository.js";
import {CreateStatusUseCase} from "../../../../application/use-cases/status/create-status.use-case.js";
import {promptForScope} from "../../utils/scope-prompt.js";
import type {Id} from "../../../../core/data/id.type.js";
import type {Status} from "../../../../core/entities/status/status.entity.js";
import type {Organization} from "../../../../core/entities/organization/organization.entity.js";
import type {Project} from "../../../../core/entities/project/project.entity.js";
import {formatRows, writeOutput, renderForDisplay, resolveOutputFormat, type OutputFormat} from "../../utils/output-formatter.js";
import {parseFilterOption} from "../../utils/filter-parser.js";
import {applyFilters} from "../../utils/apply-filters.js";

const STATUS_COLUMNS = ["icon", "slug", "name", "createdAt"];
const STATUS_DETAIL_COLUMNS = [...STATUS_COLUMNS, "scope"];

type ListOptions = {
    format?: OutputFormat;
    json?: boolean;
    md?: boolean;
    output?: string;
    filter?: string;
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
 * @returns The displayable row.
 */
function toDisplayRow(status: Status): Record<string, unknown> {
    return {
        icon: status.icon,
        slug: status.slug,
        name: status.name,
        createdAt: status.createdAt.toISOString().slice(0, 10),
    };
}

/**
 * Projects a status entity into a displayable row including its
 * organization/project scope, for the detail ("cat") view.
 * @param status - The status to project.
 * @param organizations - The known organizations, used to resolve the scope.
 * @param projects - The known projects, used to resolve the scope.
 * @returns The displayable row, with a "scope" column.
 */
function toDetailRow(status: Status, organizations: Organization[], projects: Project[]): Record<string, unknown> {
    return {
        ...toDisplayRow(status),
        scope: describeScope(status, organizations, projects),
    };
}

/**
 * Filters, formats and renders already-projected rows, either to the
 * standard output or to a file.
 * @param rows - The rows to render.
 * @param columns - The columns to display, in order.
 * @param options - Rendering options (format, output file, filter).
 */
async function renderRows(rows: Record<string, unknown>[], columns: string[], options: ListOptions): Promise<void> {
    const resolved = resolveOutputFormat(options);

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

const createStatusCommand = new Command()
    .name("add")
    .description("Crée un status")
    .action(async () => {
        const db = DbContext.get();
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db);
        const projectRepository = new ProjectRepository(new Logger("repository"), db);
        const statusRepository = new StatusRepository(new Logger("repository"), db);
        const createStatus = new CreateStatusUseCase(statusRepository);

        const scope = await promptForScope(organizationRepository, projectRepository, "this status");

        if (!scope) {
            return;
        }

        const icon = (await input({
            message: "What's the status icon? (emoji)",
            validate: value => value.trim().length > 0 || "An icon is required",
        })).trim();

        const name = (await input({
            message: "What's the status name?",
            validate: value => value.trim().length > 0 || "A name is required",
        })).trim();

        const status = await createStatus.execute({icon, name, ...scope});

        console.log(chalk.cyan(`✔ - Status "${status.icon} ${status.name}" (${status.slug}) saved`));
    });

const listStatusCommand = new Command()
    .name("ls")
    .aliases(["all", "list"])
    .description("Liste les status")
    .option("--format <format>", "Output format: table, json, markdown or md")
    .option("--json", "Shorthand for --format json")
    .option("--md", "Shorthand for --format md")
    .option("--output <file>", "Writes the output to a file instead of the standard output")
    .option("--filter <expression>", "Filters rows, e.g. \"name=Done\"")
    .action(async (options: ListOptions) => {
        const db = DbContext.get();
        const statusRepository = new StatusRepository(new Logger("repository"), db);

        const {data: statuses} = await statusRepository.find();

        await renderRows(statuses.map(toDisplayRow), STATUS_COLUMNS, options);
    });

const showStatusCommand = new Command()
    .name("cat")
    .aliases(["show", "detail"])
    .description("Affiche le détail d'un status")
    .argument("<slug>", "Slug of the status")
    .option("--organization <slug>", "Disambiguates the status by its organization's slug")
    .option("--project <slug>", "Disambiguates the status by its project's slug")
    .option("--format <format>", "Output format: table, json, markdown or md")
    .option("--json", "Shorthand for --format json")
    .option("--md", "Shorthand for --format md")
    .option("--output <file>", "Writes the output to a file instead of the standard output")
    .action(async (slug: string, options: Omit<ListOptions, "filter"> & ScopeDisambiguationOptions) => {
        const db = DbContext.get();
        const statusRepository = new StatusRepository(new Logger("repository"), db);
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db);
        const projectRepository = new ProjectRepository(new Logger("repository"), db);

        const {data: statuses} = await statusRepository.find();
        const {data: organizations} = await organizationRepository.find();
        const {data: projects} = await projectRepository.find();
        const matches = findStatusesBySlug(statuses, organizations, projects, slug, options.organization, options.project);

        if (matches.length === 0) {
            console.error(chalk.red(`Error: no status found with slug "${slug}"`));
            process.exitCode = 1;
            return;
        }

        const rows = matches.map(status => toDetailRow(status, organizations, projects));

        await renderRows(rows, STATUS_DETAIL_COLUMNS, options);
    });

const removeStatusCommand = new Command()
    .name("rm")
    .aliases(["delete", "erase"])
    .description("Supprime un status")
    .argument("<slug>", "Slug of the status")
    .option("--organization <slug>", "Disambiguates the status by its organization's slug")
    .option("--project <slug>", "Disambiguates the status by its project's slug")
    .option("-f, --force", "Removes the status even if tickets are linked to it", false)
    .action(async (slug: string, options: ScopeDisambiguationOptions & {force: boolean}) => {
        const db = DbContext.get();
        const statusRepository = new StatusRepository(new Logger("repository"), db);
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db);
        const projectRepository = new ProjectRepository(new Logger("repository"), db);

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

export const statusCommand = new Command()
    .name("status")
    .description("Gère les status de tickets")
    .addCommand(createStatusCommand)
    .addCommand(listStatusCommand)
    .addCommand(showStatusCommand)
    .addCommand(removeStatusCommand);
