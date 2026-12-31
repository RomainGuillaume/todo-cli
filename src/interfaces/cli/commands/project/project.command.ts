import {existsSync} from "node:fs";
import {readFile} from "node:fs/promises";
import {extname, resolve as resolvePath} from "node:path";
import {createCommand} from "../../utils/command-factory.js";
import {ConfigService} from "../../../../infrastructure/adapters/config/config.service.js";
import {input, select} from "@inquirer/prompts";
import chalk from "chalk";
import {grayHint} from "../../utils/prompt-style.js";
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
import {resolveInputOrPrintError} from "../../utils/resolve-input.js";
import {loadDefaultOutputFormat} from "../../utils/default-output-format.js";
import {markdownTableToObject, MarkdownTableError} from "../../utils/markdown-table.js";
import {createProjectInputSchema, updateProjectInputSchema} from "../../../../core/entities/project/project.input-schema.js";
import {resolveAuditNames, toAuditCells, toAuditJson, AUDIT_DETAIL_COLUMNS, type AuditNames} from "../../utils/audit.js";
import {resolveColumns} from "../../utils/columns.js";
import {printMutationResult, countFilledFields, countChangedFields} from "../../utils/mutation-result.js";
import {CliActingUserAdapter} from "../../../../infrastructure/adapters/acting-user/cli-acting-user.adapter.js";

const PROJECT_COLUMNS = ["id", "organizationId", "slug", "name", "createdAt"];
const PROJECT_LIST_COLUMNS = [...PROJECT_COLUMNS, ...AUDIT_DETAIL_COLUMNS];
const PROJECT_DETAIL_COLUMNS = [...PROJECT_COLUMNS, "users", ...AUDIT_DETAIL_COLUMNS];

type ListOptions = {
    format?: OutputFormat;
    json?: boolean;
    md?: boolean;
    output?: string;
    filter?: string;
    columns?: string;
};

type OrganizationScopedOptions = {
    organization?: string;
};

/**
 * Prints the currently selected organization (`tea config use --organization`), if any.
 * Purely informative: it never filters the projects. Written to the standard error so
 * that json/md outputs and redirections stay clean.
 */
function printCurrentOrganization(): void {
    const slug = new ConfigService().load().currentOrganizationSlug;

    if (slug) {
        console.error(chalk.gray(`Current organization: ${slug}`));
    }
}

/**
 * Projects a project entity into a flat, displayable row.
 * @param project - The project to project.
 * @param audit - Names of the creator and of the last modifier (ADR-0007), empty when unknown.
 * @returns The displayable row.
 */
function toDisplayRow(project: Project, audit: AuditNames): Record<string, unknown> {
    return {
        id: project.id,
        organizationId: project.organizationId,
        slug: project.slug,
        name: project.name,
        createdAt: project.createdAt.toISOString().slice(0, 10),
        ...toAuditCells(project, audit),
    };
}

/**
 * Projects a project entity into a displayable row including its
 * authorized users, for the detail ("cat") view.
 * @param project - The project to project.
 * @param projectRepository - Repository used to fetch the authorized users.
 * @param audit - Names of the creator and of the last modifier (ADR-0007), empty when unknown.
 * @returns The displayable row, with a "users" column listing user names and the audit columns.
 */
async function toDetailRow(project: Project, projectRepository: ProjectRepository, audit: AuditNames): Promise<Record<string, unknown>> {
    const users = await projectRepository.listUsers(project.id);

    return {
        ...toDisplayRow(project, audit),
        users: users.map(user => user.name).join(", "),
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
 * Resolves the organization a new project/user belongs to from an optional
 * slug, falling back to the "single organization" default used by the
 * interactive prompt when it is omitted (Phase 23 schema comment): exactly
 * one organization exists → use it; none → error; several → `organizationSlug`
 * is required to disambiguate.
 * @param organizationRepository - Repository used to list the organizations.
 * @param organizationSlug - An optional organization slug.
 * @returns The resolved organization, or `null` if it could not be resolved.
 */
async function resolveOrganizationForCreate(
    organizationRepository: OrganizationRepository,
    organizationSlug?: string,
): Promise<Organization | null> {
    const {data: organizations} = await organizationRepository.find();

    if (organizationSlug) {
        const organization = organizations.find(candidate => candidate.slug === organizationSlug);

        if (!organization) {
            console.error(chalk.red(`Error: no organization found with slug "${organizationSlug}"`));
            process.exitCode = 1;
            return null;
        }

        return organization;
    }

    if (organizations.length === 0) {
        console.error(chalk.red('Error: no organization found. Create one first with "tea org add".'));
        process.exitCode = 1;
        return null;
    }

    if (organizations.length > 1) {
        console.error(chalk.red('Error: several organizations exist, specify "organizationSlug" to pick one.'));
        process.exitCode = 1;
        return null;
    }

    return organizations[0];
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

/**
 * Prints the detail of projects, the way `cat` does (Phase 51).
 * @param projects - The projects to display.
 * @param options - Rendering options; none after an `add`/`update`.
 */
async function showProjectDetails(projects: Project[], options: Omit<ListOptions, "filter">): Promise<void> {
    const db = DbContext.get();
    const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());
    const userRepository = new UserRepository(new Logger("repository"), db, new CliActingUserAdapter());
    const rows = await Promise.all(projects.map(async project => toDetailRow(project, projectRepository, await resolveAuditNames(userRepository, project))));

    printCurrentOrganization();
    await renderRows(rows, PROJECT_DETAIL_COLUMNS, options);
}

const createProjectCommand = createCommand()
    .name("add")
    .description("Creates a project")
    .argument("[input]", "Inline JSON, or a path to a JSON/Markdown file, used instead of the interactive prompts")
    .action(async (input_: string | undefined) => {
        const db = DbContext.get();
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const createProject = new CreateProjectUseCase(projectRepository);

        const resolved = await resolveInputOrPrintError(input_, createProjectInputSchema, "create");

        if (resolved === null) {
            return;
        }

        let organizationId: Id;
        let name: string;

        if (resolved.mode === "interactive") {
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
                        name: `${candidate.name} ${grayHint(`(${candidate.slug})`)}`,
                        value: candidate,
                    })),
                });

            organizationId = organization.id;

            name = (await input({
                message: "What's the project name?",
                validate: value => value.trim().length > 0 || "A name is required",
            })).trim();
        } else {
            const organization = await resolveOrganizationForCreate(organizationRepository, resolved.data.organizationSlug);

            if (!organization) {
                return;
            }

            organizationId = organization.id;
            name = resolved.data.name;
        }

        const project = await createProject.execute({organizationId, name});

        await printMutationResult("add", countFilledFields({organizationId, name}), () => showProjectDetails([project], {}));
    });

const listProjectCommand = createCommand()
    .name("ls")
    .aliases(["all", "list"])
    .description("Lists projects")
    .option("--format <format>", "Output format: table, json, markdown or md")
    .option("--json", "Shorthand for --format json")
    .option("--md", "Shorthand for --format md")
    .option("--output <file>", "Writes the output to a file instead of the standard output")
    .option("--filter <expression>", "Filters rows, e.g. \"name=Website\"")
    .option("--columns <columns>", "Comma-separated list of columns to display, e.g. \"id,name\"")
    .action(async (options: ListOptions) => {
        const columns = resolveColumns(PROJECT_LIST_COLUMNS, options);

        if (!columns.ok) {
            console.error(chalk.red(`Error: ${columns.error}`));
            process.exitCode = 1;
            return;
        }

        const db = DbContext.get();
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const userRepository = new UserRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const {data} = await projectRepository.find();
        const rows = await Promise.all(data.map(async project => toDisplayRow(project, await resolveAuditNames(userRepository, project))));

        printCurrentOrganization();
        await renderRows(rows, columns.columns, options, loadDefaultOutputFormat());
    });

const showProjectCommand = createCommand()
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
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());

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

        await showProjectDetails(matches, options);
    });

const removeProjectCommand = createCommand()
    .name("rm")
    .aliases(["delete", "erase"])
    .description("Removes a project")
    .argument("<slug>", "Slug of the project")
    .option("--organization <slug>", "Disambiguates the project by its organization's slug")
    .option("-f, --force", "Removes the project even if tickets are linked to it", false)
    .action(async (slug: string, options: OrganizationScopedOptions & {force: boolean}) => {
        const db = DbContext.get();
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());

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

const addProjectUserCommand = createCommand()
    .name("add")
    .description("Authorizes a user to work on a project")
    .argument("<project>", "Slug of the project")
    .argument("<user>", "Name of the user")
    .option("--organization <slug>", "Disambiguates the project by its organization's slug")
    .action(async (projectSlug: string, userName: string, options: OrganizationScopedOptions) => {
        const db = DbContext.get();
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const userRepository = new UserRepository(new Logger("repository"), db, new CliActingUserAdapter());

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

const removeProjectUserCommand = createCommand()
    .name("rm")
    .description("Revokes a user's authorization on a project")
    .argument("<project>", "Slug of the project")
    .argument("<user>", "Name of the user")
    .option("--organization <slug>", "Disambiguates the project by its organization's slug")
    .action(async (projectSlug: string, userName: string, options: OrganizationScopedOptions) => {
        const db = DbContext.get();
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const userRepository = new UserRepository(new Logger("repository"), db, new CliActingUserAdapter());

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

const projectUserCommand = createCommand()
    .name("user")
    .description("Manages the users authorized to work on a project")
    .addCommand(addProjectUserCommand)
    .addCommand(removeProjectUserCommand);

const PROJECT_INPUT_COLUMNS = Object.keys(updateProjectInputSchema.shape);

/**
 * Projects a project entity into the row shape of `updateProjectInputSchema`,
 * for `export`/`apply` round-trips (ADR-0006 point 4): distinct from
 * {@link toDisplayRow}, which is tailored for display, not re-ingestion.
 * @param project - The project to project.
 * @param organizations - The known organizations, used to resolve `organizationSlug`.
 * @returns The displayable row, keyed by the input schema's fields.
 */
function toInputRow(project: Project, organizations: Organization[]): Record<string, unknown> {
    const organization = organizations.find(candidate => candidate.id === project.organizationId);

    return {
        slug: project.slug,
        organizationSlug: organization?.slug,
        name: project.name,
    };
}

const exportProjectCommand = createCommand()
    .name("export")
    .description("Exports a project to JSON or Markdown, to the standard output or a file")
    .argument("<slug>", "Slug of the project")
    .option("--organization <slug>", "Disambiguates the project by its organization's slug")
    .option("--format <format>", "Output format: json or md (default: md)")
    .option("--json", "Shorthand for --format json")
    .option("--md", "Shorthand for --format md")
    .option("--output <file>", "Writes the output to a file instead of the standard output")
    .action(async (slug: string, options: Omit<ListOptions, "filter"> & OrganizationScopedOptions) => {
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
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const project = await resolveSingleProject(projectRepository, organizationRepository, slug, options.organization);

        if (!project) {
            return;
        }

        const {data: organizations} = await organizationRepository.find();
        const row = toInputRow(project, organizations);
        const audit = await resolveAuditNames(new UserRepository(new Logger("repository"), db, new CliActingUserAdapter()), project);

        const content = format === "json"
            ? JSON.stringify({...row, ...toAuditJson(project, audit)}, null, 2)
            : formatRows([row], PROJECT_INPUT_COLUMNS, {format: "md"});

        if (options.output) {
            await writeOutput(content, options.output);
            console.log(chalk.cyan(`✔ - Output written to ${options.output}`));
            return;
        }

        console.log(format === "json" ? content : renderForDisplay(content, "md"));
    });

const applyProjectCommand = createCommand()
    .name("apply")
    .description("Applies a JSON or Markdown file to an existing project (never creates one)")
    .argument("<file>", "Path to a JSON or Markdown file")
    .option("--organization <slug>", "Disambiguates the project by its organization's slug")
    .action(async (file: string, options: OrganizationScopedOptions) => {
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
                parsed = markdownTableToObject(raw, updateProjectInputSchema);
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

        const result = updateProjectInputSchema.safeParse(parsed);

        if (!result.success) {
            console.error(chalk.red(`Error: invalid file "${filePath}": ${result.error.issues.map(issue => `${issue.path.join(".") || "(root)"}: ${issue.message}`).join("; ")}`));
            process.exitCode = 1;
            return;
        }

        if (result.data.slug === undefined) {
            console.error(chalk.red(`Error: file "${filePath}" must include a "slug" field to target a project`));
            process.exitCode = 1;
            return;
        }

        const db = DbContext.get();
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const organizationSlug = result.data.organizationSlug ?? options.organization;
        const project = await resolveSingleProject(projectRepository, organizationRepository, result.data.slug, organizationSlug);

        if (!project) {
            return;
        }

        const name = result.data.name ?? project.name;

        const updated = await projectRepository.update(project.id, {name});

        await printMutationResult("update", countChangedFields(project, {name}), () => showProjectDetails([updated], {}));
    });

export const projectCommand = createCommand()
    .name("project")
    .description("Manages projects")
    .addCommand(createProjectCommand)
    .addCommand(listProjectCommand)
    .addCommand(showProjectCommand)
    .addCommand(removeProjectCommand)
    .addCommand(projectUserCommand)
    .addCommand(exportProjectCommand)
    .addCommand(applyProjectCommand);
