import type {ILoggerPort} from "../../core/ports/logger/logger-port.interface.js";
import type {IDbPort} from "../../core/ports/database/db-port.interface.js";
import {DbClientType} from "../../core/ports/database/db-client-type.enum.js";
import {DbSqliteClient} from "./sqlite/db-sqlite-client.js";
import type {Config} from "../adapters/config/type.js";
import {ConfigurationFailureException} from "../../core/errors/system/configuration/configuration-failure.exception.js";
import {UnknownException} from "../../core/errors/system/unknown.exception.js";

/**
 * Database client factory.
 *
 * Supports SQLite today and PostgreSQL tomorrow: add a new adapter
 * (implementing IDbPort) and a new case in this switch.
 */
export function buildDbClient(logger: ILoggerPort, dbConfig: Config["database"]): IDbPort {
    switch (dbConfig.client) {
        case DbClientType.Sqlite:
            if (!dbConfig.connection.filename) {
                throw new ConfigurationFailureException("No SQLite file path configured (database.connection.filename).");
            }
            return new DbSqliteClient(logger, {
                connection: {filename: dbConfig.connection.filename},
                migrations: dbConfig.migrations,
            });
        case DbClientType.Postgres:
            throw new UnknownException(`Database client not yet implemented: ${DbClientType.Postgres}`);
        default:
            throw new UnknownException(`Unknown database client: ${dbConfig.client as string}`);
    }
}
