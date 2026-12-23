/**
 * Describes a single environment-variable override targeting a nested config path.
 */
export type EnvOverride = {
    readonly envKey: string;
    readonly path: readonly string[];
    readonly transform?: (raw: string) => unknown;
};

/**
 * Result of applying environment overrides to a target object.
 */
export type EnvOverrideApplication = {
    readonly applied: readonly EnvOverride[];
    readonly ignored: readonly { readonly override: EnvOverride; readonly value: string }[];
};

/**
 * Declarative list of TODO_CLI_* environment variables mapped to their config paths.
 */
export const ENV_OVERRIDES: readonly EnvOverride[] = [
    {envKey: "TODO_CLI_DATABASE_CLIENT", path: ["database", "client"]},
    {envKey: "TODO_CLI_DATABASE_CONNECTION_FILENAME", path: ["database", "connection", "filename"]},
    {envKey: "TODO_CLI_DATABASE_CONNECTION_HOST", path: ["database", "connection", "host"]},
    {
        envKey: "TODO_CLI_DATABASE_CONNECTION_PORT",
        path: ["database", "connection", "port"],
        transform: (raw) => {
            const num = Number(raw);
            return Number.isNaN(num) ? undefined : num;
        },
    },
    {envKey: "TODO_CLI_DATABASE_CONNECTION_USER", path: ["database", "connection", "user"]},
    {envKey: "TODO_CLI_DATABASE_CONNECTION_PASSWORD", path: ["database", "connection", "password"]},
    {envKey: "TODO_CLI_DATABASE_CONNECTION_DATABASE", path: ["database", "connection", "database"]},
    {envKey: "TODO_CLI_DATABASE_MIGRATIONS_DIRECTORY", path: ["database", "migrations", "directory"]},
    {
        envKey: "TODO_CLI_DEV",
        path: ["dev"],
        transform: (raw) => raw === "1" || raw.toLowerCase() === "true",
    },
    {envKey: "TODO_CLI_LOGGER_LEVEL", path: ["logger", "level"]},
];

/**
 * Applies TODO_CLI_* environment overrides onto a target object.
 * @param target - The object to mutate.
 * @param env - The environment variables source (defaults to process.env).
 * @returns Which overrides were applied and which were ignored due to invalid values.
 */
export function applyEnvOverrides(
    target: object,
    env: NodeJS.ProcessEnv = process.env,
): EnvOverrideApplication {
    const applied: EnvOverride[] = [];
    const ignored: { override: EnvOverride; value: string }[] = [];

    for (const override of ENV_OVERRIDES) {
        const raw = env[override.envKey];
        if (raw === undefined || raw === "") {
            continue;
        }
        const value = override.transform ? override.transform(raw) : raw;
        if (value === undefined) {
            ignored.push({override, value: raw});
            continue;
        }
        setAtPath(target, override.path, value);
        applied.push(override);
    }

    return {applied, ignored};
}

/**
 * Assigns a value at a nested path, creating intermediate objects as needed.
 * @param target - The root object to mutate.
 * @param keys - The path of keys to follow.
 * @param value - The value to assign.
 */
function setAtPath(target: object, keys: readonly string[], value: unknown): void {
    let current = target as Record<string, unknown>;
    for (let i = 0; i < keys.length - 1; i++) {
        const key = keys[i];
        const next = current[key];
        if (next === null || typeof next !== "object") {
            current[key] = {};
        }
        current = current[key] as Record<string, unknown>;
    }
    current[keys[keys.length - 1]] = value;
}