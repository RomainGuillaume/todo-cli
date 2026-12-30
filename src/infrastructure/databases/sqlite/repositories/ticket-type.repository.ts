import type {Id} from "../../../../core/data/id.type.js";
import type {PaginatedResponse} from "../../../../core/data/paginated-response.type.js";
import type {CreateTicketType} from "../../../../core/entities/ticket-type/create/create-ticket-type.entity.js";
import type {TicketType} from "../../../../core/entities/ticket-type/ticket-type.entity.js";
import type {TicketTypeQuery} from "../../../../core/entities/ticket-type/ticket-type.query.js";
import type {TicketTypeRepositoryPort} from "../../../../core/ports/repositories/ticket-type.repository.port.js";
import type {UpdateTicketType} from "../../../../core/entities/ticket-type/update/update-ticket-type.entity.js";
import type {ActingUserPort} from "../../../../core/ports/acting-user/acting-user.port.js";
import type {ILoggerPort} from "../../../../core/ports/logger/logger-port.interface.js";
import {NotFoundException} from "../../../../core/errors/resource/not-found.exception.js";
import {DeletionFailureException} from "../../../../core/errors/resource/deletion-failure.exception.js";
import {UpdateFailureException} from "../../../../core/errors/resource/update-failure.exception.js";
import {CreationFailureException} from "../../../../core/errors/resource/creation-failure.exception.js";
import {assertExactlyOneScope} from "../../../../core/validators/exactly-one-scope.validator.js";
import type {IDbPort} from "../../../../core/ports/database/db-port.interface.js";
import {ticketTypeTableName} from "../models/ticket-type/ticket-type.model.js";
import {
    createTicketTypeToPersistent,
    persistentToTicketType,
    updateTicketTypeToPersistent,
} from "../adapters/ticket-type/ticket-type.adapter.js";

/**
 * Repository for ticket types backed by SQLite.
 *
 * All operations are logged through the injected logger so they can be
 * inspected when debugging the data access layer.
 *
 * @param logger - Logger used to debug repository operations.
 * @param db - Database port used to execute queries.
 */
export class TicketTypeRepository implements TicketTypeRepositoryPort {
    /**
     * @param logger - Logger used to debug repository operations.
     * @param db - Database port used to execute queries.
     * @param actingUser - Port resolving who acts, used to audit creations and updates.
     */
    public constructor(
        private readonly logger: ILoggerPort,
        private readonly db: Pick<IDbPort, "getClient">,
        private readonly actingUser: ActingUserPort
    ) {
    }

    /**
     * Retrieves a ticket type by its identifier.
     *
     * @param id - Identifier of the ticket type to retrieve.
     * @returns The ticket type if found.
     * @throws {NotFoundException} When no ticket type matches the given id.
     */
    public async get(id: Id): Promise<TicketType> {
        this.logger.debug(`Fetching ${ticketTypeTableName} by id`, {table: ticketTypeTableName, id});

        try {
            const ticketTypeFounded = await this.findOne(id);

            if (!ticketTypeFounded) {
                this.logger.debug(`${ticketTypeTableName} not found`, {table: ticketTypeTableName, id});

                throw new NotFoundException(ticketTypeTableName, id);
            }
            this.logger.debug(`${ticketTypeTableName} fetched`, {table: ticketTypeTableName, id});

            return ticketTypeFounded;
        } catch (e: unknown) {
            if (e instanceof NotFoundException) {
                throw e;
            }

            this.logger.error(
                `Failed to fetch ${ticketTypeTableName} by id`,
                e instanceof Error ? e : new Error(String(e)),
                {table: ticketTypeTableName, id},
            );

            throw e;
        }
    }

    /**
     * Retrieves a single ticket type by its identifier.
     *
     * @param id - Identifier of the ticket type to retrieve.
     * @returns The ticket type if found, otherwise null.
     */
    public async findOne(id: Id): Promise<TicketType | null> {
        this.logger.debug(`Finding one ${ticketTypeTableName}`, {table: ticketTypeTableName, id});

        try {
            const row = await this.db.getClient()(ticketTypeTableName).where({id}).first();

            this.logger.debug(`Found one ${ticketTypeTableName}`, {table: ticketTypeTableName, id, found: !!row});

            return row ? persistentToTicketType(row as any) : null;
        } catch (e: unknown) {
            this.logger.error(
                `Failed to find one ${ticketTypeTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: ticketTypeTableName, id},
            );

            throw e;
        }
    }

    /**
     * Retrieves all ticket types ordered by name.
     *
     * @param queries - Optional query filters (currently not applied).
     * @returns The paginated list of ticket types.
     */
    public async find(queries: TicketTypeQuery = {}): Promise<PaginatedResponse<TicketType>> {
        this.logger.debug(`Finding ${ticketTypeTableName}`, {table: ticketTypeTableName, queries});

        try {
            const rows = await this.db.getClient()(ticketTypeTableName).orderBy("name", "desc"),
                data = rows.map((row: any) => persistentToTicketType(row));

            this.logger.debug(`Found ${ticketTypeTableName}`, {table: ticketTypeTableName, count: data.length});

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
                `Failed to find ${ticketTypeTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: ticketTypeTableName, queries},
            );

            throw e;
        }
    }

    /**
     * Creates a new ticket type.
     *
     * @param value - Data used to create the ticket type.
     * @returns The created ticket type.
     * @throws {CreationFailureException} When the insert returns no row.
     */
    public async create(value: CreateTicketType): Promise<TicketType> {
        assertExactlyOneScope(value, ticketTypeTableName);

        this.logger.debug(`Creating ${ticketTypeTableName}`, {table: ticketTypeTableName, value});

        try {
            const [row] = await this.db.getClient()(ticketTypeTableName)
                .insert(createTicketTypeToPersistent(value, this.actingUser.getCurrentUserId()))
                .returning("*");

            if (!row) {
                this.logger.debug(`${ticketTypeTableName} creation returned no row`, {
                    table: ticketTypeTableName,
                    value
                });

                throw new CreationFailureException(ticketTypeTableName);
            }

            this.logger.debug(`${ticketTypeTableName} created`, {table: ticketTypeTableName, id: row.id});

            return persistentToTicketType(row);
        } catch (e: unknown) {
            if (e instanceof CreationFailureException) {
                throw e;
            }

            this.logger.error(
                `Failed to create ${ticketTypeTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: ticketTypeTableName, value},
            );

            throw e;
        }
    }

    /**
     * Updates an existing ticket type by its identifier.
     *
     * @param id - Identifier of the ticket type to update.
     * @param value - New values to apply.
     * @returns The updated ticket type.
     * @throws {UpdateFailureException} When no ticket type matches the given id.
     */
    public async update(id: Id, value: UpdateTicketType): Promise<TicketType> {
        assertExactlyOneScope(value, ticketTypeTableName);

        this.logger.debug(`Updating ${ticketTypeTableName}`, {table: ticketTypeTableName, id, value});

        try {
            const [row] = await this.db.getClient()(ticketTypeTableName)
                .where({id})
                .update(updateTicketTypeToPersistent(value, this.actingUser.getCurrentUserId()))
                .returning("*");

            if (!row) {
                this.logger.debug(`${ticketTypeTableName} not found for update`, {table: ticketTypeTableName, id});

                throw new UpdateFailureException(ticketTypeTableName, id);
            }

            this.logger.debug(`${ticketTypeTableName} updated`, {table: ticketTypeTableName, id});

            return persistentToTicketType(row);
        } catch (e: unknown) {
            if (e instanceof UpdateFailureException) {
                throw e;
            }

            this.logger.error(
                `Failed to update ${ticketTypeTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: ticketTypeTableName, id, value},
            );

            throw e;
        }
    }

    /**
     * Deletes a ticket type by its identifier.
     *
     * @param id - Identifier of the ticket type to delete.
     * @returns The deleted ticket type.
     * @throws {NotFoundException} When no ticket type matches the given id.
     * @throws {DeletionFailureException} When the deletion did not remove a row.
     */
    public async delete(id: Id): Promise<TicketType> {
        this.logger.debug(`Deleting ${ticketTypeTableName}`, {table: ticketTypeTableName, id});

        try {
            const ticketTypeToDeleted = await this.get(id),
                deleted = await this.db.getClient()(ticketTypeTableName).where({id}).del();

            if (deleted !== 1) {
                this.logger.debug(`${ticketTypeTableName} deletion removed no row`, {
                    table: ticketTypeTableName,
                    id,
                    deleted
                });

                throw new DeletionFailureException(ticketTypeTableName, id);
            }

            this.logger.debug(`${ticketTypeTableName} deleted`, {table: ticketTypeTableName, id});

            return ticketTypeToDeleted;
        } catch (e: unknown) {
            if (e instanceof NotFoundException || e instanceof DeletionFailureException) {
                throw e;
            }

            this.logger.error(
                `Failed to delete ${ticketTypeTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: ticketTypeTableName, id},
            );

            throw e;
        }
    }
}
