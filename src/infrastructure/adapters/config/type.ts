import type {LoggerOptions} from "pino";
import type {DbClientType} from "../../../core/ports/database/db-client-type.enum";

export type Config = {
    database: {
        client: DbClientType;
        connection: {
            filename?: string;
            host?: string;
            port?: number;
            user?: string;
            password?: string;
            database?: string;
        };
        migrations: {
            directory: string;
        };
    };
    dev: boolean;
    logger: LoggerOptions;
    currentUserId?: number;
};
