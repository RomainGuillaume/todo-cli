import {Command} from "commander";
import {input, select} from "@inquirer/prompts";
import chalk from "chalk";
import {Logger} from "../../../../infrastructure/adapters/logger/logger.js";
import {DbContext} from "../../../../infrastructure/databases/db-context.js";
import {OrganizationRepository} from "../../../../infrastructure/databases/sqlite/repositories/organization.repository.js";
import {UserRepository} from "../../../../infrastructure/databases/sqlite/repositories/user.repository.js";
import {CreateUserUseCase} from "../../../../application/use-cases/user/create-user.use-case.js";
import type {User} from "../../../../core/entities/user/user.entity.js";
import {formatRows, writeOutput, renderForDisplay, resolveOutputFormat, type OutputFormat} from "../../utils/output-formatter.js";
import {parseFilterOption} from "../../utils/filter-parser.js";
import {applyFilters} from "../../utils/apply-filters.js";

const USER_COLUMNS = ["id", "organizationId", "name", "createdAt"];

type ListOptions = {
    format?: OutputFormat;
    json?: boolean;
    md?: boolean;
    output?: string;
    filter?: string;
};

/**
 * Projects a user entity into a flat, displayable row.
 * @param user - The user to project.
 * @returns The displayable row.
 */
function toDisplayRow(user: User): Record<string, unknown> {
    return {
        id: user.id,
        organizationId: user.organizationId,
        name: user.name,
        createdAt: user.createdAt.toISOString().slice(0, 10),
    };
}

/**
 * Filters, formats and renders a list of users, either to the standard
 * output or to a file.
 * @param users - The users to render.
 * @param options - Rendering options (format, output file, filter).
 */
async function renderUsers(users: User[], options: ListOptions): Promise<void> {
    const resolved = resolveOutputFormat(options);

    if (!resolved.ok) {
        console.error(chalk.red(`Error: ${resolved.error}`));
        process.exitCode = 1;
        return;
    }

    let rows = users.map(toDisplayRow);

    if (options.filter) {
        const parsed = parseFilterOption(options.filter);

        if (!parsed.ok) {
            console.error(chalk.red(`Error: ${parsed.error}`));
            process.exitCode = 1;
            return;
        }

        rows = applyFilters(rows, parsed.filters);
    }

    const content = formatRows(rows, USER_COLUMNS, {format: resolved.format});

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

const createUserCommand = new Command()
    .name("add")
    .description("Creates a user")
    .action(async () => {
        const db = DbContext.get();
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db);
        const userRepository = new UserRepository(new Logger("repository"), db);
        const createUser = new CreateUserUseCase(userRepository);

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
                    name: `${candidate.name} (${candidate.slug})`,
                    value: candidate,
                })),
            });

        const name = (await input({
            message: "What's the user name?",
            validate: value => value.trim().length > 0 || "A name is required",
        })).trim();

        const user = await createUser.execute({organizationId: organization.id, name});

        console.log(chalk.cyan(`✔ - User "${user.name}" saved`));
    });

const listUserCommand = new Command()
    .name("ls")
    .aliases(["all", "list"])
    .description("Lists users")
    .option("--format <format>", "Output format: table, json, markdown or md")
    .option("--json", "Shorthand for --format json")
    .option("--md", "Shorthand for --format md")
    .option("--output <file>", "Writes the output to a file instead of the standard output")
    .option("--filter <expression>", "Filters rows, e.g. \"name=Maxwell\"")
    .action(async (options: ListOptions) => {
        const db = DbContext.get();
        const userRepository = new UserRepository(new Logger("repository"), db);

        const {data} = await userRepository.find();

        await renderUsers(data, options);
    });

const showUserCommand = new Command()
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
        const userRepository = new UserRepository(new Logger("repository"), db);

        const user = await resolveSingleUser(userRepository, idOrName);

        if (!user) {
            return;
        }

        await renderUsers([user], options);
    });

const removeUserCommand = new Command()
    .name("rm")
    .aliases(["delete", "erase"])
    .description("Removes a user")
    .argument("<idOrName>", "Id or name of the user")
    .action(async (idOrName: string) => {
        const db = DbContext.get();
        const userRepository = new UserRepository(new Logger("repository"), db);

        const user = await resolveSingleUser(userRepository, idOrName);

        if (!user) {
            return;
        }

        await userRepository.delete(user.id);

        console.log(chalk.cyan(`✔ - User "${user.name}" removed`));
    });

export const userCommand = new Command()
    .name("user")
    .description("Manages users")
    .addCommand(createUserCommand)
    .addCommand(listUserCommand)
    .addCommand(showUserCommand)
    .addCommand(removeUserCommand);
