import { createCommand } from "../../utils/command-factory.js";
import { existsSync } from "node:fs";
import { initializeConfig } from "../../../../infrastructure/adapters/config/default.js";
import { ConfigService } from "../../../../infrastructure/adapters/config/config.service.js";
import type { Config } from "../../../../infrastructure/adapters/config/type.js";

const configService = new ConfigService();
const mask = (value: string | undefined): string | undefined =>
	value ? "********" : value;

/**
 * `tea config` command: reads and initializes configuration stored
 * on the machine (~/.config/tea/config.json).
 *
 * No database is required.
 */
export const configCommand = createCommand()
	.name("config")
	.description("Manages the CLI configuration")
	.addCommand(
		createCommand()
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
			}),
	)
	.addCommand(
		createCommand()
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
			}),
	);
