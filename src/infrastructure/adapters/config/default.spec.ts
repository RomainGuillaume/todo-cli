import {homedir} from "node:os";
import {existsSync} from "node:fs";
import {initializeConfig} from "./default";
import {describe, it, expect, vi, beforeEach, afterEach} from "vitest";

vi.mock("node:os", () => ({
    homedir: vi.fn(),
}));

const HOME = "/home/test";

beforeEach(() => {
    vi.mocked(homedir).mockReturnValue(HOME);
    vi.stubEnv("XDG_CONFIG_HOME", "");
    vi.stubEnv("XDG_DATA_HOME", "");
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("initializeConfig", () => {
    describe("config path", () => {
        it("uses ~/.config/todo-cli when XDG_CONFIG_HOME is not set", () => {
            const {configPath} = initializeConfig();

            expect(configPath).toBe(`${HOME}/.config/todo-cli/config.json`);
        });

        it("uses XDG_CONFIG_HOME when set", () => {
            vi.stubEnv("XDG_CONFIG_HOME", "/custom/config");

            const {configPath} = initializeConfig();

            expect(configPath).toBe("/custom/config/todo-cli/config.json");
        });
    });

    describe("database filename", () => {
        it("uses ~/.local/share/todo-cli/todo.db when XDG_DATA_HOME is not set", () => {
            const {config} = initializeConfig();

            expect(config.database.connection.filename).toBe(
                `${HOME}/.local/share/todo-cli/todo.db`,
            );
        });

        it("uses XDG_DATA_HOME when set", () => {
            vi.stubEnv("XDG_DATA_HOME", "/custom/data");

            const {config} = initializeConfig();

            expect(config.database.connection.filename).toBe("/custom/data/todo-cli/todo.db");
        });
    });

    describe("migrations directory", () => {
        it("resolves to the sqlite migrations directory next to the module", () => {
            const {config} = initializeConfig();

            expect(existsSync(config.database.migrations.directory)).toBe(true);
            expect(config.database.migrations.directory).toMatch(
                /infrastructure[\\/]databases[\\/]sqlite[\\/]migrations$/,
            );
        });

        it("is an absolute path", () => {
            const {config} = initializeConfig();

            expect(config.database.migrations.directory).toMatch(/^(\/|[A-Za-z]:\\)/);
        });
    });

    describe("default values", () => {
        it("uses sqlite as the default client", () => {
            const {config} = initializeConfig();

            expect(config.database.client).toBe("sqlite");
        });

        it("disables DEV mode by default", () => {
            const {config} = initializeConfig();

            expect(config.dev).toBe(false);
        });

        it("uses info as the default logger level", () => {
            const {config} = initializeConfig();

            expect(config.logger.level).toBe("info");
        });
    });

    describe("isolation", () => {
        it("returns a fresh config object on each call", () => {
            const first = initializeConfig();
            const second = initializeConfig();

            expect(first).not.toBe(second);
            expect(first.config).not.toBe(second.config);
            expect(first.config.database).not.toBe(second.config.database);
            expect(first.config.database.connection).not.toBe(second.config.database.connection);
        });

        it("does not leak mutations from one call to the next", () => {
            const first = initializeConfig();
            first.config.database.connection.filename = "/mutated/db.sqlite";
            first.config.dev = true;

            const second = initializeConfig();

            expect(second.config.database.connection.filename).toBe(
                `${HOME}/.local/share/todo-cli/todo.db`,
            );
            expect(second.config.dev).toBe(false);
        });
    });
});
