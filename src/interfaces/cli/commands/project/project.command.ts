import {Command} from "commander";
import {input, select} from "@inquirer/prompts";
import chalk from "chalk";
import {Logger} from "../../../../infrastructure/adapters/logger/logger.js";
import {DbContext} from "../../../../infrastructure/databases/db-context.js";
import {OrganizationRepository} from "../../../../infrastructure/databases/sqlite/repositories/organization.repository.js";
import {ProjectRepository} from "../../../../infrastructure/databases/sqlite/repositories/project.repository.js";
import {UserRepository} from "../../../../infrastructure/databases/sqlite/repositories/user.repository.js";
import {CreateProjectUseCase} from "../../../../application/use-cases/project/create-project.use-case.js";
import type {Id} from "../../../../core/data/id.type.js";
import type {Organization} from "../../../../core/entities/organization/organization.entity.js";
import type {Project} from "../../../../core/entities/project/project.entity.js";
import type {User} from "../../../../core/entities/user/user.entity.js";
import {formatRows, writeOutput, renderForDisplay, resolveOutputFormat, type OutputFormat} from "../../utils/output-formatter.js";
import {parseFilterOption} from "../../utils/filter-parser.js";
import {applyFilters} from "../../utils/apply-filters.js";

const PROJECT_COLUMNS = ["id", "organizationId", "slug", "name", "createdAt"];
const PROJECT_DETAIL_COLUMNS = [...PROJECT_COLUMNS, "users"];

type ListOptions = {
    format?: OutputFormat;
    json?: boolean;
    md?: boolean;
    output?: string;
    filter?: string;
};

type OrganizationScopedOptions = {
    organization?: string;
};

/**
 * Projects a project entity into a flat, displayable row.
 * @param project - The project to project.
 * @returns The displayable row.
 */
function toDisplayRow(project: Project): Record<string, unknown> {
    return {
        id: project.id,
        organizationId: project.organizationId,
        slug: project.slug,
        name: project.name,
        createdAt: project.createdAt.toISOString().slice(0, 10),
    };
}

/**
 * Projects a project entity into a displayable row including its
 * authorized users, for the detail ("cat") view.
 * @param project - The project to project.
 * @param projectRepository - Repository used to fetch the authorized users.
 * @returns The displayable row, with a "users" column listing user names.
 */
async function toDetailRow(project: Project, projectRepository: ProjectRepository): Promise<Record<string, unknown>> {
    const users = await projectRepository.listUsers(project.id);

    return {
        ...toDisplayRow(project),
        users: users.map(user => user.name).join(", "),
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
 * Finds the projects matching a slug, optionally narrowed down to a single
 * organization. A project's slug is only unique within its organization
 * (see ADR-0003), so several projects can share the same slug.
 * @param projects - The projects to search through.
 * @param organizations - The known organizations, used to resolve `organizationSlug`.
 * @param slug - The project slug to match.
 * @param organizationSlug - An optional organization slug to narrow the search down.
 * @returns The matching projects.
 */
function findProjectsBySlug(
    projects: Project[],
    organizations: Organization[],
    slug: string,
    organizationSlug?: string,
): Project[] {
    const candidates = projects.filter(project => project.slug === slug);

    if (!organizationSlug) {
        return candidates;
    }

    const organization = organizations.find(candidate => candidate.slug === organizationSlug);

    return organization ? candidates.filter(project => project.organizationId === organization.id) : [];
}

/**
 * Resolves exactly one project by its slug, printing a clear error and
 * setting the process exit code when the slug is not found or ambiguous.
 * @param projectRepository - Repository used to list the projects.
 * @param organizationRepository - Repository used to resolve `organizationSlug`.
 * @param slug - The project slug to resolve.
 * @param organizationSlug - An optional organization slug to disambiguate the project.
 * @returns The resolved project, or `null` if it could not be resolved.
 */
async function resolveSingleProject(
    projectRepository: ProjectRepository,
    organizationRepository: OrganizationRepository,
    slug: string,
    organizationSlug?: string,
): Promise<Project | null> {
    const {data: projects} = await projectRepository.find();
    const {data: organizations} = await organizationRepository.find();
    const matches = findProjectsBySlug(projects, organizations, slug, organizationSlug);

    if (matches.length === 0) {
        console.error(
            chalk.red(
                `Error: no project found with slug "${slug}"${organizationSlug ? ` in organization "${organizationSlug}"` : ""}`,
            ),
        );
        process.exitCode = 1;
        return null;
    }

    if (matches.length > 1) {
        console.error(
            chalk.red(
                `Error: slug "${slug}" is ambiguous, it exists in ${matches.length} organizations. Use --organization <slug> to disambiguate.`,
            ),
        );
        process.exitCode = 1;
        return null;
    }

    return matches[0];
}

/**
 * Resolves exactly one user by its name, printing a clear error and
 * setting the process exit code when the name is not found or ambiguous.
 * @param userRepository - Repository used to list the users.
 * @param name - The user name to resolve.
 * @returns The resolved user, or `null` if it could not be resolved.
 */
async function resolveSingleUser(userRepository: UserRepository, name: string): Promise<User | null> {
    const {data: users} = await userRepository.find();
    const matches = users.filter(user => user.name === name);

    if (matches.length === 0) {
        console.error(chalk.red(`Error: no user found with name "${name}"`));
        process.exitCode = 1;
        return null;
    }

    if (matches.length > 1) {
        console.error(chalk.red(`Error: user name "${name}" is ambiguous, ${matches.length} users found.`));
        process.exitCode = 1;
        return null;
    }

    return matches[0];
}

/**
 * Checks whether tickets are already linked to a project.
 *
 * The `ticket` table is not delivered yet (Lot 4, Phase 17): this is a
 * deliberate no-op placeholder that always reports no linked tickets. It
 * will be completed in Phase 17 once the ticket repository exists.
 * @param _projectId - Identifier of the project to check.
 * @returns Always `false` until Phase 17.
 */
async function hasLinkedTickets(_projectId: Id): Promise<boolean> {
    return false;
}

const createProjectCommand = new Command()
    .name("add")
    .description("Creates a project")
    .action(async () => {
        const db = DbContext.get();
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db);
        const projectRepository = new ProjectRepository(new Logger("repository"), db);
        const createProject = new CreateProjectUseCase(projectRepository);

        const {data: organizations} = await organizationRepository.find();

        if (organizations.length === 0) {
            console.error(
                chalk.red('Error: no organization found. Create one first with "tea org add".'),
            );
            process.exitCode = 1;
            return;
        }

        const organization = organizations.length === 1
            ? organizations[0]
            : await select({
                message: "Which organization does this project belong to?",
                choices: organizations.map(candidate => ({
                    name: `${candidate.name} (${candidate.slug})`,
                    value: candidate,
                })),
            });

        const name = (await input({
            message: "What's the project name?",
            validate: value => value.trim().length > 0 || "A name is required",
        })).trim();

        const project = await createProject.execute({organizationId: organization.id, name});

        console.log(chalk.cyan(`✔ - Project "${project.name}" (${project.slug}) saved`));
    });

const listProjectCommand = new Command()
    .name("ls")
    .aliases(["all", "list"])
    .description("Lists projects")
    .option("--format <format>", "Output format: table, json, markdown or md")
    .option("--json", "Shorthand for --format json")
    .option("--md", "Shorthand for --format md")
    .option("--output <file>", "Writes the output to a file instead of the standard output")
    .option("--filter <expression>", "Filters rows, e.g. \"name=Website\"")
    .action(async (options: ListOptions) => {
        const db = DbContext.get();
        const projectRepository = new ProjectRepository(new Logger("repository"), db);

        const {data} = await projectRepository.find();

        await renderRows(data.map(toDisplayRow), PROJECT_COLUMNS, options);
    });

const showProjectCommand = new Command()
    .name("cat")
    .aliases(["show", "detail"])
    .description("Shows a project's details, including its authorized users")
    .argument("<slug>", "Slug of the project")
    .option("--organization <slug>", "Disambiguates the project by its organization's slug")
    .option("--format <format>", "Output format: table, json, markdown or md")
    .option("--json", "Shorthand for --format json")
    .option("--md", "Shorthand for --format md")
    .option("--output <file>", "Writes the output to a file instead of the standard output")
    .action(async (slug: string, options: Omit<ListOptions, "filter"> & OrganizationScopedOptions) => {
        const db = DbContext.get();
        const projectRepository = new ProjectRepository(new Logger("repository"), db);
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db);

        const {data: projects} = await projectRepository.find();
        const {data: organizations} = await organizationRepository.find();
        const matches = findProjectsBySlug(projects, organizations, slug, options.organization);

        if (matches.length === 0) {
            console.error(
                chalk.red(
                    `Error: no project found with slug "${slug}"${options.organization ? ` in organization "${options.organization}"` : ""}`,
                ),
            );
            process.exitCode = 1;
            return;
        }

        const rows = await Promise.all(matches.map(project => toDetailRow(project, projectRepository)));

        await renderRows(rows, PROJECT_DETAIL_COLUMNS, options);
    });

const removeProjectCommand = new Command()
    .name("rm")
    .aliases(["delete", "erase"])
    .description("Removes a project")
    .argument("<slug>", "Slug of the project")
    .option("--organization <slug>", "Disambiguates the project by its organization's slug")
    .option("-f, --force", "Removes the project even if tickets are linked to it", false)
    .action(async (slug: string, options: OrganizationScopedOptions & {force: boolean}) => {
        const db = DbContext.get();
        const projectRepository = new ProjectRepository(new Logger("repository"), db);
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db);

        const project = await resolveSingleProject(projectRepository, organizationRepository, slug, options.organization);

        if (!project) {
            return;
        }

        if (!options.force && (await hasLinkedTickets(project.id))) {
            console.error(
                chalk.red(`Error: project "${project.slug}" has linked tickets. Use --force to remove it anyway.`),
            );
            process.exitCode = 1;
            return;
        }

        await projectRepository.delete(project.id);

        console.log(chalk.cyan(`✔ - Project "${project.slug}" removed`));
    });

const addProjectUserCommand = new Command()
    .name("add")
    .description("Authorizes a user to work on a project")
    .argument("<project>", "Slug of the project")
    .argument("<user>", "Name of the user")
    .option("--organization <slug>", "Disambiguates the project by its organization's slug")
    .action(async (projectSlug: string, userName: string, options: OrganizationScopedOptions) => {
        const db = DbContext.get();
        const projectRepository = new ProjectRepository(new Logger("repository"), db);
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db);
        const userRepository = new UserRepository(new Logger("repository"), db);

        const project = await resolveSingleProject(projectRepository, organizationRepository, projectSlug, options.organization);

        if (!project) {
            return;
        }

        const user = await resolveSingleUser(userRepository, userName);

        if (!user) {
            return;
        }

        await projectRepository.addUser(project.id, user.id);

        console.log(chalk.cyan(`✔ - User "${user.name}" authorized on project "${project.slug}"`));
    });

const removeProjectUserCommand = new Command()
    .name("rm")
    .description("Revokes a user's authorization on a project")
    .argument("<project>", "Slug of the project")
    .argument("<user>", "Name of the user")
    .option("--organization <slug>", "Disambiguates the project by its organization's slug")
    .action(async (projectSlug: string, userName: string, options: OrganizationScopedOptions) => {
        const db = DbContext.get();
        const projectRepository = new ProjectRepository(new Logger("repository"), db);
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db);
        const userRepository = new UserRepository(new Logger("repository"), db);

        const project = await resolveSingleProject(projectRepository, organizationRepository, projectSlug, options.organization);

        if (!project) {
            return;
        }

        const user = await resolveSingleUser(userRepository, userName);

        if (!user) {
            return;
        }

        await projectRepository.removeUser(project.id, user.id);

        console.log(chalk.cyan(`✔ - User "${user.name}" revoked from project "${project.slug}"`));
    });

const projectUserCommand = new Command()
    .name("user")
    .description("Manages the users authorized to work on a project")
    .addCommand(addProjectUserCommand)
    .addCommand(removeProjectUserCommand);

export const projectCommand = new Command()
    .name("project")
    .description("Manages projects")
    .addCommand(createProjectCommand)
    .addCommand(listProjectCommand)
    .addCommand(showProjectCommand)
    .addCommand(removeProjectCommand)
    .addCommand(projectUserCommand);
