import type {Id} from "../../../../core/data/id.type.js";
import type {PaginatedResponse} from "../../../../core/data/paginated-response.type.js";
import type {CreateUser} from "../../../../core/entities/user/create/create-user.entity.js";
import type {User} from "../../../../core/entities/user/user.entity.js";
import type {UserQuery} from "../../../../core/entities/user/user.query.js";
import type {UserRepositoryPort} from "../../../../core/ports/repositories/user.repository.port.js";
import type {UpdateUser} from "../../../../core/entities/user/update/update-user.entity.js";
import type {ActingUserPort} from "../../../../core/ports/acting-user/acting-user.port.js";
import type {ILoggerPort} from "../../../../core/ports/logger/logger-port.interface.js";
import {NotFoundException} from "../../../../core/errors/resource/not-found.exception.js";
import {DeletionFailureException} from "../../../../core/errors/resource/deletion-failure.exception.js";
import {UpdateFailureException} from "../../../../core/errors/resource/update-failure.exception.js";
import {CreationFailureException} from "../../../../core/errors/resource/creation-failure.exception.js";
import type {IDbPort} from "../../../../core/ports/database/db-port.interface.js";
import {userTableName} from "../models/user/user.model.js";
import {
    createUserToPersistent,
    persistentToUser,
    updateUserToPersistent,
} from "../adapters/user/user.adapter.js";

/**
 * Repository for users backed by SQLite.
 *
 * All operations are logged through the injected logger so they can be
 * inspected when debugging the data access layer.
 *
 * @param logger - Logger used to debug repository operations.
 * @param db - Database port used to execute queries.
 */
export class UserRepository implements UserRepositoryPort {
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
     * Retrieves a user by its identifier.
     *
     * @param id - Identifier of the user to retrieve.
     * @returns The user if found.
     * @throws {NotFoundException} When no user matches the given id.
     */
    public async get(id: Id): Promise<User> {
        this.logger.debug(`Fetching ${userTableName} by id`, {table: userTableName, id});

        try {
            const userFounded = await this.findOne(id);

            if (!userFounded) {
                this.logger.debug(`${userTableName} not found`, {table: userTableName, id});

                throw new NotFoundException(userTableName, id);
            }
            this.logger.debug(`${userTableName} fetched`, {table: userTableName, id});

            return userFounded;
        } catch (e: unknown) {
            if (e instanceof NotFoundException) {
                throw e;
            }

            this.logger.error(
                `Failed to fetch ${userTableName} by id`,
                e instanceof Error ? e : new Error(String(e)),
                {table: userTableName, id},
            );

            throw e;
        }
    }

    /**
     * Retrieves a single user by its identifier.
     *
     * @param id - Identifier of the user to retrieve.
     * @returns The user if found, otherwise null.
     */
    public async findOne(id: Id): Promise<User | null> {
        this.logger.debug(`Finding one ${userTableName}`, {table: userTableName, id});

        try {
            const row = await this.db.getClient()(userTableName).where({id}).first();

            this.logger.debug(`Found one ${userTableName}`, {table: userTableName, id, found: !!row});

            return row ? persistentToUser(row as any) : null;
        } catch (e: unknown) {
            this.logger.error(
                `Failed to find one ${userTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: userTableName, id},
            );

            throw e;
        }
    }

    /**
     * Retrieves all users ordered by name.
     *
     * @param queries - Optional query filters (currently not applied).
     * @returns The paginated list of users.
     */
    public async find(queries: UserQuery = {}): Promise<PaginatedResponse<User>> {
        this.logger.debug(`Finding ${userTableName}`, {table: userTableName, queries});

        try {
            const rows = await this.db.getClient()(userTableName).orderBy("name", "desc"),
                data = rows.map((row: any) => persistentToUser(row));

            this.logger.debug(`Found ${userTableName}`, {table: userTableName, count: data.length});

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
                `Failed to find ${userTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: userTableName, queries},
            );

            throw e;
        }
    }

    /**
     * Creates a new user.
     *
     * @param value - Data used to create the user.
     * @returns The created user.
     * @throws {CreationFailureException} When the insert returns no row.
     */
    public async create(value: CreateUser): Promise<User> {
        this.logger.debug(`Creating ${userTableName}`, {table: userTableName, value});

        try {
            const [row] = await this.db.getClient()(userTableName)
                .insert(createUserToPersistent(value, this.actingUser.getCurrentUserId()))
                .returning("*");

            if (!row) {
                this.logger.debug(`${userTableName} creation returned no row`, {
                    table: userTableName,
                    value
                });

                throw new CreationFailureException(userTableName);
            }

            this.logger.debug(`${userTableName} created`, {table: userTableName, id: row.id});

            return persistentToUser(row);
        } catch (e: unknown) {
            if (e instanceof CreationFailureException) {
                throw e;
            }

            this.logger.error(
                `Failed to create ${userTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: userTableName, value},
            );

            throw e;
        }
    }

    /**
     * Updates an existing user by its identifier.
     *
     * @param id - Identifier of the user to update.
     * @param value - New values to apply.
     * @returns The updated user.
     * @throws {UpdateFailureException} When no user matches the given id.
     */
    public async update(id: Id, value: UpdateUser): Promise<User> {
        this.logger.debug(`Updating ${userTableName}`, {table: userTableName, id, value});

        try {
            const [row] = await this.db.getClient()(userTableName)
                .where({id})
                .update(updateUserToPersistent(value, this.actingUser.getCurrentUserId()))
                .returning("*");

            if (!row) {
                this.logger.debug(`${userTableName} not found for update`, {table: userTableName, id});

                throw new UpdateFailureException(userTableName, id);
            }

            this.logger.debug(`${userTableName} updated`, {table: userTableName, id});

            return persistentToUser(row);
        } catch (e: unknown) {
            if (e instanceof UpdateFailureException) {
                throw e;
            }

            this.logger.error(
                `Failed to update ${userTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: userTableName, id, value},
            );

            throw e;
        }
    }

    /**
     * Deletes a user by its identifier.
     *
     * @param id - Identifier of the user to delete.
     * @returns The deleted user.
     * @throws {NotFoundException} When no user matches the given id.
     * @throws {DeletionFailureException} When the deletion did not remove a row.
     */
    public async delete(id: Id): Promise<User> {
        this.logger.debug(`Deleting ${userTableName}`, {table: userTableName, id});

        try {
            const userToDeleted = await this.get(id),
                deleted = await this.db.getClient()(userTableName).where({id}).del();

            if (deleted !== 1) {
                this.logger.debug(`${userTableName} deletion removed no row`, {
                    table: userTableName,
                    id,
                    deleted
                });

                throw new DeletionFailureException(userTableName, id);
            }

            this.logger.debug(`${userTableName} deleted`, {table: userTableName, id});

            return userToDeleted;
        } catch (e: unknown) {
            if (e instanceof NotFoundException || e instanceof DeletionFailureException) {
                throw e;
            }

            this.logger.error(
                `Failed to delete ${userTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: userTableName, id},
            );

            throw e;
        }
    }
}
