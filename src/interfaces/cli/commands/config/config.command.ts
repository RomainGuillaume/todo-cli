import { createCommand } from "../../utils/command-factory.js";
import { existsSync } from "node:fs";
import { initializeConfig } from "../../../../infrastructure/adapters/config/default.js";
import { ConfigService } from "../../../../infrastructure/adapters/config/config.service.js";
import type { Config } from "../../../../infrastructure/adapters/config/type.js";
import { withoutDatabase } from "../../utils/database-aware.js";
import { planConfigUse, type ConfigUseOptions } from "../../utils/config-use.js";
import { Logger } from "../../../../infrastructure/adapters/logger/logger.js";
import { DbContext } from "../../../../infrastructure/databases/db-context.js";
import { OrganizationRepository } from "../../../../infrastructure/databases/sqlite/repositories/organization.repository.js";
import { ProjectRepository } from "../../../../infrastructure/databases/sqlite/repositories/project.repository.js";
import chalk from "chalk";
import {CliActingUserAdapter} from "../../../../infrastructure/adapters/acting-user/cli-acting-user.adapter.js";

const configService = new ConfigService();
const mask = (value: string | undefined): string | undefined =>
	value ? "********" : value;

/**
 * `tea config` command: reads and initializes configuration stored
 * on the machine (~/.config/tea/config.json).
 *
 * `show` and `init` do not require a database; `use` does (it validates the
 * organization/project slugs against the existing ones).
 */
export const configCommand = createCommand()
	.name("config")
	.description("Manages the CLI configuration")
	.addCommand(
		withoutDatabase(createCommand()
			.name("show")
			.description("Displays the resolved configuration")
			.action(() => {
				const resolved = configService.load();
				const safe: Config = {
					...resolved,
					database: {
						...resolved.database,
						connection: {
							...resolved.database.connection,
							password: mask(resolved.database.connection.password),
						},
					},
				};
				console.log(JSON.stringify(safe, null, 2));
			})),
	)
	.addCommand(
		withoutDatabase(createCommand()
			.name("init")
			.description("Creates the default configuration file")
			.action(async () => {
				const {config, configPath} = initializeConfig();
				if (existsSync(configPath)) {
					console.log(`Configuration file already exists: ${configPath}`);
					return;
				}
				await configService.save({dev: config.dev, logger: config.logger});
				console.log(`Configuration file created: ${configPath}`);
			})),
	)
	.addCommand(
		createCommand()
			.name("use")
			.description("Persists CLI preferences (current project/organization, default output format)")
			.option("--project <slug>", 'Selects the current project ("none" clears it)')
			.option("--organization <slug>", 'Selects the current organization ("none" clears it)')
			.option("--format <format>", 'Sets the default output format for listings: table, json or md ("none" clears it)')
			.action(async (options: ConfigUseOptions) => {
				const db = DbContext.get();
				const logger = new Logger("repository");
				const [{ data: organizations }, { data: projects }] = await Promise.all([
					new OrganizationRepository(logger, db, new CliActingUserAdapter()).find(),
					new ProjectRepository(logger, db, new CliActingUserAdapter()).find(),
				]);

				const current = configService.load();
				const plan = planConfigUse(options, current, organizations, projects);

				if (!plan.ok) {
					console.error(chalk.red(`Error: ${plan.error}`));
					process.exitCode = 1;
					return;
				}

				await configService.save(plan.patch);
				console.log(chalk.cyan("✔ - Preferences saved"));
			}),
	);
