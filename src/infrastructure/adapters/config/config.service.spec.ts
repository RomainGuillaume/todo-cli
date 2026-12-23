import {describe, it, expect, vi, beforeEach, afterEach} from "vitest";
import * as fs from "node:fs";
import * as fsp from "node:fs/promises";
import * as path from "node:path";

vi.mock("./default", () => ({
    initializeConfig: () => ({
        configPath: "/home/test/.config/todo-cli/config.json",
        config: {
            database: {
                client: "sqlite",
                connection: {
                    filename: ":memory:",
                    host: "",
                    port: 0,
                    user: "",
                    password: "",
                    database: "",
                },
                migrations: {directory: "./migrations"},
            },
            dev: false,
            logger: {level: "info"},
        },
    }),
}));

vi.mock("node:fs", () => ({
    existsSync: vi.fn(),
    readFileSync: vi.fn(),
}));

vi.mock("node:fs/promises", () => ({
    readFile: vi.fn(),
    writeFile: vi.fn(),
    mkdir: vi.fn(),
}));

vi.mock("./schema", () => ({
    configSchema: {safeParse: vi.fn()},
}));

import {ConfigService} from "./config.service";
import {configSchema} from "./schema";
import type {ILoggerPort} from "../../../core/ports/logger/logger-port.interface";
import {ConfigurationFailureException} from "../../../core/errors/system/configuration/configuration-failure.exception";

const CONFIG_DIR = "/home/test/.config/todo-cli";
const CONFIG_PATH = `${CONFIG_DIR}/config.json`;

const TODO_ENV_KEYS = [
    "TODO_CLI_DATABASE_CLIENT",
    "TODO_CLI_DATABASE_CONNECTION_FILENAME",
    "TODO_CLI_DATABASE_CONNECTION_HOST",
    "TODO_CLI_DATABASE_CONNECTION_PORT",
    "TODO_CLI_DATABASE_CONNECTION_USER",
    "TODO_CLI_DATABASE_CONNECTION_PASSWORD",
    "TODO_CLI_DATABASE_CONNECTION_DATABASE",
    "TODO_CLI_DATABASE_MIGRATIONS_DIRECTORY",
    "TODO_CLI_DEV",
    "TODO_CLI_LOGGER_LEVEL",
];

const createLogger = () => ({
    loggerName: "test",
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    critical: vi.fn(),
    withContext: vi.fn(),
});

const makeService = () => {
    const logger = createLogger();
    const service = new ConfigService(logger as unknown as ILoggerPort);
    return {service, logger};
};

beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(configSchema.safeParse).mockImplementation((input: unknown) => ({
        success: true,
        data: input,
    }) as any);
    vi.mocked(fs.existsSync).mockReturnValue(false);
    vi.mocked(fsp.readFile).mockRejectedValue(
        Object.assign(new Error("ENOENT"), {code: "ENOENT"}),
    );
    vi.mocked(fsp.writeFile).mockResolvedValue(undefined);
    vi.mocked(fsp.mkdir).mockResolvedValue(undefined);
    for (const key of TODO_ENV_KEYS) {
        vi.stubEnv(key, "");
    }
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("ConfigService", () => {
    describe("constructor", () => {
        it("uses the provided logger", () => {
            const logger = createLogger();
            const service = new ConfigService(logger as unknown as ILoggerPort);

            expect((service as unknown as { logger: unknown }).logger).toBe(logger);
        });

        it("creates a default logger when none is provided", () => {
            const service = new ConfigService();

            expect((service as unknown as { logger: unknown }).logger).toBeDefined();
        });
    });

    describe("getConfigPath", () => {
        it("returns the config file path", () => {
            const {service} = makeService();

            expect(service.getConfigPath()).toBe(CONFIG_PATH);
        });
    });

    describe("load", () => {
        it("uses defaults when no config file and no env are present", () => {
            const {service, logger} = makeService();

            const config = service.load();

            expect(config.database.client).toBe("sqlite");
            expect(config.database.connection.filename).toBe(":memory:");
            expect(config.dev).toBe(false);
            expect(logger.debug).toHaveBeenCalledWith("Loading configuration");
            expect(logger.debug).toHaveBeenCalledWith(
                "No configuration file found, using defaults",
                {configPath: CONFIG_PATH},
            );
        });

        it("merges a config file with the defaults", () => {
            vi.mocked(fs.existsSync).mockReturnValue(true);
            vi.mocked(fs.readFileSync).mockReturnValue(
                JSON.stringify({
                    database: {client: "postgres", connection: {host: "db.local"}},
                    dev: true,
                }),
            );
            const {service} = makeService();

            const config = service.load();

            expect(config.database.client).toBe("postgres");
            expect(config.database.connection.host).toBe("db.local");
            expect(config.database.connection.filename).toBe(":memory:");
            expect(config.dev).toBe(true);
        });

        it("throws ConfigurationFailureException when the config file is invalid JSON", () => {
            vi.mocked(fs.existsSync).mockReturnValue(true);
            vi.mocked(fs.readFileSync).mockReturnValue("{not json");
            const {service, logger} = makeService();

            expect(() => service.load()).toThrow(ConfigurationFailureException);
            expect(logger.error).toHaveBeenCalled();
        });

        it("throws ConfigurationFailureException when the merged config fails validation", () => {
            vi.mocked(fs.existsSync).mockReturnValue(true);
            vi.mocked(fs.readFileSync).mockReturnValue("{}");
            vi.mocked(configSchema.safeParse).mockReturnValue({
                success: false,
                error: {message: "invalid"},
            } as any);
            const {service, logger} = makeService();

            expect(() => service.load()).toThrow(ConfigurationFailureException);
            expect(logger.error).toHaveBeenCalledWith(
                "Configuration validation failed",
                undefined,
                expect.objectContaining({error: "invalid"}),
            );
        });

        it("applies environment overrides on top of the file config", () => {
            vi.mocked(fs.existsSync).mockReturnValue(true);
            vi.mocked(fs.readFileSync).mockReturnValue(
                JSON.stringify({database: {client: "sqlite"}}),
            );
            vi.stubEnv("TODO_CLI_DATABASE_CLIENT", "postgres");
            const {service, logger} = makeService();

            const config = service.load();

            expect(config.database.client).toBe("postgres");
            expect(logger.debug).toHaveBeenCalledWith(
                "Applied environment override",
                expect.objectContaining({envKey: "TODO_CLI_DATABASE_CLIENT"}),
            );
        });

        it("logs ignored env overrides when the value is invalid", () => {
            vi.stubEnv("TODO_CLI_DATABASE_CONNECTION_PORT", "abc");
            const {service, logger} = makeService();

            service.load();

            expect(logger.debug).toHaveBeenCalledWith(
                "Ignored invalid environment override",
                expect.objectContaining({envKey: "TODO_CLI_DATABASE_CONNECTION_PORT"}),
            );
        });

        describe("DEV mode", () => {
            it("forces the DEV database filename when no explicit filename is set", () => {
                vi.stubEnv("TODO_CLI_DEV", "1");
                const {service, logger} = makeService();

                const config = service.load();

                expect(config.database.connection.filename).toBe(
                    path.resolve("./dist/db/todo.db"),
                );
                expect(logger.debug).toHaveBeenCalledWith(
                    "DEV mode forced database filename",
                    {filename: path.resolve("./dist/db/todo.db")},
                );
            });

            it("does not force the filename when the config file sets one", () => {
                vi.mocked(fs.existsSync).mockReturnValue(true);
                vi.mocked(fs.readFileSync).mockReturnValue(
                    JSON.stringify({
                        database: {connection: {filename: "/custom/db.sqlite"}},
                    }),
                );
                vi.stubEnv("TODO_CLI_DEV", "1");
                const {service} = makeService();

                const config = service.load();

                expect(config.database.connection.filename).toBe("/custom/db.sqlite");
            });

            it("does not force the filename when the environment sets one", () => {
                vi.stubEnv("TODO_CLI_DEV", "1");
                vi.stubEnv("TODO_CLI_DATABASE_CONNECTION_FILENAME", "/env/db.sqlite");
                const {service} = makeService();

                const config = service.load();

                expect(config.database.connection.filename).toBe("/env/db.sqlite");
            });
        });
    });

    describe("save", () => {
        it("creates the config directory and writes the merged config", async () => {
            const {service, logger} = makeService();

            await service.save({database: {client: "postgres"}} as any);

            expect(fsp.mkdir).toHaveBeenCalledWith(CONFIG_DIR, {recursive: true});
            expect(fsp.writeFile).toHaveBeenCalledWith(
                CONFIG_PATH,
                expect.stringContaining('"client": "postgres"'),
                "utf-8",
            );
            expect(logger.info).toHaveBeenCalledWith("Configuration saved", {
                configPath: CONFIG_PATH,
            });
        });

        it("does not call mkdir when the config directory already exists", async () => {
            vi.mocked(fs.existsSync).mockReturnValue(true);
            const {service} = makeService();

            await service.save({database: {client: "postgres"}} as any);

            expect(fsp.mkdir).not.toHaveBeenCalled();
        });

        it("merges the saved partial with the existing file", async () => {
            vi.mocked(fs.existsSync).mockReturnValue(true);
            vi.mocked(fsp.readFile).mockResolvedValue(
                JSON.stringify({
                    database: {connection: {host: "old.local"}},
                }),
            );
            const {service} = makeService();

            await service.save({database: {client: "postgres"}} as any);

            const written = vi.mocked(fsp.writeFile).mock.calls[0][1] as string;
            const parsed = JSON.parse(written);
            expect(parsed.database.client).toBe("postgres");
            expect(parsed.database.connection.host).toBe("old.local");
        });

        it("returns the validated merged config", async () => {
            const {service} = makeService();

            const result = await service.save({database: {client: "postgres"}} as any);

            expect(result.database.client).toBe("postgres");
            expect(result.database.connection.filename).toBe(":memory:");
        });

        it("throws ConfigurationFailureException on invalid partial and does not write", async () => {
            vi.mocked(fs.existsSync).mockReturnValue(true);
            vi.mocked(configSchema.safeParse).mockReturnValue({
                success: false,
                error: {message: "invalid"},
            } as any);
            const {service, logger} = makeService();

            await expect(
                service.save({database: {client: 123}} as any),
            ).rejects.toThrow(ConfigurationFailureException);

            expect(logger.error).toHaveBeenCalledWith(
                "Configuration validation failed",
                undefined,
                expect.objectContaining({error: "invalid"}),
            );
            expect(fsp.writeFile).not.toHaveBeenCalled();
        });

        it("warns and starts fresh when the existing file cannot be read", async () => {
            vi.mocked(fs.existsSync).mockReturnValue(true);
            vi.mocked(fsp.readFile).mockRejectedValue(new Error("EACCES"));
            const {service, logger} = makeService();

            await service.save({database: {client: "postgres"}} as any);

            expect(logger.warn).toHaveBeenCalledWith(
                "Unable to read existing configuration, starting fresh",
                expect.objectContaining({configPath: CONFIG_PATH}),
            );
        });
    });
});