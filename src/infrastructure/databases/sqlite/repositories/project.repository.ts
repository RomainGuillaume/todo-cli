import type {Id} from "../../../../core/data/id.type.js";
import type {PaginatedResponse} from "../../../../core/data/paginated-response.type.js";
import type {CreateProject} from "../../../../core/entities/project/create/create-project.entity.js";
import type {Project} from "../../../../core/entities/project/project.entity.js";
import type {ProjectQuery} from "../../../../core/entities/project/project.query.js";
import type {ProjectRepositoryPort} from "../../../../core/ports/repositories/project.repository.port.js";
import type {UpdateProject} from "../../../../core/entities/project/update/update-project.entity.js";
import type {User} from "../../../../core/entities/user/user.entity.js";
import type {ActingUserPort} from "../../../../core/ports/acting-user/acting-user.port.js";
import type {ILoggerPort} from "../../../../core/ports/logger/logger-port.interface.js";
import {NotFoundException} from "../../../../core/errors/resource/not-found.exception.js";
import {DeletionFailureException} from "../../../../core/errors/resource/deletion-failure.exception.js";
import {UpdateFailureException} from "../../../../core/errors/resource/update-failure.exception.js";
import {CreationFailureException} from "../../../../core/errors/resource/creation-failure.exception.js";
import type {IDbPort} from "../../../../core/ports/database/db-port.interface.js";
import {projectTableName} from "../models/project/project.model.js";
import {projectUserTableName} from "../models/project/project-user.model.js";
import {userTableName} from "../models/user/user.model.js";
import {persistentToUser} from "../adapters/user/user.adapter.js";
import {
    createProjectToPersistent,
    persistentToProject,
    updateProjectToPersistent,
} from "../adapters/project/project.adapter.js";

/**
 * Repository for projects backed by SQLite.
 *
 * All operations are logged through the injected logger so they can be
 * inspected when debugging the data access layer.
 *
 * @param logger - Logger used to debug repository operations.
 * @param db - Database port used to execute queries.
 */
export class ProjectRepository implements ProjectRepositoryPort {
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
     * Retrieves a project by its identifier.
     *
     * @param id - Identifier of the project to retrieve.
     * @returns The project if found.
     * @throws {NotFoundException} When no project matches the given id.
     */
    public async get(id: Id): Promise<Project> {
        this.logger.debug(`Fetching ${projectTableName} by id`, {table: projectTableName, id});

        try {
            const projectFounded = await this.findOne(id);

            if (!projectFounded) {
                this.logger.debug(`${projectTableName} not found`, {table: projectTableName, id});

                throw new NotFoundException(projectTableName, id);
            }
            this.logger.debug(`${projectTableName} fetched`, {table: projectTableName, id});

            return projectFounded;
        } catch (e: unknown) {
            if (e instanceof NotFoundException) {
                throw e;
            }

            this.logger.error(
                `Failed to fetch ${projectTableName} by id`,
                e instanceof Error ? e : new Error(String(e)),
                {table: projectTableName, id},
            );

            throw e;
        }
    }

    /**
     * Retrieves a single project by its identifier.
     *
     * @param id - Identifier of the project to retrieve.
     * @returns The project if found, otherwise null.
     */
    public async findOne(id: Id): Promise<Project | null> {
        this.logger.debug(`Finding one ${projectTableName}`, {table: projectTableName, id});

        try {
            const row = await this.db.getClient()(projectTableName).where({id}).first();

            this.logger.debug(`Found one ${projectTableName}`, {table: projectTableName, id, found: !!row});

            return row ? persistentToProject(row as any) : null;
        } catch (e: unknown) {
            this.logger.error(
                `Failed to find one ${projectTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: projectTableName, id},
            );

            throw e;
        }
    }

    /**
     * Retrieves all projects ordered by name.
     *
     * @param queries - Optional query filters (currently not applied).
     * @returns The paginated list of projects.
     */
    public async find(queries: ProjectQuery = {}): Promise<PaginatedResponse<Project>> {
        this.logger.debug(`Finding ${projectTableName}`, {table: projectTableName, queries});

        try {
            const rows = await this.db.getClient()(projectTableName).orderBy("name", "desc"),
                data = rows.map((row: any) => persistentToProject(row));

            this.logger.debug(`Found ${projectTableName}`, {table: projectTableName, count: data.length});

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
                `Failed to find ${projectTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: projectTableName, queries},
            );

            throw e;
        }
    }

    /**
     * Creates a new project.
     *
     * @param value - Data used to create the project.
     * @returns The created project.
     * @throws {CreationFailureException} When the insert returns no row.
     */
    public async create(value: CreateProject): Promise<Project> {
        this.logger.debug(`Creating ${projectTableName}`, {table: projectTableName, value});

        try {
            const [row] = await this.db.getClient()(projectTableName)
                .insert(createProjectToPersistent(value, this.actingUser.getCurrentUserId()))
                .returning("*");

            if (!row) {
                this.logger.debug(`${projectTableName} creation returned no row`, {
                    table: projectTableName,
                    value
                });

                throw new CreationFailureException(projectTableName);
            }

            this.logger.debug(`${projectTableName} created`, {table: projectTableName, id: row.id});

            return persistentToProject(row);
        } catch (e: unknown) {
            if (e instanceof CreationFailureException) {
                throw e;
            }

            this.logger.error(
                `Failed to create ${projectTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: projectTableName, value},
            );

            throw e;
        }
    }

    /**
     * Updates an existing project by its identifier.
     *
     * @param id - Identifier of the project to update.
     * @param value - New values to apply.
     * @returns The updated project.
     * @throws {UpdateFailureException} When no project matches the given id.
     */
    public async update(id: Id, value: UpdateProject): Promise<Project> {
        this.logger.debug(`Updating ${projectTableName}`, {table: projectTableName, id, value});

        try {
            const [row] = await this.db.getClient()(projectTableName)
                .where({id})
                .update(updateProjectToPersistent(value, this.actingUser.getCurrentUserId()))
                .returning("*");

            if (!row) {
                this.logger.debug(`${projectTableName} not found for update`, {table: projectTableName, id});

                throw new UpdateFailureException(projectTableName, id);
            }

            this.logger.debug(`${projectTableName} updated`, {table: projectTableName, id});

            return persistentToProject(row);
        } catch (e: unknown) {
            if (e instanceof UpdateFailureException) {
                throw e;
            }

            this.logger.error(
                `Failed to update ${projectTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: projectTableName, id, value},
            );

            throw e;
        }
    }

    /**
     * Deletes a project by its identifier.
     *
     * @param id - Identifier of the project to delete.
     * @returns The deleted project.
     * @throws {NotFoundException} When no project matches the given id.
     * @throws {DeletionFailureException} When the deletion did not remove a row.
     */
    public async delete(id: Id): Promise<Project> {
        this.logger.debug(`Deleting ${projectTableName}`, {table: projectTableName, id});

        try {
            const projectToDeleted = await this.get(id),
                deleted = await this.db.getClient()(projectTableName).where({id}).del();

            if (deleted !== 1) {
                this.logger.debug(`${projectTableName} deletion removed no row`, {
                    table: projectTableName,
                    id,
                    deleted
                });

                throw new DeletionFailureException(projectTableName, id);
            }

            this.logger.debug(`${projectTableName} deleted`, {table: projectTableName, id});

            return projectToDeleted;
        } catch (e: unknown) {
            if (e instanceof NotFoundException || e instanceof DeletionFailureException) {
                throw e;
            }

            this.logger.error(
                `Failed to delete ${projectTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: projectTableName, id},
            );

            throw e;
        }
    }

    /**
     * Authorizes a user to work on a project.
     *
     * @param projectId - Identifier of the project.
     * @param userId - Identifier of the user to authorize.
     */
    public async addUser(projectId: Id, userId: Id): Promise<void> {
        this.logger.debug(`Adding user to ${projectUserTableName}`, {
            table: projectUserTableName,
            projectId,
            userId
        });

        try {
            await this.db.getClient()(projectUserTableName).insert({project_id: projectId, user_id: userId});

            this.logger.debug(`User added to ${projectUserTableName}`, {
                table: projectUserTableName,
                projectId,
                userId
            });
        } catch (e: unknown) {
            this.logger.error(
                `Failed to add user to ${projectUserTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: projectUserTableName, projectId, userId},
            );

            throw e;
        }
    }

    /**
     * Revokes a user's authorization on a project.
     *
     * @param projectId - Identifier of the project.
     * @param userId - Identifier of the user to revoke.
     */
    public async removeUser(projectId: Id, userId: Id): Promise<void> {
        this.logger.debug(`Removing user from ${projectUserTableName}`, {
            table: projectUserTableName,
            projectId,
            userId
        });

        try {
            await this.db.getClient()(projectUserTableName)
                .where({project_id: projectId, user_id: userId})
                .del();

            this.logger.debug(`User removed from ${projectUserTableName}`, {
                table: projectUserTableName,
                projectId,
                userId
            });
        } catch (e: unknown) {
            this.logger.error(
                `Failed to remove user from ${projectUserTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: projectUserTableName, projectId, userId},
            );

            throw e;
        }
    }

    /**
     * Lists the users authorized to work on a project.
     *
     * @param projectId - Identifier of the project.
     * @returns The users authorized on the project.
     */
    public async listUsers(projectId: Id): Promise<User[]> {
        this.logger.debug(`Listing users of ${projectTableName}`, {table: projectUserTableName, projectId});

        try {
            const rows = await this.db.getClient()(projectUserTableName)
                    .join(userTableName, `${userTableName}.id`, `${projectUserTableName}.user_id`)
                    .where(`${projectUserTableName}.project_id`, projectId)
                    .select(`${userTableName}.*`),
                data = rows.map((row: any) => persistentToUser(row));

            this.logger.debug(`Listed users of ${projectTableName}`, {
                table: projectUserTableName,
                projectId,
                count: data.length
            });

            return data;
        } catch (e: unknown) {
            this.logger.error(
                `Failed to list users of ${projectTableName}`,
                e instanceof Error ? e : new Error(String(e)),
                {table: projectUserTableName, projectId},
            );

            throw e;
        }
    }
}
