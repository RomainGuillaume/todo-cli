import {existsSync, readFileSync} from "node:fs";
import {readFile} from "node:fs/promises";
import {extname, resolve as resolvePath} from "node:path";
import {createCommand} from "../../utils/command-factory.js";
import {input, select} from "@inquirer/prompts";
import chalk from "chalk";
import {grayHint} from "../../utils/prompt-style.js";
import {Logger} from "../../../../infrastructure/adapters/logger/logger.js";
import {DbContext} from "../../../../infrastructure/databases/db-context.js";
import {OrganizationRepository} from "../../../../infrastructure/databases/sqlite/repositories/organization.repository.js";
import {UserRepository} from "../../../../infrastructure/databases/sqlite/repositories/user.repository.js";
import {CreateUserUseCase} from "../../../../application/use-cases/user/create-user.use-case.js";
import type {Id} from "../../../../core/data/id.type.js";
import type {Organization} from "../../../../core/entities/organization/organization.entity.js";
import type {User} from "../../../../core/entities/user/user.entity.js";
import {formatRows, writeOutput, renderForDisplay, resolveOutputFormat, type OutputFormat} from "../../utils/output-formatter.js";
import {parseFilterOption} from "../../utils/filter-parser.js";
import {applyFilters} from "../../utils/apply-filters.js";
import {resolveInputOrPrintError} from "../../utils/resolve-input.js";
import {loadDefaultOutputFormat} from "../../utils/default-output-format.js";
import {markdownTableToObject, MarkdownTableError} from "../../utils/markdown-table.js";
import {createUserInputSchema, updateUserInputSchema} from "../../../../core/entities/user/user.input-schema.js";
import {resolveAuditNames, toAuditCells, toAuditJson, AUDIT_DETAIL_COLUMNS, type AuditNames} from "../../utils/audit.js";
import {resolveColumns} from "../../utils/columns.js";
import {ConfigService} from "../../../../infrastructure/adapters/config/config.service.js";
import {printMutationResult, countFilledFields, countChangedFields} from "../../utils/mutation-result.js";
import {CliActingUserAdapter} from "../../../../infrastructure/adapters/acting-user/cli-acting-user.adapter.js";

const USER_COLUMNS = ["id", "organizationId", "name", "createdAt", ...AUDIT_DETAIL_COLUMNS];

type ListOptions = {
    format?: OutputFormat;
    json?: boolean;
    md?: boolean;
    output?: string;
    filter?: string;
    columns?: string;
};

/**
 * Projects a user entity into a flat, displayable row.
 * @param user - The user to project.
 * @param audit - Names of the creator and of the last modifier (ADR-0007), empty when unknown.
 * @returns The displayable row.
 */
function toDisplayRow(user: User, audit: AuditNames): Record<string, unknown> {
    return {
        id: user.id,
        organizationId: user.organizationId,
        name: user.name,
        createdAt: user.createdAt.toISOString().slice(0, 10),
        ...toAuditCells(user, audit),
    };
}

/**
 * Filters, formats and renders a list of users, either to the standard
 * output or to a file.
 * @param users - The users to render.
 * @param auditByUser - Creator/last modifier names of each user, in the same order (ADR-0007).
 * @param options - Rendering options (format, output file, filter).
 * @param columns - The columns to display, in order.
 * @param defaultFormat - Persisted default format, only passed by the listing commands.
 */
async function renderUsers(users: User[], auditByUser: AuditNames[], options: ListOptions, columns: string[], defaultFormat?: OutputFormat): Promise<void> {
    const resolved = resolveOutputFormat(options, defaultFormat);

    if (!resolved.ok) {
        console.error(chalk.red(`Error: ${resolved.error}`));
        process.exitCode = 1;
        return;
    }

    let rows = users.map((user, index) => toDisplayRow(user, auditByUser[index]));

    if (options.filter) {
        const parsed = parseFilterOption(options.filter);

        if (!parsed.ok) {
            console.error(chalk.red(`Error: ${parsed.error}`));
            process.exitCode = 1;
            return;
        }

        rows = applyFilters(rows, parsed.filters);
    }

    const content = formatRows(rows, columns, {format: resolved.format});

    if (options.output) {
        await writeOutput(content, options.output);
        console.log(chalk.cyan(`✔ - Output written to ${options.output}`));
        return;
    }

    console.log(renderForDisplay(content, resolved.format));
}

/**
 * Finds the users matching an identifier, either their numeric id or their
 * exact name.
 * @param users - The users to search through.
 * @param idOrName - The identifier or name to match.
 * @returns The matching users.
 */
function findUsersByIdOrName(users: User[], idOrName: string): User[] {
    const id = Number(idOrName);

    if (Number.isInteger(id)) {
        const match = users.find(candidate => candidate.id === id);
        return match ? [match] : [];
    }

    return users.filter(candidate => candidate.name === idOrName);
}

/**
 * Resolves exactly one user by its id or name, printing a clear error and
 * setting the process exit code when it is not found or ambiguous.
 * @param userRepository - Repository used to list the users.
 * @param idOrName - The identifier or name to resolve.
 * @returns The resolved user, or `null` if it could not be resolved.
 */
async function resolveSingleUser(userRepository: UserRepository, idOrName: string): Promise<User | null> {
    const {data: users} = await userRepository.find();
    const matches = findUsersByIdOrName(users, idOrName);

    if (matches.length === 0) {
        console.error(chalk.red(`Error: no user found with id or name "${idOrName}"`));
        process.exitCode = 1;
        return null;
    }

    if (matches.length > 1) {
        console.error(chalk.red(`Error: "${idOrName}" is ambiguous, ${matches.length} users found.`));
        process.exitCode = 1;
        return null;
    }

    return matches[0];
}

/**
 * Resolves the organization a new user belongs to from an optional slug,
 * falling back to the "single organization" default used by the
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
 * Prints a user's detail, the way `cat` does (Phase 51).
 * @param user - The user to display.
 * @param options - Rendering options; none after an `add`/`update`.
 */
async function showUserDetail(user: User, options: Omit<ListOptions, "filter">): Promise<void> {
    const userRepository = new UserRepository(new Logger("repository"), DbContext.get(), new CliActingUserAdapter());

    await renderUsers([user], [await resolveAuditNames(userRepository, user)], options, USER_COLUMNS);
}

const createUserCommand = createCommand()
    .name("add")
    .description("Creates a user")
    .argument("[input]", "Inline JSON, or a path to a JSON/Markdown file, used instead of the interactive prompts")
    .action(async (input_: string | undefined) => {
        const db = DbContext.get();
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const userRepository = new UserRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const createUser = new CreateUserUseCase(userRepository);

        const resolved = await resolveInputOrPrintError(input_, createUserInputSchema, "create");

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
                    message: "Which organization does this user belong to?",
                    choices: organizations.map(candidate => ({
                        name: `${candidate.name} ${grayHint(`(${candidate.slug})`)}`,
                        value: candidate,
                    })),
                });

            organizationId = organization.id;

            name = (await input({
                message: "What's the user name?",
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

        const user = await createUser.execute({organizationId, name});

        await printMutationResult("add", countFilledFields({organizationId, name}), () => showUserDetail(user, {}));
    });

const listUserCommand = createCommand()
    .name("ls")
    .aliases(["all", "list"])
    .description("Lists users")
    .option("--format <format>", "Output format: table, json, markdown or md")
    .option("--json", "Shorthand for --format json")
    .option("--md", "Shorthand for --format md")
    .option("--output <file>", "Writes the output to a file instead of the standard output")
    .option("--filter <expression>", "Filters rows, e.g. \"name=Maxwell\"")
    .option("--columns <columns>", "Comma-separated list of columns to display, e.g. \"id,name\"")
    .action(async (options: ListOptions) => {
        const columns = resolveColumns(USER_COLUMNS, options);

        if (!columns.ok) {
            console.error(chalk.red(`Error: ${columns.error}`));
            process.exitCode = 1;
            return;
        }

        const db = DbContext.get();
        const userRepository = new UserRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const {data} = await userRepository.find();
        const auditByUser = await Promise.all(data.map(user => resolveAuditNames(userRepository, user)));

        await renderUsers(data, auditByUser, options, columns.columns, loadDefaultOutputFormat());
    });

const showUserCommand = createCommand()
    .name("cat")
    .aliases(["show", "detail"])
    .description("Shows a user's details")
    .argument("<idOrName>", "Id or name of the user")
    .option("--format <format>", "Output format: table, json, markdown or md")
    .option("--json", "Shorthand for --format json")
    .option("--md", "Shorthand for --format md")
    .option("--output <file>", "Writes the output to a file instead of the standard output")
    .action(async (idOrName: string, options: Omit<ListOptions, "filter">) => {
        const db = DbContext.get();
        const userRepository = new UserRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const user = await resolveSingleUser(userRepository, idOrName);

        if (!user) {
            return;
        }

        await showUserDetail(user, options);
    });

const removeUserCommand = createCommand()
    .name("rm")
    .aliases(["delete", "erase"])
    .description("Removes a user")
    .argument("<idOrName>", "Id or name of the user")
    .action(async (idOrName: string) => {
        const db = DbContext.get();
        const userRepository = new UserRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const user = await resolveSingleUser(userRepository, idOrName);

        if (!user) {
            return;
        }

        if (new ConfigService().load().currentUserId === user.id) {
            console.error(chalk.red(
                `Error: "${user.name}" is the active user and cannot be removed. Run "tea user use <other user>" first.`,
            ));
            process.exitCode = 1;
            return;
        }

        await userRepository.delete(user.id);

        console.log(chalk.cyan(`✔ - User "${user.name}" removed`));
    });

/**
 * Tells whether the project configuration file already defines `currentUserId`.
 * The project file takes precedence over the user file when the configuration is
 * loaded, so a new active user must be written there to take effect.
 * @param configService - Service giving the project configuration path.
 * @returns `true` if the project file exists and sets `currentUserId`.
 */
function projectConfigDefinesCurrentUser(configService: ConfigService): boolean {
    const projectConfigPath = configService.getProjectConfigPath();

    if (!existsSync(projectConfigPath)) {
        return false;
    }

    try {
        const content = JSON.parse(readFileSync(projectConfigPath, "utf-8")) as {currentUserId?: unknown};
        return content.currentUserId !== undefined;
    } catch {
        return false;
    }
}

const useUserCommand = createCommand()
    .name("use")
    .description("Sets the active user (the one recorded as author of the changes)")
    .argument("<idOrName>", "Id or name of the user")
    .action(async (idOrName: string) => {
        const db = DbContext.get();
        const userRepository = new UserRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const user = await resolveSingleUser(userRepository, idOrName);

        if (!user) {
            return;
        }

        const configService = new ConfigService();

        if (projectConfigDefinesCurrentUser(configService)) {
            await configService.saveProject({currentUserId: user.id});
        } else {
            await configService.save({currentUserId: user.id});
        }

        console.log(chalk.cyan(`✔ - Active user set to "${user.name}" (id ${user.id})`));
    });

const USER_INPUT_COLUMNS = Object.keys(updateUserInputSchema.shape);

/**
 * Projects a user entity into the row shape of `updateUserInputSchema`, for
 * `export`/`apply` round-trips (ADR-0006 point 4): distinct from
 * {@link toDisplayRow}, which is tailored for display, not re-ingestion.
 * `idOrName` is exported as the user's id (stable, unlike a name that could
 * collide), matching what {@link findUsersByIdOrName} resolves unambiguously.
 * @param user - The user to project.
 * @returns The displayable row, keyed by the input schema's fields.
 */
function toInputRow(user: User): Record<string, unknown> {
    return {
        idOrName: String(user.id),
        name: user.name,
    };
}

const exportUserCommand = createCommand()
    .name("export")
    .description("Exports a user to JSON or Markdown, to the standard output or a file")
    .argument("<idOrName>", "Id or name of the user")
    .option("--format <format>", "Output format: json or md (default: md)")
    .option("--json", "Shorthand for --format json")
    .option("--md", "Shorthand for --format md")
    .option("--output <file>", "Writes the output to a file instead of the standard output")
    .action(async (idOrName: string, options: Omit<ListOptions, "filter">) => {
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
        const userRepository = new UserRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const user = await resolveSingleUser(userRepository, idOrName);

        if (!user) {
            return;
        }

        const row = toInputRow(user);
        const audit = await resolveAuditNames(userRepository, user);

        const content = format === "json"
            ? JSON.stringify({...row, ...toAuditJson(user, audit)}, null, 2)
            : formatRows([row], USER_INPUT_COLUMNS, {format: "md"});

        if (options.output) {
            await writeOutput(content, options.output);
            console.log(chalk.cyan(`✔ - Output written to ${options.output}`));
            return;
        }

        console.log(format === "json" ? content : renderForDisplay(content, "md"));
    });

const applyUserCommand = createCommand()
    .name("apply")
    .description("Applies a JSON or Markdown file to an existing user (never creates one)")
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
                parsed = markdownTableToObject(raw, updateUserInputSchema);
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

        const result = updateUserInputSchema.safeParse(parsed);

        if (!result.success) {
            console.error(chalk.red(`Error: invalid file "${filePath}": ${result.error.issues.map(issue => `${issue.path.join(".") || "(root)"}: ${issue.message}`).join("; ")}`));
            process.exitCode = 1;
            return;
        }

        if (result.data.idOrName === undefined) {
            console.error(chalk.red(`Error: file "${filePath}" must include an "idOrName" field to target a user`));
            process.exitCode = 1;
            return;
        }

        const db = DbContext.get();
        const userRepository = new UserRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const user = await resolveSingleUser(userRepository, result.data.idOrName);

        if (!user) {
            return;
        }

        const name = result.data.name ?? user.name;

        const updated = await userRepository.update(user.id, {name});

        await printMutationResult("update", countChangedFields(user, {name}), () => showUserDetail(updated, {}));
    });

export const userCommand = createCommand()
    .name("user")
    .description("Manages users")
    .addCommand(createUserCommand)
    .addCommand(listUserCommand)
    .addCommand(showUserCommand)
    .addCommand(removeUserCommand)
    .addCommand(useUserCommand)
    .addCommand(exportUserCommand)
    .addCommand(applyUserCommand);
