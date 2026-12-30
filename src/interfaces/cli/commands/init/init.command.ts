import {createCommand} from "../../utils/command-factory.js";
import {confirm, input, number, password, select} from "@inquirer/prompts";
import chalk from "chalk";
import {basename, join} from "node:path";
import {ConfigService} from "../../../../infrastructure/adapters/config/config.service.js";
import {initializeConfig} from "../../../../infrastructure/adapters/config/default.js";
import type {Config} from "../../../../infrastructure/adapters/config/type.js";
import {Logger} from "../../../../infrastructure/adapters/logger/logger.js";
import {CliActingUserAdapter} from "../../../../infrastructure/adapters/acting-user/cli-acting-user.adapter.js";
import {buildDbClient} from "../../../../infrastructure/databases/db-client-factory.js";
import {OrganizationRepository} from "../../../../infrastructure/databases/sqlite/repositories/organization.repository.js";
import {UserRepository} from "../../../../infrastructure/databases/sqlite/repositories/user.repository.js";
import {ProjectRepository} from "../../../../infrastructure/databases/sqlite/repositories/project.repository.js";
import {TicketTypeRepository} from "../../../../infrastructure/databases/sqlite/repositories/ticket-type.repository.js";
import {DbClientType} from "../../../../core/ports/database/db-client-type.enum.js";
import {OrganizationTemplateEnum} from "../../../../application/use-cases/init/organization-template.enum.js";
import {
    ORGANIZATION_TEMPLATES,
    type OrganizationTemplateDefinition,
} from "../../../../application/use-cases/init/organization-templates.js";
import {ConfigScopeEnum} from "../../../../application/use-cases/init/config-scope.enum.js";
import {TicketTypeTemplateEnum} from "../../../../application/use-cases/init/ticket-type-template.enum.js";
import {TICKET_TYPE_TEMPLATES} from "../../../../application/use-cases/init/ticket-type-templates.js";
import {StatusTemplateEnum} from "../../../../application/use-cases/init/status-template.enum.js";
import {STATUS_TEMPLATES} from "../../../../application/use-cases/init/status-templates.js";
import {ApplyOrganizationTemplateUseCase} from "../../../../application/use-cases/init/apply-organization-template.use-case.js";
import {CreateTicketTypeWithFieldsUseCase} from "../../../../application/use-cases/ticket-type/create-ticket-type-with-fields.use-case.js";
import {CreateStatusUseCase} from "../../../../application/use-cases/status/create-status.use-case.js";
import {StatusRepository} from "../../../../infrastructure/databases/sqlite/repositories/status.repository.js";
import {hasExistingConfiguration} from "../../utils/config-detection.js";
import {withoutDatabase} from "../../utils/database-aware.js";

/**
 * Asks which organization template to use (ADR-0004: solo / solo-multi / solo-remote).
 * @returns The chosen template.
 */
async function promptOrganizationTemplate(): Promise<OrganizationTemplateEnum> {
    return select({
        message: "Which organization template would you want to use?",
        choices: [
            {name: "solo — one organization, one user (\"you\"), one project tied to this repo", value: OrganizationTemplateEnum.SOLO},
            {name: "solo-multi — one organization, one user (\"you\"), several projects", value: OrganizationTemplateEnum.SOLO_MULTI},
            {name: "solo-remote — named organization and user, several projects, remote database", value: OrganizationTemplateEnum.SOLO_REMOTE},
        ],
    });
}

/**
 * Asks which database client and connection settings to use. PostgreSQL stays
 * selectable even though its adapter is not implemented yet (ADR-0004): the
 * resulting failure surfaces later, when the engine actually tries to use it.
 * @param defaultClient - Database client pre-selected based on the chosen template.
 * @param defaultFilename - Suggested SQLite file path.
 * @returns The chosen database settings.
 */
async function promptDatabase(defaultClient: DbClientType, defaultFilename: string): Promise<Partial<Config["database"]>> {
    const client = await select({
        message: "Which database would you want to use?",
        choices: [
            {name: "SQLite", value: DbClientType.Sqlite},
            {name: "PostgreSQL", value: DbClientType.Postgres},
        ],
        default: defaultClient,
    });

    if (client === DbClientType.Sqlite) {
        const filename = (await input({
            message: "Where do you want to put the database file?",
            default: defaultFilename,
        })).trim();

        return {client, connection: {filename}};
    }

    const host = (await input({message: "Database host?", default: "localhost"})).trim();
    const port = await number({message: "Database port?", default: 5432});
    const user = (await input({
        message: "Database user?",
        validate: value => value.trim().length > 0 || "A user is required",
    })).trim();
    const connectionPassword = await password({message: "Database password?"});
    const database = (await input({
        message: "Database name?",
        validate: value => value.trim().length > 0 || "A database name is required",
    })).trim();

    return {client, connection: {host, port, user, password: connectionPassword, database}};
}

/**
 * Asks for project names until an empty answer is given, requiring at least one.
 * @returns The declared project names, in input order.
 */
async function promptProjectNames(): Promise<string[]> {
    const names: string[] = [];

    while (true) {
        const name = (await input({
            message: names.length === 0
                ? "What's the project name?"
                : "What's the next project name? (press Enter to stop)",
            validate: value => names.length > 0 || value.trim().length > 0 || "At least one project is required",
        })).trim();

        if (!name) {
            break;
        }

        names.push(name);
    }

    return names;
}

/**
 * Resolves the organization name, user name and project names for the chosen
 * template, asking only for what the template does not fix (ADR-0004).
 * @param definition - The chosen template's definition.
 * @returns The resolved identities.
 */
async function resolveIdentities(
    definition: OrganizationTemplateDefinition,
): Promise<{organizationName: string; userName: string; projectNames: string[]}> {
    const organizationName = definition.organizationName ?? (await input({
        message: "What's the organization name?",
        validate: value => value.trim().length > 0 || "A name is required",
    })).trim();

    const userName = definition.userName ?? (await input({
        message: "What's your name?",
        validate: value => value.trim().length > 0 || "A name is required",
    })).trim();

    const projectNames = definition.multipleProjects
        ? await promptProjectNames()
        : [basename(process.cwd())];

    return {organizationName, userName, projectNames};
}

/**
 * Asks which ticket type template to apply (ADR-0004: default / light / jira).
 * @returns The chosen template.
 */
async function promptTicketTypeTemplate(): Promise<TicketTypeTemplateEnum> {
    return select({
        message: "Which ticket type template would you want to apply?",
        choices: [
            {name: "default — no type created", value: TicketTypeTemplateEnum.DEFAULT},
            {name: "light — epic, us, ticket, bug", value: TicketTypeTemplateEnum.LIGHT},
            {name: "jira — epic, story, task, bug, subtask", value: TicketTypeTemplateEnum.JIRA},
        ],
        default: TicketTypeTemplateEnum.DEFAULT,
    });
}

/**
 * Asks which status template to apply (ADR-0004, Lot 6: default / light / jira).
 * Independent of the ticket type template (separate question, no coupling).
 * @returns The chosen template.
 */
async function promptStatusTemplate(): Promise<StatusTemplateEnum> {
    return select({
        message: "Which status template would you want to apply?",
        choices: [
            {name: "default — no status created", value: StatusTemplateEnum.DEFAULT},
            {name: "light — backlog, wip, done, cancel", value: StatusTemplateEnum.LIGHT},
            {name: "jira — backlog, todo, in-progress, in-review, done, cancelled", value: StatusTemplateEnum.JIRA},
        ],
        default: StatusTemplateEnum.DEFAULT,
    });
}

/**
 * Runs the `init` assistant: picks an organization template and a database,
 * persists the resulting configuration, then creates the organization, user,
 * project(s) and the chosen ticket type template.
 *
 * Shared between the `init` command and the pre-action hook, so both behave
 * identically when no configuration is found.
 * @param configService - The config service used to detect, persist and reload the configuration.
 */
export async function runInitWizard(configService: ConfigService): Promise<void> {
    console.log(chalk.cyan("Welcome to Tea CLI!"));

    const template = await promptOrganizationTemplate();
    const definition = ORGANIZATION_TEMPLATES[template];

    const defaultFilename = template === OrganizationTemplateEnum.SOLO
        ? join(".tea", "tea.db")
        : initializeConfig().config.database.connection.filename as string;

    const database = await promptDatabase(definition.defaultDbClient, defaultFilename);
    const {organizationName, userName, projectNames} = await resolveIdentities(definition);
    const ticketTypeTemplate = await promptTicketTypeTemplate();
    const statusTemplate = await promptStatusTemplate();

    const persist = (partial: Partial<Config>): Promise<Config> =>
        definition.configScope === ConfigScopeEnum.PROJECT
            ? configService.saveProject(partial)
            : configService.save(partial);

    await persist({database} as Partial<Config>);

    const config = configService.load();
    const db = buildDbClient(new Logger("database"), config.database);

    try {
        await db.ensureReady();

        const repositoryLogger = new Logger("repository");
        const applyTemplate = new ApplyOrganizationTemplateUseCase(
            new OrganizationRepository(repositoryLogger, db, new CliActingUserAdapter()),
            new UserRepository(repositoryLogger, db, new CliActingUserAdapter()),
            new ProjectRepository(repositoryLogger, db, new CliActingUserAdapter()),
        );

        const {organization, user, projects} = await applyTemplate.execute({organizationName, userName, projectNames});

        const createTicketType = new CreateTicketTypeWithFieldsUseCase(new TicketTypeRepository(repositoryLogger, db, new CliActingUserAdapter()));
        for (const ticketType of TICKET_TYPE_TEMPLATES[ticketTypeTemplate]) {
            await createTicketType.execute({...ticketType, organizationId: organization.id});
        }

        const createStatus = new CreateStatusUseCase(new StatusRepository(repositoryLogger, db, new CliActingUserAdapter()));
        for (const status of STATUS_TEMPLATES[statusTemplate]) {
            await createStatus.execute({...status, organizationId: organization.id});
        }

        await persist({currentUserId: user.id, ticketTypeTemplate, statusTemplate});

        console.log(
            chalk.cyan(
                `✔ - Organization "${organizationName}" ready with ${projects.length} project(s). Good coding!`,
            ),
        );
    } finally {
        await db.destroy();
    }
}

export const initCommand = withoutDatabase(
    createCommand()
        .name("init")
        .description("Initializes the CLI configuration and base entities (organization, user, project(s))")
        .action(async () => {
            const configService = new ConfigService();

            if (hasExistingConfiguration(configService)) {
                const proceed = await confirm({
                    message: "A configuration already exists here. Do you want to run the assistant again?",
                    default: false,
                });

                if (!proceed) {
                    console.log(chalk.gray("Aborted: existing configuration left untouched."));
                    return;
                }
            }

            await runInitWizard(configService);
        }),
);
