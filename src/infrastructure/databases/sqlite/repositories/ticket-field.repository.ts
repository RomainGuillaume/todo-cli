import type {Id} from "../../../../core/data/id.type.js";
import type {PaginatedResponse} from "../../../../core/data/paginated-response.type.js";
import type {CreateTicketField} from "../../../../core/entities/ticket-field/create/create-ticket-field.entity.js";
import type {TicketField} from "../../../../core/entities/ticket-field/ticket-field.entity.js";
import type {TicketFieldQuery} from "../../../../core/entities/ticket-field/ticket-field.query.js";
import type {UpdateTicketField} from "../../../../core/entities/ticket-field/update/update-ticket-field.entity.js";
import type {TicketFieldRepositoryPort} from "../../../../core/ports/repositories/ticket-field.repository.port.js";
import type {ILoggerPort} from "../../../../core/ports/logger/logger-port.interface.js";
import {NotFoundException} from "../../../../core/errors/resource/not-found.exception.js";
import {DeletionFailureException} from "../../../../core/errors/resource/deletion-failure.exception.js";
import {UpdateFailureException} from "../../../../core/errors/resource/update-failure.exception.js";
import {CreationFailureException} from "../../../../core/errors/resource/creation-failure.exception.js";
import type {IDbPort} from "../../../../core/ports/database/db-port.interface.js";
import {ticketFieldTableName} from "../models/ticket-field/ticket-field.model.js";
import {
    createTicketFieldToPersistent,
    persistentToTicketField,
    updateTicketFieldToPersistent,
} from "../adapters/ticket-field/ticket-field.adapter.js";

/**
 * Repository for ticket fields backed by SQLite.
 *
 * All operations are logged through the injected logger so they can be
 * inspected when debugging the data access layer.
 *
 * @param logger - Logger used to debug repository operations.
 * @param db - Database port used to execute queries.
 */
export class TicketFieldRepository implements TicketFieldRepositoryPort {
    /**
     * @param logger - Logger used to debug repository operations.
     * @param db - Database port used to execute queries.
     */
    public constructor(
        private readonly logger: ILoggerPort,
        private readonly db: Pick<IDbPort, "getClient">,
    ) {
    }

    /**
     * Retrieves a ticket field by its identifier.
     *
     * @param id - Identifier of the ticket field to retrieve.
     * @returns The ticket field if found.
     * @throws {NotFoundException} When no ticket field matches the given id.
     */
    public async get(id: Id): Promise<TicketField> {
        this.logger.debug(`Fetching ${ticketFieldTableName} by id`, {table: ticketFieldTableName, id});

        try {
            const ticketFieldFounded = await this.findOne(id);

            if (!ticketFieldFounded) {
                this.logger.debug(`${ticketFieldTableName} not found`, {
                    table: ticketFieldTableName,
                    id,
                });
                throw new NotFoundException(ticketFieldTableName, id);
            }

            this.logger.debug(`${ticketFieldTableName} fetched`, {table: ticketFieldTableName, id});

            return ticketFieldFounded;
        } catch (e: unknown) {
            if (e instanceof NotFoundException) {
                throw e;
            }

            this.logger.error(
                `Failed to fetch ${ticketFieldTableName} by id`,
                e instanceof Error ? e : new Error(String(e)),
                {table: ticketFieldTableName, id},
            );

            throw e;
        }
    }

    /**
     * Retrieves a single ticket field by its identifier.
     *
     * @param id - Identifier of the ticket field to retrieve.
     * @returns The ticket field if found, otherwise null.
     */
    public async findOne(id: Id): Promise<TicketField | null> {
        this.logger.debug(`Finding one ${ticketFieldTableName}`, {table: ticketFieldTableName, id});

        try {
            const row = await this.db.getClient()(ticketFieldTableName).where({id}).first();

            this.logger.debug(`Found one ${ticketFieldTableName}`, {table: ticketFieldTableName, id, found: !!row});

            return row ? persistentToTicketField(row) : null;
        } catch (e: unknown) {
            this.logger.error(
                `Failed to find one ${ticketFieldTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: ticketFieldTableName, id},
            );

            throw e;
        }
    }

    /**
     * Retrieves all ticket fields in declaration order (ascending id).
     *
     * @param queries - Optional query filters (currently not applied).
     * @returns The paginated list of ticket fields.
     */
    public async find(queries: TicketFieldQuery = {}): Promise<PaginatedResponse<TicketField>> {
        this.logger.debug(`Finding ${ticketFieldTableName}`, {table: ticketFieldTableName, queries});

        try {
            const rows = await this.db.getClient()(ticketFieldTableName).orderBy("id", "asc"),
                data = rows.map((row: any) => persistentToTicketField(row));

            this.logger.debug(`Found ${ticketFieldTableName}`, {table: ticketFieldTableName, count: data.length});

            return {
                data,
                pagination: {
                    total: rows.length,
                    page: 0,
                    limit: 0,
                    totalPages: 0,
                    hasNext: false,
                    hasPrev: false,
                },
            };
        } catch (e: unknown) {
            this.logger.error(
                `Failed to find ${ticketFieldTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: ticketFieldTableName, queries},
            );

            throw e;
        }
    }

    /**
     * Creates a new ticket field.
     *
     * @param value - Data used to create the ticket field.
     * @returns The created ticket field.
     * @throws {CreationFailureException} When the insert returns no row.
     */
    public async create(value: CreateTicketField): Promise<TicketField> {
        this.logger.debug(`Creating ${ticketFieldTableName}`, {table: ticketFieldTableName, value});

        try {
            const [row] = await this.db.getClient()(ticketFieldTableName)
                .insert(createTicketFieldToPersistent(value))
                .returning("*");

            if (!row) {
                this.logger.debug(`${ticketFieldTableName} creation returned no row`, {
                    table: ticketFieldTableName,
                    value,
                });

                throw new CreationFailureException(ticketFieldTableName);
            }

            this.logger.debug(`${ticketFieldTableName} created`, {table: ticketFieldTableName, id: row.id});

            return persistentToTicketField(row);
        } catch (e: unknown) {
            if (e instanceof CreationFailureException) {
                throw e;
            }

            this.logger.error(
                `Failed to create ${ticketFieldTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: ticketFieldTableName, value},
            );

            throw e;
        }
    }

    /**
     * Updates an existing ticket field by its identifier.
     *
     * @param id - Identifier of the ticket field to update.
     * @param value - New values to apply.
     * @returns The updated ticket field.
     * @throws {UpdateFailureException} When no ticket field matches the given id.
     */
    public async update(id: Id, value: UpdateTicketField): Promise<TicketField> {
        this.logger.debug(`Updating ${ticketFieldTableName}`, {table: ticketFieldTableName, id, value});

        try {
            const [row] = await this.db.getClient()(ticketFieldTableName)
                .where({id})
                .update(updateTicketFieldToPersistent(value))
                .returning("*");

            if (!row) {
                this.logger.debug(`${ticketFieldTableName} not found for update`, {
                    table: ticketFieldTableName,
                    id,
                });

                throw new UpdateFailureException(ticketFieldTableName, id);
            }

            this.logger.debug(`${ticketFieldTableName} updated`, {
                table: ticketFieldTableName,
                id,
            });

            return persistentToTicketField(row);
        } catch (e: unknown) {
            if (e instanceof UpdateFailureException) {
                throw e;
            }

            this.logger.error(
                `Failed to update ${ticketFieldTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: ticketFieldTableName, id, value},
            );

            throw e;
        }
    }

    /**
     * Deletes a ticket field by its identifier.
     *
     * @param id - Identifier of the ticket field to delete.
     * @returns The deleted ticket field.
     * @throws {NotFoundException} When no ticket field matches the given id.
     * @throws {DeletionFailureException} When the deletion did not remove a row.
     */
    public async delete(id: Id): Promise<TicketField> {
        this.logger.debug(`Deleting ${ticketFieldTableName}`, {table: ticketFieldTableName, id});

        try {
            const ticketFieldToDeleted = await this.get(id),
                deleted = await this.db.getClient()(ticketFieldTableName).where({id}).del();

            if (deleted !== 1) {
                this.logger.debug(`${ticketFieldTableName} deletion removed no row`, {
                    table: ticketFieldTableName,
                    id,
                    deleted
                });

                throw new DeletionFailureException(ticketFieldTableName, id);
            }

            this.logger.debug(`${ticketFieldTableName} deleted`, {table: ticketFieldTableName, id});

            return ticketFieldToDeleted;
        } catch (e: unknown) {
            if (e instanceof NotFoundException || e instanceof DeletionFailureException) {
                throw e;
            }

            this.logger.error(
                `Failed to delete ${ticketFieldTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: ticketFieldTableName, id},
            );

            throw e;
        }
    }
}
