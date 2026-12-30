import type {Id} from "../../../../core/data/id.type.js";
import type {PaginatedResponse} from "../../../../core/data/paginated-response.type.js";
import type {CreateOrganization} from "../../../../core/entities/organization/create/create-organization.entity.js";
import type {Organization} from "../../../../core/entities/organization/organization.entity.js";
import type {OrganizationQuery} from "../../../../core/entities/organization/organization.query.js";
import type {OrganizationRepositoryPort} from "../../../../core/ports/repositories/organization.repository.port.js";
import type {UpdateOrganization} from "../../../../core/entities/organization/update/update-organization.entity.js";
import type {ActingUserPort} from "../../../../core/ports/acting-user/acting-user.port.js";
import type {ILoggerPort} from "../../../../core/ports/logger/logger-port.interface.js";
import {NotFoundException} from "../../../../core/errors/resource/not-found.exception.js";
import {DeletionFailureException} from "../../../../core/errors/resource/deletion-failure.exception.js";
import {UpdateFailureException} from "../../../../core/errors/resource/update-failure.exception.js";
import {CreationFailureException} from "../../../../core/errors/resource/creation-failure.exception.js";
import type {IDbPort} from "../../../../core/ports/database/db-port.interface.js";
import {organizationTableName} from "../models/organization/organization.model.js";
import {
    createOrganizationToPersistent,
    persistentToOrganization,
    updateOrganizationToPersistent,
} from "../adapters/organization/organization.adapter.js";

/**
 * Repository for organizations backed by SQLite.
 *
 * All operations are logged through the injected logger so they can be
 * inspected when debugging the data access layer.
 *
 * @param logger - Logger used to debug repository operations.
 * @param db - Database port used to execute queries.
 */
export class OrganizationRepository implements OrganizationRepositoryPort {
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
     * Retrieves an organization by its identifier.
     *
     * @param id - Identifier of the organization to retrieve.
     * @returns The organization if found.
     * @throws {NotFoundException} When no organization matches the given id.
     */
    public async get(id: Id): Promise<Organization> {
        this.logger.debug(`Fetching ${organizationTableName} by id`, {table: organizationTableName, id});

        try {
            const organizationFounded = await this.findOne(id);

            if (!organizationFounded) {
                this.logger.debug(`${organizationTableName} not found`, {table: organizationTableName, id});

                throw new NotFoundException(organizationTableName, id);
            }
            this.logger.debug(`${organizationTableName} fetched`, {table: organizationTableName, id});

            return organizationFounded;
        } catch (e: unknown) {
            if (e instanceof NotFoundException) {
                throw e;
            }

            this.logger.error(
                `Failed to fetch ${organizationTableName} by id`,
                e instanceof Error ? e : new Error(String(e)),
                {table: organizationTableName, id},
            );

            throw e;
        }
    }

    /**
     * Retrieves a single organization by its identifier.
     *
     * @param id - Identifier of the organization to retrieve.
     * @returns The organization if found, otherwise null.
     */
    public async findOne(id: Id): Promise<Organization | null> {
        this.logger.debug(`Finding one ${organizationTableName}`, {table: organizationTableName, id});

        try {
            const row = await this.db.getClient()(organizationTableName).where({id}).first();

            this.logger.debug(`Found one ${organizationTableName}`, {table: organizationTableName, id, found: !!row});

            return row ? persistentToOrganization(row as any) : null;
        } catch (e: unknown) {
            this.logger.error(
                `Failed to find one ${organizationTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: organizationTableName, id},
            );

            throw e;
        }
    }

    /**
     * Retrieves all organizations ordered by name.
     *
     * @param queries - Optional query filters (currently not applied).
     * @returns The paginated list of organizations.
     */
    public async find(queries: OrganizationQuery = {}): Promise<PaginatedResponse<Organization>> {
        this.logger.debug(`Finding ${organizationTableName}`, {table: organizationTableName, queries});

        try {
            const rows = await this.db.getClient()(organizationTableName).orderBy("name", "desc"),
                data = rows.map((row: any) => persistentToOrganization(row));

            this.logger.debug(`Found ${organizationTableName}`, {table: organizationTableName, count: data.length});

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
                `Failed to find ${organizationTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: organizationTableName, queries},
            );

            throw e;
        }
    }

    /**
     * Creates a new organization.
     *
     * @param value - Data used to create the organization.
     * @returns The created organization.
     * @throws {CreationFailureException} When the insert returns no row.
     */
    public async create(value: CreateOrganization): Promise<Organization> {
        this.logger.debug(`Creating ${organizationTableName}`, {table: organizationTableName, value});

        try {
            const [row] = await this.db.getClient()(organizationTableName)
                .insert(createOrganizationToPersistent(value, this.actingUser.getCurrentUserId()))
                .returning("*");

            if (!row) {
                this.logger.debug(`${organizationTableName} creation returned no row`, {
                    table: organizationTableName,
                    value
                });

                throw new CreationFailureException(organizationTableName);
            }

            this.logger.debug(`${organizationTableName} created`, {table: organizationTableName, id: row.id});

            return persistentToOrganization(row);
        } catch (e: unknown) {
            if (e instanceof CreationFailureException) {
                throw e;
            }

            this.logger.error(
                `Failed to create ${organizationTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: organizationTableName, value},
            );

            throw e;
        }
    }

    /**
     * Updates an existing organization by its identifier.
     *
     * @param id - Identifier of the organization to update.
     * @param value - New values to apply.
     * @returns The updated organization.
     * @throws {UpdateFailureException} When no organization matches the given id.
     */
    public async update(id: Id, value: UpdateOrganization): Promise<Organization> {
        this.logger.debug(`Updating ${organizationTableName}`, {table: organizationTableName, id, value});

        try {
            const [row] = await this.db.getClient()(organizationTableName)
                .where({id})
                .update(updateOrganizationToPersistent(value, this.actingUser.getCurrentUserId()))
                .returning("*");

            if (!row) {
                this.logger.debug(`${organizationTableName} not found for update`, {table: organizationTableName, id});

                throw new UpdateFailureException(organizationTableName, id);
            }

            this.logger.debug(`${organizationTableName} updated`, {table: organizationTableName, id});

            return persistentToOrganization(row);
        } catch (e: unknown) {
            if (e instanceof UpdateFailureException) {
                throw e;
            }

            this.logger.error(
                `Failed to update ${organizationTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: organizationTableName, id, value},
            );

            throw e;
        }
    }

    /**
     * Deletes an organization by its identifier.
     *
     * @param id - Identifier of the organization to delete.
     * @returns The deleted organization.
     * @throws {NotFoundException} When no organization matches the given id.
     * @throws {DeletionFailureException} When the deletion did not remove a row.
     */
    public async delete(id: Id): Promise<Organization> {
        this.logger.debug(`Deleting ${organizationTableName}`, {table: organizationTableName, id});

        try {
            const organizationToDeleted = await this.get(id),
                deleted = await this.db.getClient()(organizationTableName).where({id}).del();

            if (deleted !== 1) {
                this.logger.debug(`${organizationTableName} deletion removed no row`, {
                    table: organizationTableName,
                    id,
                    deleted
                });

                throw new DeletionFailureException(organizationTableName, id);
            }

            this.logger.debug(`${organizationTableName} deleted`, {table: organizationTableName, id});

            return organizationToDeleted;
        } catch (e: unknown) {
            if (e instanceof NotFoundException || e instanceof DeletionFailureException) {
                throw e;
            }

            this.logger.error(
                `Failed to delete ${organizationTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: organizationTableName, id},
            );

            throw e;
        }
    }
}
