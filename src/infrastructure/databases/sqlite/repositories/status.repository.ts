import type {Id} from "../../../../core/data/id.type.js";
import type {PaginatedResponse} from "../../../../core/data/paginated-response.type.js";
import type {CreateStatus} from "../../../../core/entities/status/create/create-status.entity.js";
import type {Status} from "../../../../core/entities/status/status.entity.js";
import type {StatusQuery} from "../../../../core/entities/status/status.query.js";
import type {StatusRepositoryPort} from "../../../../core/ports/repositories/status.repository.port.js";
import type {UpdateStatus} from "../../../../core/entities/status/update/update-status.entity.js";
import type {ActingUserPort} from "../../../../core/ports/acting-user/acting-user.port.js";
import type {ILoggerPort} from "../../../../core/ports/logger/logger-port.interface.js";
import {NotFoundException} from "../../../../core/errors/resource/not-found.exception.js";
import {DeletionFailureException} from "../../../../core/errors/resource/deletion-failure.exception.js";
import {UpdateFailureException} from "../../../../core/errors/resource/update-failure.exception.js";
import {CreationFailureException} from "../../../../core/errors/resource/creation-failure.exception.js";
import {assertExactlyOneScope} from "../../../../core/validators/exactly-one-scope.validator.js";
import type {IDbPort} from "../../../../core/ports/database/db-port.interface.js";
import {statusTableName} from "../models/status/status.model.js";
import {
    createStatusToPersistent,
    persistentToStatus,
    updateStatusToPersistent,
} from "../adapters/status/status.adapter.js";

/**
 * Repository for ticket statuses backed by SQLite.
 *
 * All operations are logged through the injected logger so they can be
 * inspected when debugging the data access layer.
 *
 * @param logger - Logger used to debug repository operations.
 * @param db - Database port used to execute queries.
 */
export class StatusRepository implements StatusRepositoryPort {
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
     * Retrieves a status by its identifier.
     *
     * @param id - Identifier of the status to retrieve.
     * @returns The status if found.
     * @throws {NotFoundException} When no status matches the given id.
     */
    public async get(id: Id): Promise<Status> {
        this.logger.debug(`Fetching ${statusTableName} by id`, {table: statusTableName, id});

        try {
            const statusFounded = await this.findOne(id);

            if (!statusFounded) {
                this.logger.debug(`${statusTableName} not found`, {table: statusTableName, id});

                throw new NotFoundException(statusTableName, id);
            }
            this.logger.debug(`${statusTableName} fetched`, {table: statusTableName, id});

            return statusFounded;
        } catch (e: unknown) {
            if (e instanceof NotFoundException) {
                throw e;
            }

            this.logger.error(
                `Failed to fetch ${statusTableName} by id`,
                e instanceof Error ? e : new Error(String(e)),
                {table: statusTableName, id},
            );

            throw e;
        }
    }

    /**
     * Retrieves a single status by its identifier.
     *
     * @param id - Identifier of the status to retrieve.
     * @returns The status if found, otherwise null.
     */
    public async findOne(id: Id): Promise<Status | null> {
        this.logger.debug(`Finding one ${statusTableName}`, {table: statusTableName, id});

        try {
            const row = await this.db.getClient()(statusTableName).where({id}).first();

            this.logger.debug(`Found one ${statusTableName}`, {table: statusTableName, id, found: !!row});

            return row ? persistentToStatus(row as any) : null;
        } catch (e: unknown) {
            this.logger.error(
                `Failed to find one ${statusTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: statusTableName, id},
            );

            throw e;
        }
    }

    /**
     * Retrieves all statuses ordered by name.
     *
     * @param queries - Optional query filters (currently not applied).
     * @returns The paginated list of statuses.
     */
    public async find(queries: StatusQuery = {}): Promise<PaginatedResponse<Status>> {
        this.logger.debug(`Finding ${statusTableName}`, {table: statusTableName, queries});

        try {
            const rows = await this.db.getClient()(statusTableName).orderBy("name", "desc"),
                data = rows.map((row: any) => persistentToStatus(row));

            this.logger.debug(`Found ${statusTableName}`, {table: statusTableName, count: data.length});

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
                `Failed to find ${statusTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: statusTableName, queries},
            );

            throw e;
        }
    }

    /**
     * Creates a new status.
     *
     * @param value - Data used to create the status.
     * @returns The created status.
     * @throws {CreationFailureException} When the insert returns no row.
     */
    public async create(value: CreateStatus): Promise<Status> {
        assertExactlyOneScope(value, statusTableName);

        this.logger.debug(`Creating ${statusTableName}`, {table: statusTableName, value});

        try {
            const [row] = await this.db.getClient()(statusTableName)
                .insert(createStatusToPersistent(value, this.actingUser.getCurrentUserId()))
                .returning("*");

            if (!row) {
                this.logger.debug(`${statusTableName} creation returned no row`, {
                    table: statusTableName,
                    value
                });

                throw new CreationFailureException(statusTableName);
            }

            this.logger.debug(`${statusTableName} created`, {table: statusTableName, id: row.id});

            return persistentToStatus(row);
        } catch (e: unknown) {
            if (e instanceof CreationFailureException) {
                throw e;
            }

            this.logger.error(
                `Failed to create ${statusTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: statusTableName, value},
            );

            throw e;
        }
    }

    /**
     * Updates an existing status by its identifier.
     *
     * @param id - Identifier of the status to update.
     * @param value - New values to apply.
     * @returns The updated status.
     * @throws {UpdateFailureException} When no status matches the given id.
     */
    public async update(id: Id, value: UpdateStatus): Promise<Status> {
        assertExactlyOneScope(value, statusTableName);

        this.logger.debug(`Updating ${statusTableName}`, {table: statusTableName, id, value});

        try {
            const [row] = await this.db.getClient()(statusTableName)
                .where({id})
                .update(updateStatusToPersistent(value, this.actingUser.getCurrentUserId()))
                .returning("*");

            if (!row) {
                this.logger.debug(`${statusTableName} not found for update`, {table: statusTableName, id});

                throw new UpdateFailureException(statusTableName, id);
            }

            this.logger.debug(`${statusTableName} updated`, {table: statusTableName, id});

            return persistentToStatus(row);
        } catch (e: unknown) {
            if (e instanceof UpdateFailureException) {
                throw e;
            }

            this.logger.error(
                `Failed to update ${statusTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: statusTableName, id, value},
            );

            throw e;
        }
    }

    /**
     * Deletes a status by its identifier.
     *
     * @param id - Identifier of the status to delete.
     * @returns The deleted status.
     * @throws {NotFoundException} When no status matches the given id.
     * @throws {DeletionFailureException} When the deletion did not remove a row.
     */
    public async delete(id: Id): Promise<Status> {
        this.logger.debug(`Deleting ${statusTableName}`, {table: statusTableName, id});

        try {
            const statusToDeleted = await this.get(id),
                deleted = await this.db.getClient()(statusTableName).where({id}).del();

            if (deleted !== 1) {
                this.logger.debug(`${statusTableName} deletion removed no row`, {
                    table: statusTableName,
                    id,
                    deleted
                });

                throw new DeletionFailureException(statusTableName, id);
            }

            this.logger.debug(`${statusTableName} deleted`, {table: statusTableName, id});

            return statusToDeleted;
        } catch (e: unknown) {
            if (e instanceof NotFoundException || e instanceof DeletionFailureException) {
                throw e;
            }

            this.logger.error(
                `Failed to delete ${statusTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: statusTableName, id},
            );

            throw e;
        }
    }
}
