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
    /**
     * Ticket type template applied at initialization (see ADR-0004). Stored here,
     * instead of on the TicketType entity, until Phase 13 links ticket types to an
     * organization/project.
     */
    ticketTypeTemplate?: string;
    /**
     * Status template applied at initialization (see ADR-0004, Lot 6), independent of
     * ticketTypeTemplate.
     */
    statusTemplate?: string;
};
