import {homedir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import type {Config} from "./type";
import {DbClientType} from "../../../core/ports/database/db-client-type.enum";
import {LogLevel} from "../logger/log-level.enum";

/**
 * Result of initializing the default configuration and its file location.
 */
export type ConfigInit = {
    readonly config: Config;
    readonly configPath: string;
};

/**
 * Initializes the default configuration along with the path to the user config file.
 * All paths are computed from the current environment (XDG variables, home directory, module URL).
 * @returns A fresh default configuration and the absolute path to the config file.
 */
export const initializeConfig = (): ConfigInit => {
    const xdgConfigHome = process.env.XDG_CONFIG_HOME || join(homedir(), ".config"),
        xdgDataHome = process.env.XDG_DATA_HOME || join(homedir(), ".local", "share"),
        configDir = join(xdgConfigHome, "todo-cli"),
        dataDir = join(xdgDataHome, "todo-cli"),
        migrationsDir = fileURLToPath(new URL("../../databases/sqlite/migrations", import.meta.url));

    return {
        configPath: join(configDir, "config.json"),
        config: {
            database: {
                client: DbClientType.Sqlite,
                connection: {
                    filename: join(dataDir, "todo.db"),
                },
                migrations: {
                    directory: migrationsDir,
                },
            },
            dev: false,
            logger: {
                level: LogLevel.INFO,
            },
        },
    };
};
