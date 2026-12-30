import * as fs from "node:fs";
import * as fsp from "node:fs/promises";
import * as path from "node:path";
import type {Config} from "./type";
import {configSchema} from "./schema";
import {ConfigurationFailureException} from "../../../core/errors/system/configuration/configuration-failure.exception";
import {initializeConfig} from "./default";
import type {ILoggerPort} from "../../../core/ports/logger/logger-port.interface";
import {Logger} from "../logger/logger";
import {applyEnvOverrides} from "./env-overrides";
import {DbClientType} from "../../../core/ports/database/db-client-type.enum";

const DEV_DB_FILENAME = "./dist/db/tea.db";

/**
 * Configuration loading, saving and resolution service for the CLI.
 *
 * Priority order (lowest to highest):
 *   1. Default values (initializeConfig)
 *   2. User config file (~/.config/tea/config.json)
 *   3. Project config file (TEA_FILE, or ./teapot.json in the current directory)
 *   4. Environment variables (TEA_*)
 *
 * DEV mode (TEA_DEV=1) forces the SQLite file to ./dist/db/tea.db
 * unless an explicit path has already been provided (config file or env).
 */
export class ConfigService {
    private readonly logger: ILoggerPort;

    /**
     * Creates a ConfigService instance.
     * @param logger - Optional logger override (defaults to a new Logger named after this class).
     */
    public constructor(logger?: ILoggerPort) {
        this.logger = logger ?? new Logger(ConfigService.name);
    }

    /**
     * Loads and resolves the final configuration.
     * @returns The resolved and validated configuration.
     */
    public load(): Config {
        this.logger.debug("Loading configuration");

        const {config: merged, configPath} = initializeConfig();

        let explicitFilename = 'TEA_DATABASE_CONNECTION_FILENAME' in process.env ?
            Boolean(process.env.TEA_DATABASE_CONNECTION_FILENAME) : false;

        const globalConfigFound = fs.existsSync(configPath);
        if (globalConfigFound) {
            explicitFilename = this._mergeFileConfig(merged, configPath) || explicitFilename;
        } else {
            this.logger.debug("No configuration file found, using defaults", {configPath});
        }

        const projectConfigPath = this.getProjectConfigPath();
        const projectConfigFound = fs.existsSync(projectConfigPath);
        if (projectConfigFound) {
            explicitFilename = this._mergeFileConfig(merged, projectConfigPath) || explicitFilename;
        } else {
            this.logger.debug("No project configuration file found", {projectConfigPath});
        }

        if (!globalConfigFound && !projectConfigFound) {
            this.logger.warn("No configuration found here", {configPath, projectConfigPath});
        }

        const {applied, ignored} = applyEnvOverrides(merged);

        for (const override of applied) {
            this.logger.debug("Applied environment override", {
                envKey: override.envKey,
                path: override.path.join("."),
            });
        }

        for (const {override, value} of ignored) {
            this.logger.debug("Ignored invalid environment override", {
                envKey: override.envKey,
                value,
            });
        }

        this._applyDevMode(merged, explicitFilename);

        const result = configSchema.safeParse(merged);

        if (!result.success) {
            this.logger.error("Configuration validation failed", undefined, {
                error: result.error.message,
            });
            throw new ConfigurationFailureException(result.error.message);
        }

        this.logger.debug("Configuration loaded successfully");

        return result.data as Config;
    }

    /**
     * Persists a partial configuration to the user config file and returns the resolved result.
     * Creates the ~/.config/tea/ directory if necessary.
     * @param partial - Configuration fields to persist.
     * @returns The validated configuration merged with defaults, reflecting the persisted state.
     */
    public async save(partial: Partial<Config>): Promise<Config> {
        return this._persist(this.getConfigPath(), partial);
    }

    /**
     * Persists a partial configuration to the project config file (TEA_FILE, or
     * ./teapot.json in the current directory) and returns the resolved result.
     * @param partial - Configuration fields to persist.
     * @returns The validated configuration merged with defaults, reflecting the persisted state.
     */
    public async saveProject(partial: Partial<Config>): Promise<Config> {
        return this._persist(this.getProjectConfigPath(), partial);
    }

    /**
     * Returns the path to the user configuration file.
     * @returns The config file path.
     */
    public getConfigPath(): string {
        return initializeConfig().configPath;
    }

    /**
     * Resolves the path to the project-level configuration file.
     * Uses TEA_FILE if set, otherwise ./teapot.json in the current working directory.
     * No parent-directory lookup is performed.
     * @returns The absolute or relative path to look for the project config file.
     */
    public getProjectConfigPath(): string {
        const envPath = process.env.TEA_FILE;
        return envPath && envPath.length > 0 ? envPath : path.join(process.cwd(), "teapot.json");
    }

    /**
     * Persists a partial configuration to the given config file and returns the resolved result.
     * Creates the parent directory if necessary.
     * @param configPath - Absolute or relative path of the config file to write.
     * @param partial - Configuration fields to persist.
     * @returns The validated configuration merged with defaults, reflecting the persisted state.
     */
    private async _persist(configPath: string, partial: Partial<Config>): Promise<Config> {
        this.logger.debug("Saving configuration", {keys: Object.keys(partial), configPath});

        const configDirPath = path.dirname(configPath);

        if (!fs.existsSync(configDirPath)) {
            await fsp.mkdir(configDirPath, {recursive: true});
            this.logger.debug("Created configuration directory", {configDirPath});
        }

        const existing = await this._readExistingConfig(configPath),
            mergedDatabase: Partial<Config["database"]> | undefined = ConfigService._mergeDatabase(existing.database, partial.database),
            next: Partial<Config> = {...existing, ...partial};

        if (mergedDatabase !== undefined) {
            next.database = mergedDatabase as Config["database"];
        }

        const candidate = ConfigService._mergeWithDefaults(next),
            result = configSchema.safeParse(candidate);

        if (!result.success) {
            this.logger.error("Configuration validation failed", undefined, {
                error: result.error.message,
            });
            throw new ConfigurationFailureException(result.error.message);
        }

        await fsp.writeFile(configPath, JSON.stringify(next, null, 2), "utf-8");

        this.logger.info("Configuration saved", {configPath});

        return result.data as Config;
    }

    /**
     * Reads a configuration file and merges its content into the target config.
     * @param target - The configuration object to mutate.
     * @param configPath - Absolute path to the configuration file.
     * @returns True if the file explicitly defines a database filename, false otherwise.
     */
    private _mergeFileConfig(target: Config, configPath: string): boolean {
        this.logger.debug("Configuration file found", {configPath});

        let fileConfig: Partial<Config>;
        try {
            const raw = fs.readFileSync(configPath, "utf-8");
            fileConfig = JSON.parse(raw) as Partial<Config>;
        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : String(e);
            this.logger.error(
                "Unable to read configuration file",
                e instanceof Error ? e : undefined,
                {configPath, message},
            );
            throw new ConfigurationFailureException(
                `Unable to read configuration file ${configPath}: ${message}`,
            );
        }

        target.database = ConfigService._mergeDatabase(
            target.database,
            fileConfig.database,
        ) as Config["database"];
        if (fileConfig.dev !== undefined) {
            target.dev = fileConfig.dev;
        }
        if (fileConfig.logger !== undefined) {
            target.logger = {...target.logger, ...fileConfig.logger};
        }
        if (fileConfig.currentUserId !== undefined) {
            target.currentUserId = fileConfig.currentUserId;
        }
        if (fileConfig.currentProjectSlug !== undefined) {
            target.currentProjectSlug = fileConfig.currentProjectSlug;
        }
        if (fileConfig.currentOrganizationSlug !== undefined) {
            target.currentOrganizationSlug = fileConfig.currentOrganizationSlug;
        }
        if (fileConfig.defaultOutputFormat !== undefined) {
            target.defaultOutputFormat = fileConfig.defaultOutputFormat;
        }

        this.logger.debug("Configuration file loaded", {configPath});
        return Boolean(fileConfig.database?.connection?.filename);
    }

    /**
     * Forces the DEV-mode database filename when no explicit filename was provided.
     * @param target - The configuration object to mutate.
     * @param explicitFilename - Whether an explicit filename was set via file or env.
     */
    private _applyDevMode(target: Config, explicitFilename: boolean): void {
        if (target.database.client !== DbClientType.Sqlite || !target.dev || explicitFilename) {
            return;
        }
        target.database.connection.filename = path.resolve(DEV_DB_FILENAME);
        this.logger.debug("DEV mode forced database filename", {
            filename: target.database.connection.filename,
        });
    }

    /**
     * Reads and parses an existing configuration file if present.
     * @param configPath - Absolute path to the configuration file.
     * @returns The parsed configuration, or an empty object if missing or unreadable.
     */
    private async _readExistingConfig(configPath: string): Promise<Partial<Config>> {
        try {
            const raw = await fsp.readFile(configPath, "utf-8");
            return JSON.parse(raw) as Partial<Config>;
        } catch (e: unknown) {
            if ((e as NodeJS.ErrnoException | null)?.code === "ENOENT") {
                return {};
            }
            this.logger.warn("Unable to read existing configuration, starting fresh", {
                configPath,
                error: e instanceof Error ? e.message : String(e),
            });
            return {};
        }
    }

    /**
     * Merges a partial configuration with a fresh default configuration.
     * @param partial - The partial configuration to merge.
     * @returns The merged configuration candidate.
     */
    private static _mergeWithDefaults(partial: Partial<Config>): Config {
        const {config: defaults} = initializeConfig();
        const database = ConfigService._mergeDatabase(defaults.database, partial.database);
        return {
            ...defaults,
            ...partial,
            database: database as Config["database"],
            logger: {...defaults.logger, ...partial.logger},
        } as Config;
    }

    /**
     * Deep-merges two database configuration objects.
     * @param base - The base database configuration.
     * @param override - The partial override to apply.
     * @returns The merged database configuration, or undefined when both are absent.
     */
    private static _mergeDatabase(
        base: Partial<Config["database"]> | undefined,
        override: Partial<Config["database"]> | undefined,
    ): Partial<Config["database"]> | undefined {
        if (!base && !override) {
            return undefined;
        }

        return {
            ...base,
            ...override,
            connection: {...base?.connection, ...override?.connection},
            migrations: {...base?.migrations, ...override?.migrations},
        } as Partial<Config["database"]>;
    }
}
