import type {Id} from "../../../../core/data/id.type.js";
import type {PaginatedResponse} from "../../../../core/data/paginated-response.type.js";
import type {CreateTicket} from "../../../../core/entities/ticket/create/create-ticket.entity.js";
import type {Ticket} from "../../../../core/entities/ticket/ticket.entity.js";
import type {TicketQuery} from "../../../../core/entities/ticket/ticket.query.js";
import type {TicketRepositoryPort} from "../../../../core/ports/repositories/ticket.repository.port.js";
import type {UpdateTicket} from "../../../../core/entities/ticket/update/update-ticket.entity.js";
import type {TicketRelation} from "../../../../core/entities/ticket/relation/ticket-relation.type.js";
import type {ActingUserPort} from "../../../../core/ports/acting-user/acting-user.port.js";
import type {ILoggerPort} from "../../../../core/ports/logger/logger-port.interface.js";
import {NotFoundException} from "../../../../core/errors/resource/not-found.exception.js";
import {DeletionFailureException} from "../../../../core/errors/resource/deletion-failure.exception.js";
import {UpdateFailureException} from "../../../../core/errors/resource/update-failure.exception.js";
import {CreationFailureException} from "../../../../core/errors/resource/creation-failure.exception.js";
import {ScopeMismatchException} from "../../../../core/errors/validation/scope-mismatch.exception.js";
import type {IDbPort} from "../../../../core/ports/database/db-port.interface.js";
import {ticketTableName} from "../models/ticket/ticket.model.js";
import {ticketRelationTableName} from "../models/ticket/ticket-relation.model.js";
import {projectTableName} from "../models/project/project.model.js";
import {ticketTypeTableName} from "../models/ticket-type/ticket-type.model.js";
import {statusTableName} from "../models/status/status.model.js";
import {
    createTicketToPersistent,
    persistentToTicket,
    updateTicketToPersistent,
} from "../adapters/ticket/ticket.adapter.js";

type ScopedRow = {organization_id: number | null; project_id: number | null};
type ProjectRow = {id: number; organization_id: number};

/**
 * Checks whether a row scoped to an organization or a project (ticket
 * type, status) belongs to the same scope as a given project.
 * @param scoped - The organization/project rattachment to check.
 * @param project - The project the ticket belongs to.
 * @returns Whether the scoped row can be used by that project.
 */
function matchesProjectScope(scoped: ScopedRow, project: ProjectRow): boolean {
    if (scoped.project_id !== null) {
        return scoped.project_id === project.id;
    }

    return scoped.organization_id === project.organization_id;
}

/**
 * Repository for tickets backed by SQLite.
 *
 * All operations are logged through the injected logger so they can be
 * inspected when debugging the data access layer.
 *
 * @param logger - Logger used to debug repository operations.
 * @param db - Database port used to execute queries.
 */
export class TicketRepository implements TicketRepositoryPort {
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
     * Retrieves a ticket by its identifier.
     *
     * @param id - Identifier of the ticket to retrieve.
     * @returns The ticket if found.
     * @throws {NotFoundException} When no ticket matches the given id.
     */
    public async get(id: Id): Promise<Ticket> {
        this.logger.debug(`Fetching ${ticketTableName} by id`, {table: ticketTableName, id});

        try {
            const ticketFounded = await this.findOne(id);

            if (!ticketFounded) {
                this.logger.debug(`${ticketTableName} not found`, {table: ticketTableName, id});

                throw new NotFoundException(ticketTableName, id);
            }
            this.logger.debug(`${ticketTableName} fetched`, {table: ticketTableName, id});

            return ticketFounded;
        } catch (e: unknown) {
            if (e instanceof NotFoundException) {
                throw e;
            }

            this.logger.error(
                `Failed to fetch ${ticketTableName} by id`,
                e instanceof Error ? e : new Error(String(e)),
                {table: ticketTableName, id},
            );

            throw e;
        }
    }

    /**
     * Retrieves a single ticket by its identifier.
     *
     * @param id - Identifier of the ticket to retrieve.
     * @returns The ticket if found, otherwise null.
     */
    public async findOne(id: Id): Promise<Ticket | null> {
        this.logger.debug(`Finding one ${ticketTableName}`, {table: ticketTableName, id});

        try {
            const row = await this.db.getClient()(ticketTableName).where({id}).first();

            this.logger.debug(`Found one ${ticketTableName}`, {table: ticketTableName, id, found: !!row});

            return row ? persistentToTicket(row as any) : null;
        } catch (e: unknown) {
            this.logger.error(
                `Failed to find one ${ticketTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: ticketTableName, id},
            );

            throw e;
        }
    }

    /**
     * Retrieves all tickets ordered by creation date.
     *
     * @param queries - Optional query filters (currently not applied).
     * @returns The paginated list of tickets.
     */
    public async find(queries: TicketQuery = {}): Promise<PaginatedResponse<Ticket>> {
        this.logger.debug(`Finding ${ticketTableName}`, {table: ticketTableName, queries});

        try {
            const rows = await this.db.getClient()(ticketTableName).orderBy("created_at", "desc"),
                data = rows.map((row: any) => persistentToTicket(row));

            this.logger.debug(`Found ${ticketTableName}`, {table: ticketTableName, count: data.length});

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
                `Failed to find ${ticketTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: ticketTableName, queries},
            );

            throw e;
        }
    }

    /**
     * Creates a new ticket, after checking that its type and status belong
     * to the same organization/project scope as its project (ADR-0003).
     *
     * @param value - Data used to create the ticket.
     * @returns The created ticket.
     * @throws {NotFoundException} When the project, type or status does not exist.
     * @throws {ScopeMismatchException} When the type or status belongs to another scope.
     * @throws {CreationFailureException} When the insert returns no row.
     */
    public async create(value: CreateTicket): Promise<Ticket> {
        this.logger.debug(`Creating ${ticketTableName}`, {table: ticketTableName, value});

        try {
            await this._assertSameScope(value.projectId, value.ticketTypeId, value.statusId);

            const [row] = await this.db.getClient()(ticketTableName)
                .insert(createTicketToPersistent(value, this.actingUser.getCurrentUserId()))
                .returning("*");

            if (!row) {
                this.logger.debug(`${ticketTableName} creation returned no row`, {
                    table: ticketTableName,
                    value
                });

                throw new CreationFailureException(ticketTableName);
            }

            this.logger.debug(`${ticketTableName} created`, {table: ticketTableName, id: row.id});

            return persistentToTicket(row);
        } catch (e: unknown) {
            if (e instanceof CreationFailureException || e instanceof NotFoundException || e instanceof ScopeMismatchException) {
                throw e;
            }

            this.logger.error(
                `Failed to create ${ticketTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: ticketTableName, value},
            );

            throw e;
        }
    }

    /**
     * Updates an existing ticket by its identifier. Only `statusId`,
     * `title`, `content` and `fields` can be changed; the project and the
     * type of a ticket never change after creation.
     *
     * @param id - Identifier of the ticket to update.
     * @param value - New values to apply.
     * @returns The updated ticket.
     * @throws {ScopeMismatchException} When the new status belongs to another scope.
     * @throws {UpdateFailureException} When no ticket matches the given id.
     */
    public async update(id: Id, value: UpdateTicket): Promise<Ticket> {
        this.logger.debug(`Updating ${ticketTableName}`, {table: ticketTableName, id, value});

        try {
            const current = await this.get(id);

            if (value.statusId !== undefined) {
                await this._assertSameScope(current.projectId, current.ticketTypeId, value.statusId);
            }

            const [row] = await this.db.getClient()(ticketTableName)
                .where({id})
                .update(updateTicketToPersistent(value, current, this.actingUser.getCurrentUserId()))
                .returning("*");

            if (!row) {
                this.logger.debug(`${ticketTableName} not found for update`, {table: ticketTableName, id});

                throw new UpdateFailureException(ticketTableName, id);
            }

            this.logger.debug(`${ticketTableName} updated`, {table: ticketTableName, id});

            return persistentToTicket(row);
        } catch (e: unknown) {
            if (e instanceof UpdateFailureException || e instanceof NotFoundException || e instanceof ScopeMismatchException) {
                throw e;
            }

            this.logger.error(
                `Failed to update ${ticketTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: ticketTableName, id, value},
            );

            throw e;
        }
    }

    /**
     * Deletes a ticket by its identifier.
     *
     * @param id - Identifier of the ticket to delete.
     * @returns The deleted ticket.
     * @throws {NotFoundException} When no ticket matches the given id.
     * @throws {DeletionFailureException} When the deletion did not remove a row.
     */
    public async delete(id: Id): Promise<Ticket> {
        this.logger.debug(`Deleting ${ticketTableName}`, {table: ticketTableName, id});

        try {
            const ticketToDeleted = await this.get(id),
                deleted = await this.db.getClient()(ticketTableName).where({id}).del();

            if (deleted !== 1) {
                this.logger.debug(`${ticketTableName} deletion removed no row`, {
                    table: ticketTableName,
                    id,
                    deleted
                });

                throw new DeletionFailureException(ticketTableName, id);
            }

            this.logger.debug(`${ticketTableName} deleted`, {table: ticketTableName, id});

            return ticketToDeleted;
        } catch (e: unknown) {
            if (e instanceof NotFoundException || e instanceof DeletionFailureException) {
                throw e;
            }

            this.logger.error(
                `Failed to delete ${ticketTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: ticketTableName, id},
            );

            throw e;
        }
    }

    /**
     * Links a ticket as the relation target of another, under a named
     * relation (e.g. a "UserStory" relation between an Epic and its
     * stories).
     *
     * @param parentTicketId - Identifier of the parent ticket.
     * @param childTicketId - Identifier of the related ticket.
     * @param relationName - Name of the relation.
     */
    public async addRelation(parentTicketId: Id, childTicketId: Id, relationName: string): Promise<void> {
        this.logger.debug(`Adding relation to ${ticketRelationTableName}`, {
            table: ticketRelationTableName,
            parentTicketId,
            childTicketId,
            relationName,
        });

        try {
            await this.db.getClient()(ticketRelationTableName).insert({
                parent_ticket_id: parentTicketId,
                child_ticket_id: childTicketId,
                relation_name: relationName,
            });
        } catch (e: unknown) {
            this.logger.error(
                `Failed to add relation to ${ticketRelationTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: ticketRelationTableName, parentTicketId, childTicketId, relationName},
            );

            throw e;
        }
    }

    /**
     * Removes a ticket relation.
     *
     * @param parentTicketId - Identifier of the parent ticket.
     * @param childTicketId - Identifier of the related ticket.
     * @param relationName - Name of the relation.
     */
    public async removeRelation(parentTicketId: Id, childTicketId: Id, relationName: string): Promise<void> {
        this.logger.debug(`Removing relation from ${ticketRelationTableName}`, {
            table: ticketRelationTableName,
            parentTicketId,
            childTicketId,
            relationName,
        });

        try {
            await this.db.getClient()(ticketRelationTableName)
                .where({
                    parent_ticket_id: parentTicketId,
                    child_ticket_id: childTicketId,
                    relation_name: relationName,
                })
                .del();
        } catch (e: unknown) {
            this.logger.error(
                `Failed to remove relation from ${ticketRelationTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: ticketRelationTableName, parentTicketId, childTicketId, relationName},
            );

            throw e;
        }
    }

    /**
     * Lists the relations of a ticket, grouped with their relation name.
     *
     * @param parentTicketId - Identifier of the parent ticket.
     * @returns The related tickets, each with the name of their relation to the parent.
     */
    public async listRelations(parentTicketId: Id): Promise<TicketRelation[]> {
        this.logger.debug(`Listing relations of ${ticketTableName}`, {table: ticketRelationTableName, parentTicketId});

        try {
            const rows = await this.db.getClient()(ticketRelationTableName)
                .join(ticketTableName, `${ticketTableName}.id`, `${ticketRelationTableName}.child_ticket_id`)
                .where(`${ticketRelationTableName}.parent_ticket_id`, parentTicketId)
                .select(`${ticketTableName}.*`, `${ticketRelationTableName}.relation_name as relation_name`);

            const data = rows.map((row: any) => ({
                relationName: row.relation_name as string,
                ticket: persistentToTicket(row),
            }));

            this.logger.debug(`Listed relations of ${ticketTableName}`, {
                table: ticketRelationTableName,
                parentTicketId,
                count: data.length,
            });

            return data;
        } catch (e: unknown) {
            this.logger.error(
                `Failed to list relations of ${ticketTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: ticketRelationTableName, parentTicketId},
            );

            throw e;
        }
    }

    /**
     * Asserts that a ticket type and a status belong to the same
     * organization/project scope as a project (ADR-0003).
     * @param projectId - Identifier of the ticket's project.
     * @param ticketTypeId - Identifier of the ticket's type.
     * @param statusId - Identifier of the ticket's status.
     * @throws {NotFoundException} When the project, type or status does not exist.
     * @throws {ScopeMismatchException} When the type or status belongs to another scope.
     */
    private async _assertSameScope(projectId: Id, ticketTypeId: Id, statusId: Id): Promise<void> {
        const client = this.db.getClient();

        const project: ProjectRow | undefined = await client(projectTableName).where({id: projectId}).first();
        if (!project) {
            throw new NotFoundException(projectTableName, projectId);
        }

        const ticketType: ScopedRow | undefined = await client(ticketTypeTableName).where({id: ticketTypeId}).first();
        if (!ticketType) {
            throw new NotFoundException(ticketTypeTableName, ticketTypeId);
        }

        const status: ScopedRow | undefined = await client(statusTableName).where({id: statusId}).first();
        if (!status) {
            throw new NotFoundException(statusTableName, statusId);
        }

        if (!matchesProjectScope(ticketType, project)) {
            throw new ScopeMismatchException(ticketTypeTableName);
        }

        if (!matchesProjectScope(status, project)) {
            throw new ScopeMismatchException(statusTableName);
        }
    }
}
