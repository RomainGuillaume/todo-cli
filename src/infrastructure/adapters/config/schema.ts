import {z} from "zod";
import {DbClientType} from "../../../core/ports/database/db-client-type.enum";
import {LogLevel} from "../logger/log-level.enum";

const nonEmptyString = z.string().min(1);

const optionalNonEmptyString = nonEmptyString.optional();

/**
 * Database connection settings. All fields are optional at this level;
 * per-client requirements are enforced by {@link databaseSchema}.
 */
const connectionSchema = z.object({
    filename: optionalNonEmptyString,
    host: optionalNonEmptyString,
    port: z.coerce.number().int().positive().optional(),
    user: optionalNonEmptyString,
    password: optionalNonEmptyString,
    database: optionalNonEmptyString,
});

/**
 * Database migration settings.
 */
const migrationsSchema = z.object({
    directory: nonEmptyString.default("./migrations"),
});

/**
 * Logger configuration. Unknown fields are preserved via passthrough.
 */
const loggerSchema = z.object({
    level: z.nativeEnum(LogLevel).default(LogLevel.INFO),
}).passthrough();

/**
 * Per-client requirements applied on top of the base connection schema.
 */
const REQUIRED_CONNECTION_FIELDS: Readonly<
    Partial<Record<DbClientType, readonly (keyof z.infer<typeof connectionSchema>)[]>>
> = {
    [DbClientType.Sqlite]: ["filename"],
    [DbClientType.Postgres]: ["host", "user", "password", "database"],
};

/**
 * Database configuration with per-client validation.
 */
const databaseSchema = z
    .object({
        client: z.nativeEnum(DbClientType).default(DbClientType.Sqlite),
        connection: connectionSchema,
        migrations: migrationsSchema,
    })
    .superRefine((data, ctx) => {
        const required = REQUIRED_CONNECTION_FIELDS[data.client] ?? [];
        for (const field of required) {
            if (!data.connection[field]) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: `${data.client} requires connection.${field}`,
                    path: ["connection", field],
                });
            }
        }
    });

/**
 * Root configuration schema.
 */
export const configSchema = z.object({
    logger: loggerSchema,
    database: databaseSchema,
    dev: z.boolean().default(false),
    currentUserId: z.coerce.number().int().positive().optional(),
    ticketTypeTemplate: optionalNonEmptyString,
    statusTemplate: optionalNonEmptyString,
    currentProjectSlug: optionalNonEmptyString,
    currentOrganizationSlug: optionalNonEmptyString,
    defaultOutputFormat: z.enum(["table", "json", "md"]).optional(),
});