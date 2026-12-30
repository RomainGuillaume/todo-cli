import type {ILoggerPort} from "../../core/ports/logger/logger-port.interface.js";
import type {IDbPort} from "../../core/ports/database/db-port.interface.js";
import {DbClientType} from "../../core/ports/database/db-client-type.enum.js";
import {DbSqliteClient} from "./sqlite/db-sqlite-client.js";
import {DbPostgresClient} from "./postgres/db-postgres-client.js";
import type {Config} from "../adapters/config/type.js";
import {ConfigurationFailureException} from "../../core/errors/system/configuration/configuration-failure.exception.js";
import {UnknownException} from "../../core/errors/system/unknown.exception.js";

/**
 * Database client factory.
 *
 * Supports SQLite and PostgreSQL. Adding another client means adding a new
 * adapter (implementing IDbPort) and a new case in this switch.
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
        case DbClientType.Postgres: {
            const {host, port, user, password, database} = dbConfig.connection;
            if (!host || !user || !password || !database) {
                throw new ConfigurationFailureException(
                    "Postgres requires connection.host, connection.user, connection.password and connection.database.",
                );
            }
            return new DbPostgresClient(logger, {
                connection: {host, port, user, password, database},
                migrations: dbConfig.migrations,
            });
        }
        default:
            throw new UnknownException(`Unknown database client: ${dbConfig.client as string}`);
    }
}
