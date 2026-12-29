import {describe, it, expect, afterEach, vi} from "vitest";
import {applyEnvOverrides, ENV_OVERRIDES} from "./env-overrides";

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("applyEnvOverrides", () => {
    describe("string overrides", () => {
        it("applies a string env variable to its nested path", () => {
            const target: Record<string, any> = {database: {client: "old"}};

            const result = applyEnvOverrides(target, {TEA_DATABASE_CLIENT: "postgres"});

            expect(target.database.client).toBe("postgres");
            expect(result.applied).toHaveLength(1);
            expect(result.applied[0].envKey).toBe("TEA_DATABASE_CLIENT");
            expect(result.ignored).toHaveLength(0);
        });

        it("creates intermediate objects when the path does not exist", () => {
            const target: Record<string, any> = {};

            applyEnvOverrides(target, {TEA_DATABASE_CONNECTION_HOST: "localhost"});

            expect(target).toEqual({database: {connection: {host: "localhost"}}});
        });

        it("does not overwrite existing sibling values", () => {
            const target: Record<string, any> = {
                database: {connection: {host: "old.local", port: 1234}},
            };

            applyEnvOverrides(target, {TEA_DATABASE_CONNECTION_HOST: "new.local"});

            expect(target.database.connection).toEqual({host: "new.local", port: 1234});
        });

        it("ignores an empty string value", () => {
            const target: Record<string, any> = {database: {client: "old"}};

            const result = applyEnvOverrides(target, {TEA_DATABASE_CLIENT: ""});

            expect(target.database.client).toBe("old");
            expect(result.applied).toHaveLength(0);
        });

        it("ignores an undefined value", () => {
            const target: Record<string, any> = {database: {client: "old"}};

            const result = applyEnvOverrides(target, {TEA_DATABASE_CLIENT: undefined});

            expect(target.database.client).toBe("old");
            expect(result.applied).toHaveLength(0);
        });

        it("applies the password override like any other string", () => {
            const target: Record<string, any> = {};

            applyEnvOverrides(target, {TEA_DATABASE_CONNECTION_PASSWORD: "secret"});

            expect(target.database.connection.password).toBe("secret");
        });
    });

    describe("port override", () => {
        it("parses a valid numeric port into a number", () => {
            const target: Record<string, any> = {};

            const result = applyEnvOverrides(target, {TEA_DATABASE_CONNECTION_PORT: "5432"});

            expect(target.database.connection.port).toBe(5432);
            expect(typeof target.database.connection.port).toBe("number");
            expect(result.applied).toHaveLength(1);
        });

        it("reports a non-numeric port as ignored", () => {
            const target: Record<string, any> = {};

            const result = applyEnvOverrides(target, {TEA_DATABASE_CONNECTION_PORT: "abc"});

            expect(target).toEqual({});
            expect(result.applied).toHaveLength(0);
            expect(result.ignored).toHaveLength(1);
            expect(result.ignored[0].override.envKey).toBe("TEA_DATABASE_CONNECTION_PORT");
            expect(result.ignored[0].value).toBe("abc");
        });

        it("treats an empty port as not set", () => {
            const target: Record<string, any> = {};

            const result = applyEnvOverrides(target, {TEA_DATABASE_CONNECTION_PORT: ""});

            expect(target).toEqual({});
            expect(result.applied).toHaveLength(0);
            expect(result.ignored).toHaveLength(0);
        });
    });

    describe("dev flag override", () => {
        it.each([
            ["1", true],
            ["true", true],
            ["TRUE", true],
            ["True", true],
            ["0", false],
            ["false", false],
            ["FALSE", false],
            ["anything-else", false],
        ])("parses TEA_DEV=%s as %s", (raw, expected) => {
            const target: Record<string, any> = {};

            applyEnvOverrides(target, {TEA_DEV: raw});

            expect(target.dev).toBe(expected);
        });
    });

    describe("multiple overrides", () => {
        it("applies every valid override and reports the ignored ones", () => {
            const target: Record<string, any> = {};

            const result = applyEnvOverrides(target, {
                TEA_DATABASE_CLIENT: "sqlite",
                TEA_DATABASE_CONNECTION_HOST: "localhost",
                TEA_DATABASE_CONNECTION_PORT: "not-a-number",
                TEA_DEV: "1",
                TEA_LOGGER_LEVEL: "debug",
            });

            expect(target).toEqual({
                database: {client: "sqlite", connection: {host: "localhost"}},
                dev: true,
                logger: {level: "debug"},
            });
            expect(result.applied.map((o) => o.envKey).sort()).toEqual([
                "TEA_DATABASE_CLIENT",
                "TEA_DATABASE_CONNECTION_HOST",
                "TEA_DEV",
                "TEA_LOGGER_LEVEL",
            ]);
            expect(result.ignored).toHaveLength(1);
            expect(result.ignored[0].override.envKey).toBe("TEA_DATABASE_CONNECTION_PORT");
        });
    });

    describe("ENV_OVERRIDES", () => {
        it("covers every documented TEA_* variable", () => {
            const keys = ENV_OVERRIDES.map((o) => o.envKey);

            expect(keys).toEqual(
                expect.arrayContaining([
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
                ]),
            );
        });
    });

    describe("default env", () => {
        it("reads from process.env when no env argument is provided", () => {
            vi.stubEnv("TEA_DATABASE_CLIENT", "mysql");
            const target: Record<string, any> = {};

            applyEnvOverrides(target);

            expect(target.database.client).toBe("mysql");
        });
    });
});