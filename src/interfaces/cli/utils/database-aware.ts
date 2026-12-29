import type {Command} from "commander";

declare module "commander" {
    interface Command {
        /**
         * Whether the command requires an active database connection.
         * Defaults to true. Set to false via {@link withoutDatabase}.
         */
        requiresDatabase?: boolean;
    }
}

/**
 * Marks a command as not requiring a database connection.
 * Commands marked this way are skipped by the database-ready hook.
 * @param command - The command to mark.
 * @returns The same command instance, for chaining.
 */
export function withoutDatabase(command: Command): Command {
    command.requiresDatabase = false;
    return command;
}