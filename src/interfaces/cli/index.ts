import {Command} from "commander";
import pkg from "../../../package.json" with {type: "json"};
import {versionCommand} from "./commands/version/version.command";
import {ticketTypeCommand} from "./commands/ticket-type/ticket-type.command";
import {configCommand} from "./commands/config/config.command";
import {installDbReadyHook} from "./hooks/db-ready.hook.js";
import {withoutDatabase} from "./utils/database-aware.js";
import {DbContext} from "../../infrastructure/databases/db-context.js";

/**
 * Builds, configures, and parses the CLI program.
 * @returns The parsed Commander program.
 */
export const initializeCli = async (): Promise<Command> => {
    const program = new Command()
        .name(pkg.name)
        .version(pkg.version)
        .description(pkg.description)
        .addCommand(ticketTypeCommand)
        .addCommand(withoutDatabase(versionCommand))
        .addCommand(withoutDatabase(configCommand));

    installDbReadyHook(program);
    try {
        await program.parseAsync(process.argv);
    } finally {
        await DbContext.clear();
    }

    return program;
};
