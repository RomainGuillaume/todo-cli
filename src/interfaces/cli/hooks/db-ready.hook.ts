import type {Command} from "commander";
import {confirm} from "@inquirer/prompts";
import chalk from "chalk";
import {ConfigService} from "../../../infrastructure/adapters/config/config.service.js";
import {Logger} from "../../../infrastructure/adapters/logger/logger.js";
import {buildDbClient} from "../../../infrastructure/databases/db-client-factory.js";
import {DbContext} from "../../../infrastructure/databases/db-context.js";
import {HookNameEnum} from "../vars/hooks-name.js";
import {hasExistingConfiguration} from "../utils/config-detection.js";
import {runInitWizard} from "../commands/init/init.command.js";

/**
 *
 * @param program
 */
export function installDbReadyHook(program: Command): void {
    program.hook(HookNameEnum.PRE_ACTION, async (_, action) => {
        for (let command: Command | null = action; command; command = command.parent) {
            if (command.requiresDatabase === false) return;
        }

        const configService = new ConfigService();

        if (!hasExistingConfiguration(configService)) {
            console.warn(chalk.yellow("WARNING: there is no configuration found here!"));

            const shouldInitialize = await confirm({
                message: "Would you want to initialize a new project?",
                default: true,
            });

            if (!shouldInitialize) {
                throw new Error("Aborted: a configuration is required to run this command.");
            }

            await runInitWizard(configService);
        }

        const config = configService.load();
        Logger.initialize(config.logger);
        const db = buildDbClient(new Logger("database"), config.database);
        // The parser's finally block also closes the client if migration fails.
        DbContext.set(db);
        await db.ensureReady();
    });
}
