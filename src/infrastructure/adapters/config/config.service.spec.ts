import {describe, it, expect, vi, beforeEach, afterEach} from "vitest";
import * as fs from "node:fs";
import * as fsp from "node:fs/promises";
import * as path from "node:path";

vi.mock("./default", () => ({
    initializeConfig: () => ({
        configPath: "/home/test/.config/tea/config.json",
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

const CONFIG_DIR = "/home/test/.config/tea";
const CONFIG_PATH = `${CONFIG_DIR}/config.json`;

const TODO_ENV_KEYS = [
    "TEA_DATABASE_CLIENT",
    "TEA_DATABASE_CONNECTION_FILENAME",
    "TEA_DATABASE_CONNECTION_HOST",
    "TEA_DATABASE_CONNECTION_PORT",
    "TEA_DATABASE_CONNECTION_USER",
    "TEA_DATABASE_CONNECTION_PASSWORD",
    "TEA_DATABASE_CONNECTION_DATABASE",
    "TEA_DATABASE_MIGRATIONS_DIRECTORY",
    "TEA_DEV",
    "TEA_LOGGER_LEVEL",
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

        it("merges the CLI preferences from the config file", () => {
            vi.mocked(fs.existsSync).mockReturnValue(true);
            vi.mocked(fs.readFileSync).mockReturnValue(
                JSON.stringify({
                    currentProjectSlug: "core",
                    currentOrganizationSlug: "acme",
                    defaultOutputFormat: "json",
                }),
            );
            const {service} = makeService();

            const config = service.load();

            expect(config.currentProjectSlug).toBe("core");
            expect(config.currentOrganizationSlug).toBe("acme");
            expect(config.defaultOutputFormat).toBe("json");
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
            vi.stubEnv("TEA_DATABASE_CLIENT", "postgres");
            const {service, logger} = makeService();

            const config = service.load();

            expect(config.database.client).toBe("postgres");
            expect(logger.debug).toHaveBeenCalledWith(
                "Applied environment override",
                expect.objectContaining({envKey: "TEA_DATABASE_CLIENT"}),
            );
        });

        it("logs ignored env overrides when the value is invalid", () => {
            vi.stubEnv("TEA_DATABASE_CONNECTION_PORT", "abc");
            const {service, logger} = makeService();

            service.load();

            expect(logger.debug).toHaveBeenCalledWith(
                "Ignored invalid environment override",
                expect.objectContaining({envKey: "TEA_DATABASE_CONNECTION_PORT"}),
            );
        });

        describe("project configuration layer", () => {
            const PROJECT_PATH = path.join(process.cwd(), "teapot.json");

            it("merges ./teapot.json over the global config file", () => {
                vi.mocked(fs.existsSync).mockImplementation(
                    (p) => p === CONFIG_PATH || p === PROJECT_PATH,
                );
                vi.mocked(fs.readFileSync).mockImplementation((p) => {
                    if (p === CONFIG_PATH) {
                        return JSON.stringify({
                            database: {client: "sqlite", connection: {host: "global.local"}},
                        });
                    }
                    if (p === PROJECT_PATH) {
                        return JSON.stringify({database: {connection: {host: "project.local"}}});
                    }
                    throw new Error(`Unexpected path: ${p}`);
                });
                const {service} = makeService();

                const config = service.load();

                expect(config.database.connection.host).toBe("project.local");
            });

            it("uses TEA_FILE instead of ./teapot.json when set", () => {
                const customPath = "/custom/project-config.json";
                vi.stubEnv("TEA_FILE", customPath);
                vi.mocked(fs.existsSync).mockImplementation((p) => p === customPath);
                vi.mocked(fs.readFileSync).mockImplementation((p) => {
                    if (p === customPath) {
                        return JSON.stringify({database: {connection: {host: "custom.local"}}});
                    }
                    throw new Error(`Unexpected path: ${p}`);
                });
                const {service} = makeService();

                const config = service.load();

                expect(config.database.connection.host).toBe("custom.local");
            });

            it("does not error when TEA_FILE points to a missing file", () => {
                vi.stubEnv("TEA_FILE", "/missing/project-config.json");
                vi.mocked(fs.existsSync).mockReturnValue(false);
                const {service} = makeService();

                expect(() => service.load()).not.toThrow();
            });

            it("keeps environment overrides prioritized over the project file", () => {
                vi.mocked(fs.existsSync).mockImplementation((p) => p === PROJECT_PATH);
                vi.mocked(fs.readFileSync).mockReturnValue(
                    JSON.stringify({database: {client: "sqlite"}}),
                );
                vi.stubEnv("TEA_DATABASE_CLIENT", "postgres");
                const {service} = makeService();

                const config = service.load();

                expect(config.database.client).toBe("postgres");
            });

            it("warns when neither the global nor the project configuration file exists", () => {
                vi.mocked(fs.existsSync).mockReturnValue(false);
                const {service, logger} = makeService();

                service.load();

                expect(logger.warn).toHaveBeenCalledWith(
                    "No configuration found here",
                    expect.objectContaining({configPath: CONFIG_PATH}),
                );
            });
        });

        describe("DEV mode", () => {
            it("forces the DEV database filename when no explicit filename is set", () => {
                vi.stubEnv("TEA_DEV", "1");
                const {service, logger} = makeService();

                const config = service.load();

                expect(config.database.connection.filename).toBe(
                    path.resolve("./dist/db/tea.db"),
                );
                expect(logger.debug).toHaveBeenCalledWith(
                    "DEV mode forced database filename",
                    {filename: path.resolve("./dist/db/tea.db")},
                );
            });

            it("does not force the filename when the config file sets one", () => {
                vi.mocked(fs.existsSync).mockReturnValue(true);
                vi.mocked(fs.readFileSync).mockReturnValue(
                    JSON.stringify({
                        database: {connection: {filename: "/custom/db.sqlite"}},
                    }),
                );
                vi.stubEnv("TEA_DEV", "1");
                const {service} = makeService();

                const config = service.load();

                expect(config.database.connection.filename).toBe("/custom/db.sqlite");
            });

            it("does not force the filename when the environment sets one", () => {
                vi.stubEnv("TEA_DEV", "1");
                vi.stubEnv("TEA_DATABASE_CONNECTION_FILENAME", "/env/db.sqlite");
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

        it("removes a preference persisted as undefined without touching other keys", async () => {
            vi.mocked(fs.existsSync).mockReturnValue(true);
            vi.mocked(fsp.readFile).mockResolvedValue(
                JSON.stringify({currentProjectSlug: "core", defaultOutputFormat: "md"}),
            );
            const {service} = makeService();

            await service.save({currentProjectSlug: undefined});

            const written = JSON.parse(vi.mocked(fsp.writeFile).mock.calls[0][1] as string);
            expect(written).not.toHaveProperty("currentProjectSlug");
            expect(written.defaultOutputFormat).toBe("md");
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