import {describe, it, expect, vi, beforeEach, afterEach} from "vitest";
import {ProjectRepository} from "./project.repository.js";
import {OrganizationRepository} from "./organization.repository.js";
import {UserRepository} from "./user.repository.js";
import type {IDbPort} from "../../../../core/ports/database/db-port.interface.js";
import type {ILoggerPort} from "../../../../core/ports/logger/logger-port.interface.js";
import {DbClientType} from "../../../../core/ports/database/db-client-type.enum.js";
import type {Project} from "../../../../core/entities/project/project.entity.js";
import type {CreateProject} from "../../../../core/entities/project/create/create-project.entity.js";
import type {UpdateProject} from "../../../../core/entities/project/update/update-project.entity.js";
import {NotFoundException} from "../../../../core/errors/resource/not-found.exception.js";
import {CreationFailureException} from "../../../../core/errors/resource/creation-failure.exception.js";
import {UpdateFailureException} from "../../../../core/errors/resource/update-failure.exception.js";
import {DeletionFailureException} from "../../../../core/errors/resource/deletion-failure.exception.js";
import {projectTableName} from "../models/project/project.model.js";
import type {ProjectModel} from "../models/project/project.model.js";
import {projectUserTableName} from "../models/project/project-user.model.js";
import {DbSqliteClient} from "../db-sqlite-client.js";
import {Logger} from "../../../adapters/logger/logger.js";
import type {ActingUserPort} from "../../../../core/ports/acting-user/acting-user.port.js";

const actingUser: ActingUserPort = {getCurrentUserId: () => null};

const now = "2026-01-01T00:00:00.000Z";

const modelRow = (overrides: Partial<ProjectModel> = {}): ProjectModel => ({
    id: 1,
    organization_id: 1,
    name: "name",
    slug: "name",
    created_at: now,
    updated_at: now,
    ...overrides,
});

const expectedProject: Project = {
    id: 1,
    organizationId: 1,
    name: "name",
    slug: "name",
    createdAt: new Date(now),
    updatedAt: new Date(now),
    createdByUserId: null,
    updatedByUserId: null,
};

type Qb = {
    where: ReturnType<typeof vi.fn>;
    first: ReturnType<typeof vi.fn>;
    insert: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    returning: ReturnType<typeof vi.fn>;
    orderBy: ReturnType<typeof vi.fn>;
    del: ReturnType<typeof vi.fn>;
    join: ReturnType<typeof vi.fn>;
    select: ReturnType<typeof vi.fn>;
};

const makeMockDb = () => {
    const qb = {
        where: vi.fn().mockReturnThis(),
        first: vi.fn(),
        insert: vi.fn().mockReturnThis(),
        update: vi.fn().mockReturnThis(),
        returning: vi.fn(),
        orderBy: vi.fn(),
        del: vi.fn(),
        join: vi.fn().mockReturnThis(),
        select: vi.fn(),
    } as unknown as Qb & Record<string, any>;

    const client = vi.fn().mockReturnValue(qb);

    const db = {
        clientType: DbClientType.Sqlite,
        isReady: true,
        getClient: vi.fn().mockReturnValue(client),
        ensureReady: vi.fn().mockResolvedValue(undefined),
        destroy: vi.fn().mockResolvedValue(undefined),
    } as unknown as IDbPort;

    return {db, qb, client};
};

const makeMockLogger = (): ILoggerPort =>
    ({
        debug: vi.fn(),
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn(),
        critical: vi.fn(),
        withContext: vi.fn().mockReturnThis(),
    } as unknown as ILoggerPort);

describe("ProjectRepository", () => {
    let logger: ILoggerPort;

    beforeEach(() => {
        logger = makeMockLogger();
    });

    describe("get", () => {
        it("returns the project and logs the fetch", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());

            const repository = new ProjectRepository(logger, db, actingUser);
            const result = await repository.get(1);

            expect(result).toEqual(expectedProject);
            expect(qb.first).toHaveBeenCalled();
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Fetching ${projectTableName} by id`),
                expect.objectContaining({table: projectTableName, id: 1}),
            );
        });

        it("throws NotFoundException when not found", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(undefined);

            const repository = new ProjectRepository(logger, db, actingUser);

            await expect(repository.get(1)).rejects.toThrow(NotFoundException);
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`${projectTableName} not found`),
                expect.objectContaining({table: projectTableName, id: 1}),
            );
        });

        it("logs the error and re-throws on database failure", async () => {
            const {db, qb} = makeMockDb();
            const error = new Error("db down");
            qb.first.mockRejectedValue(error);

            const repository = new ProjectRepository(logger, db, actingUser);

            await expect(repository.get(1)).rejects.toThrow(error);
            expect(logger.error).toHaveBeenCalledWith(
                expect.stringContaining(`Failed to fetch ${projectTableName} by id`),
                error,
                expect.objectContaining({table: projectTableName, id: 1}),
            );
        });
    });

    describe("findOne", () => {
        it("returns the mapped project", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());

            const repository = new ProjectRepository(logger, db, actingUser);
            const result = await repository.findOne(1);

            expect(result).toEqual(expectedProject);
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Finding one ${projectTableName}`),
                expect.objectContaining({table: projectTableName, id: 1}),
            );
        });

        it("returns null when no row exists", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(undefined);

            const repository = new ProjectRepository(logger, db, actingUser);
            const result = await repository.findOne(1);

            expect(result).toBeNull();
        });
    });

    describe("find", () => {
        it("returns all projects ordered by name and logs the count", async () => {
            const {db, qb} = makeMockDb();
            qb.orderBy.mockResolvedValue([modelRow(), modelRow({id: 2})]);

            const repository = new ProjectRepository(logger, db, actingUser);
            const result = await repository.find();

            expect(result.data).toHaveLength(2);
            expect(qb.orderBy).toHaveBeenCalledWith("name", "desc");
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Finding ${projectTableName}`),
                expect.objectContaining({table: projectTableName}),
            );
        });
    });

    describe("create", () => {
        it("creates and returns the project", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([modelRow()]);

            const repository = new ProjectRepository(logger, db, actingUser);
            const input: CreateProject = {organizationId: 1, name: "name"};
            const result = await repository.create(input);

            expect(result).toEqual(expectedProject);
            expect(qb.insert).toHaveBeenCalled();
            expect(qb.returning).toHaveBeenCalledWith("*");
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Creating ${projectTableName}`),
                expect.objectContaining({table: projectTableName}),
            );
        });

        it("throws CreationFailureException when no row is returned", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([]);

            const repository = new ProjectRepository(logger, db, actingUser);
            const input: CreateProject = {organizationId: 1, name: "name"};

            await expect(repository.create(input)).rejects.toThrow(CreationFailureException);
        });

        it("logs the error and re-throws on database failure", async () => {
            const {db, qb} = makeMockDb();
            const error = new Error("insert failed");
            qb.returning.mockRejectedValue(error);

            const repository = new ProjectRepository(logger, db, actingUser);
            const input: CreateProject = {organizationId: 1, name: "name"};

            await expect(repository.create(input)).rejects.toThrow(error);
            expect(logger.error).toHaveBeenCalledWith(
                expect.stringContaining(`Failed to create ${projectTableName}`),
                error,
                expect.objectContaining({table: projectTableName}),
            );
        });
    });

    describe("update", () => {
        it("updates and returns the project", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([modelRow()]);

            const repository = new ProjectRepository(logger, db, actingUser);
            const input: UpdateProject = {name: "name"};
            const result = await repository.update(1, input);

            expect(result).toEqual(expectedProject);
            expect(qb.update).toHaveBeenCalled();
            expect(qb.returning).toHaveBeenCalledWith("*");
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Updating ${projectTableName}`),
                expect.objectContaining({table: projectTableName, id: 1}),
            );
        });

        it("throws UpdateFailureException when no row is updated", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([]);

            const repository = new ProjectRepository(logger, db, actingUser);
            const input: UpdateProject = {name: "name"};

            await expect(repository.update(1, input)).rejects.toThrow(UpdateFailureException);
        });
    });

    describe("delete", () => {
        it("deletes and returns the project", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());
            qb.del.mockResolvedValue(1);

            const repository = new ProjectRepository(logger, db, actingUser);
            const result = await repository.delete(1);

            expect(result).toEqual(expectedProject);
            expect(qb.del).toHaveBeenCalled();
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Deleting ${projectTableName}`),
                expect.objectContaining({table: projectTableName, id: 1}),
            );
        });

        it("throws DeletionFailureException when no row is deleted", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());
            qb.del.mockResolvedValue(0);

            const repository = new ProjectRepository(logger, db, actingUser);

            await expect(repository.delete(1)).rejects.toThrow(DeletionFailureException);
        });

        it("throws NotFoundException when the project does not exist", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(undefined);

            const repository = new ProjectRepository(logger, db, actingUser);

            await expect(repository.delete(1)).rejects.toThrow(NotFoundException);
        });
    });

    describe("addUser", () => {
        it("inserts the project/user pair", async () => {
            const {db, qb} = makeMockDb();

            const repository = new ProjectRepository(logger, db, actingUser);
            await repository.addUser(1, 2);

            expect(qb.insert).toHaveBeenCalledWith({project_id: 1, user_id: 2});
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Adding user to ${projectUserTableName}`),
                expect.objectContaining({table: projectUserTableName, projectId: 1, userId: 2}),
            );
        });

        it("logs the error and re-throws on database failure", async () => {
            const {db, qb} = makeMockDb();
            const error = new Error("insert failed");
            qb.insert.mockRejectedValue(error);

            const repository = new ProjectRepository(logger, db, actingUser);

            await expect(repository.addUser(1, 2)).rejects.toThrow(error);
            expect(logger.error).toHaveBeenCalledWith(
                expect.stringContaining(`Failed to add user to ${projectUserTableName}`),
                error,
                expect.objectContaining({table: projectUserTableName, projectId: 1, userId: 2}),
            );
        });
    });

    describe("removeUser", () => {
        it("deletes the project/user pair", async () => {
            const {db, qb} = makeMockDb();
            qb.del.mockResolvedValue(1);

            const repository = new ProjectRepository(logger, db, actingUser);
            await repository.removeUser(1, 2);

            expect(qb.where).toHaveBeenCalledWith({project_id: 1, user_id: 2});
            expect(qb.del).toHaveBeenCalled();
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Removing user from ${projectUserTableName}`),
                expect.objectContaining({table: projectUserTableName, projectId: 1, userId: 2}),
            );
        });

        it("logs the error and re-throws on database failure", async () => {
            const {db, qb} = makeMockDb();
            const error = new Error("delete failed");
            qb.del.mockRejectedValue(error);

            const repository = new ProjectRepository(logger, db, actingUser);

            await expect(repository.removeUser(1, 2)).rejects.toThrow(error);
            expect(logger.error).toHaveBeenCalledWith(
                expect.stringContaining(`Failed to remove user from ${projectUserTableName}`),
                error,
                expect.objectContaining({table: projectUserTableName, projectId: 1, userId: 2}),
            );
        });
    });

    describe("listUsers", () => {
        it("returns the users authorized on the project", async () => {
            const {db, qb} = makeMockDb();
            qb.select.mockResolvedValue([
                {id: 2, organization_id: 1, name: "Ada", created_at: now, updated_at: now},
            ]);

            const repository = new ProjectRepository(logger, db, actingUser);
            const result = await repository.listUsers(1);

            expect(result).toEqual([
                {id: 2, organizationId: 1, name: "Ada", createdAt: new Date(now), updatedAt: new Date(now), createdByUserId: null, updatedByUserId: null},
            ]);
            expect(qb.join).toHaveBeenCalled();
            expect(qb.where).toHaveBeenCalledWith("project_user.project_id", 1);
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Listing users of ${projectTableName}`),
                expect.objectContaining({table: projectUserTableName, projectId: 1}),
            );
        });

        it("logs the error and re-throws on database failure", async () => {
            const {db, qb} = makeMockDb();
            const error = new Error("select failed");
            qb.select.mockRejectedValue(error);

            const repository = new ProjectRepository(logger, db, actingUser);

            await expect(repository.listUsers(1)).rejects.toThrow(error);
            expect(logger.error).toHaveBeenCalledWith(
                expect.stringContaining(`Failed to list users of ${projectTableName}`),
                error,
                expect.objectContaining({table: projectUserTableName, projectId: 1}),
            );
        });
    });

    describe("organization foreign key and slug uniqueness (SQLite integration)", () => {
        let db: DbSqliteClient;

        beforeEach(async () => {
            db = new DbSqliteClient(new Logger("test"), {connection: {filename: ":memory:"}});
            await db.ensureReady();
        });

        afterEach(async () => {
            await db.destroy();
        });

        it("audits the acting user on create and only rewrites updatedByUserId on update", async () => {
        const seed = await new OrganizationRepository(logger, db, actingUser).create({name: "Seed"}),
            users = new UserRepository(logger, db, actingUser),
            author = await users.create({organizationId: seed.id, name: "Alice"}),
            editor = await users.create({organizationId: seed.id, name: "Bob"});
        let currentUserId: number | null = author.id;
        const acting = {getCurrentUserId: () => currentUserId};
        const repository = new ProjectRepository(logger, db, acting);
        const created = await repository.create({organizationId: seed.id, name: "Web"});
        expect(created.createdByUserId).toBe(author.id);
        expect(created.updatedByUserId).toBe(author.id);

        currentUserId = editor.id;
        const updated = await repository.update(created.id, {name: "Website"});
        expect(updated.createdByUserId).toBe(author.id);
        expect(updated.updatedByUserId).toBe(editor.id);
        });

        it("leaves the audit columns null when nobody is identified", async () => {
            const seed = await new OrganizationRepository(logger, db, actingUser).create({name: "Seed"});
        const created = await new ProjectRepository(logger, db, actingUser).create({organizationId: seed.id, name: "Web"});
        expect(created.createdByUserId).toBeNull();
        expect(created.updatedByUserId).toBeNull();
        });

        it("rejects creating a project with a non-existent organization", async () => {
            const repository = new ProjectRepository(logger, db, actingUser);

            await expect(repository.create({organizationId: 999, name: "Website"})).rejects.toThrow(
                /FOREIGN KEY constraint failed/,
            );
        });

        it("rejects two projects sharing the same slug within the same organization", async () => {
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organization = await organizationRepository.create({name: "Acme"}),
                repository = new ProjectRepository(logger, db, actingUser);

            await repository.create({organizationId: organization.id, name: "Website"});

            await expect(
                repository.create({organizationId: organization.id, name: "Website"}),
            ).rejects.toThrow(/UNIQUE constraint failed/);
        });

        it("allows two projects sharing the same slug in different organizations", async () => {
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organizationA = await organizationRepository.create({name: "Acme"}),
                organizationB = await organizationRepository.create({name: "Globex"}),
                repository = new ProjectRepository(logger, db, actingUser);

            const projectA = await repository.create({organizationId: organizationA.id, name: "Website"}),
                projectB = await repository.create({organizationId: organizationB.id, name: "Website"});

            expect(projectA.slug).toBe("website");
            expect(projectB.slug).toBe("website");
        });

        it("creates, lists, reads, updates and deletes a project attached to an existing organization", async () => {
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organization = await organizationRepository.create({name: "Acme"}),
                repository = new ProjectRepository(logger, db, actingUser);

            const created = await repository.create({organizationId: organization.id, name: "Website"});
            expect(created.organizationId).toBe(organization.id);
            expect(created.slug).toBe("website");

            const found = await repository.get(created.id);
            expect(found).toEqual(created);

            const listed = await repository.find();
            expect(listed.data).toHaveLength(1);

            const updated = await repository.update(created.id, {name: "Website Renamed"});
            expect(updated.slug).toBe("website-renamed");

            const deleted = await repository.delete(created.id);
            expect(deleted.id).toBe(created.id);

            await expect(repository.get(created.id)).rejects.toThrow(NotFoundException);
        });

        it("deletes a project when its organization is deleted (ON DELETE CASCADE)", async () => {
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organization = await organizationRepository.create({name: "Acme"}),
                repository = new ProjectRepository(logger, db, actingUser);

            const created = await repository.create({organizationId: organization.id, name: "Website"});

            await organizationRepository.delete(organization.id);

            await expect(repository.get(created.id)).rejects.toThrow(NotFoundException);
        });
    });

    describe("project_user (SQLite integration)", () => {
        let db: DbSqliteClient;

        beforeEach(async () => {
            db = new DbSqliteClient(new Logger("test"), {connection: {filename: ":memory:"}});
            await db.ensureReady();
        });

        afterEach(async () => {
            await db.destroy();
        });

        it("authorizes, lists and revokes users on a project", async () => {
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organization = await organizationRepository.create({name: "Acme"}),
                userRepository = new UserRepository(logger, db, actingUser),
                user = await userRepository.create({organizationId: organization.id, name: "Ada"}),
                repository = new ProjectRepository(logger, db, actingUser),
                project = await repository.create({organizationId: organization.id, name: "Website"});

            await repository.addUser(project.id, user.id);

            const listed = await repository.listUsers(project.id);
            expect(listed).toEqual([user]);

            await repository.removeUser(project.id, user.id);

            expect(await repository.listUsers(project.id)).toHaveLength(0);
        });

        it("rejects authorizing a non-existent user on a project", async () => {
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organization = await organizationRepository.create({name: "Acme"}),
                repository = new ProjectRepository(logger, db, actingUser),
                project = await repository.create({organizationId: organization.id, name: "Website"});

            await expect(repository.addUser(project.id, 999)).rejects.toThrow(
                /FOREIGN KEY constraint failed/,
            );
        });

        it("removes project_user rows when the project is deleted (ON DELETE CASCADE)", async () => {
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organization = await organizationRepository.create({name: "Acme"}),
                userRepository = new UserRepository(logger, db, actingUser),
                user = await userRepository.create({organizationId: organization.id, name: "Ada"}),
                repository = new ProjectRepository(logger, db, actingUser),
                project = await repository.create({organizationId: organization.id, name: "Website"});

            await repository.addUser(project.id, user.id);
            await repository.delete(project.id);

            const rows = await db.getClient()(projectUserTableName).where({project_id: project.id});
            expect(rows).toHaveLength(0);
        });

        it("removes project_user rows when the user is deleted (ON DELETE CASCADE)", async () => {
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organization = await organizationRepository.create({name: "Acme"}),
                userRepository = new UserRepository(logger, db, actingUser),
                user = await userRepository.create({organizationId: organization.id, name: "Ada"}),
                repository = new ProjectRepository(logger, db, actingUser),
                project = await repository.create({organizationId: organization.id, name: "Website"});

            await repository.addUser(project.id, user.id);
            await userRepository.delete(user.id);

            expect(await repository.listUsers(project.id)).toHaveLength(0);
        });
    });
});
