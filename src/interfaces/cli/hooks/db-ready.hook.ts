import type {Command} from "commander";
import {ConfigService} from "../../../infrastructure/adapters/config/config.service.js";
import {Logger} from "../../../infrastructure/adapters/logger/logger.js";
import {buildDbClient} from "../../../infrastructure/databases/db-client-factory.js";
import {DbContext} from "../../../infrastructure/databases/db-context.js";
import {HookNameEnum} from "../vars/hooks-name.js";

export function installDbReadyHook(program: Command): void {
    program.hook(HookNameEnum.PRE_ACTION, async (_, action) => {
        for (let command: Command | null = action; command; command = command.parent) {
            if (command.requiresDatabase === false) return;
        }

        const config = new ConfigService().load();
        Logger.initialize(config.logger);
        const db = buildDbClient(new Logger("database"), config.database);
        // The parser's finally block also closes the client if migration fails.
        DbContext.set(db);
        await db.ensureReady();
    });
}
