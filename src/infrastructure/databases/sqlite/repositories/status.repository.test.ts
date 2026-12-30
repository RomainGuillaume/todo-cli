import {describe, it, expect, vi, beforeEach, afterEach} from "vitest";
import {StatusRepository} from "./status.repository.js";
import {OrganizationRepository} from "./organization.repository.js";
import {ProjectRepository} from "./project.repository.js";
import {DbSqliteClient} from "../db-sqlite-client.js";
import {UserRepository} from "./user.repository.js";
import {Logger} from "../../../adapters/logger/logger.js";
import type {IDbPort} from "../../../../core/ports/database/db-port.interface.js";
import type {ILoggerPort} from "../../../../core/ports/logger/logger-port.interface.js";
import {DbClientType} from "../../../../core/ports/database/db-client-type.enum.js";
import type {Status} from "../../../../core/entities/status/status.entity.js";
import type {CreateStatus} from "../../../../core/entities/status/create/create-status.entity.js";
import type {UpdateStatus} from "../../../../core/entities/status/update/update-status.entity.js";
import {NotFoundException} from "../../../../core/errors/resource/not-found.exception.js";
import {CreationFailureException} from "../../../../core/errors/resource/creation-failure.exception.js";
import {UpdateFailureException} from "../../../../core/errors/resource/update-failure.exception.js";
import {DeletionFailureException} from "../../../../core/errors/resource/deletion-failure.exception.js";
import {InvalidScopeException} from "../../../../core/errors/validation/invalid-scope.exception.js";
import {statusTableName} from "../models/status/status.model.js";
import type {StatusModel} from "../models/status/status.model.js";
import type {ActingUserPort} from "../../../../core/ports/acting-user/acting-user.port.js";

const actingUser: ActingUserPort = {getCurrentUserId: () => null};

const now = "2026-01-01T00:00:00.000Z";

const modelRow = (overrides: Partial<StatusModel> = {}): StatusModel => ({
    id: 1,
    icon: "✅",
    slug: "done",
    name: "Done",
    organization_id: 1,
    project_id: null,
    created_at: now,
    updated_at: now,
    ...overrides,
});

const expectedStatus: Status = {
    id: 1,
    icon: "✅",
    slug: "done",
    name: "Done",
    organizationId: 1,
    projectId: null,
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

describe("StatusRepository", () => {
    let logger: ILoggerPort;

    beforeEach(() => {
        logger = makeMockLogger();
    });

    describe("get", () => {
        it("returns the status and logs the fetch", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());

            const repository = new StatusRepository(logger, db, actingUser);
            const result = await repository.get(1);

            expect(result).toEqual(expectedStatus);
            expect(qb.first).toHaveBeenCalled();
        });

        it("throws NotFoundException when not found", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(undefined);

            const repository = new StatusRepository(logger, db, actingUser);

            await expect(repository.get(1)).rejects.toThrow(NotFoundException);
        });

        it("logs the error and re-throws on database failure", async () => {
            const {db, qb} = makeMockDb();
            const error = new Error("db down");
            qb.first.mockRejectedValue(error);

            const repository = new StatusRepository(logger, db, actingUser);

            await expect(repository.get(1)).rejects.toThrow(error);
        });
    });

    describe("findOne", () => {
        it("returns the mapped status", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());

            const repository = new StatusRepository(logger, db, actingUser);
            const result = await repository.findOne(1);

            expect(result).toEqual(expectedStatus);
        });

        it("returns null when no row exists", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(undefined);

            const repository = new StatusRepository(logger, db, actingUser);
            const result = await repository.findOne(1);

            expect(result).toBeNull();
        });
    });

    describe("find", () => {
        it("returns all statuses ordered by name", async () => {
            const {db, qb} = makeMockDb();
            qb.orderBy.mockResolvedValue([modelRow(), modelRow({id: 2})]);

            const repository = new StatusRepository(logger, db, actingUser);
            const result = await repository.find();

            expect(result.data).toHaveLength(2);
            expect(qb.orderBy).toHaveBeenCalledWith("name", "desc");
        });
    });

    describe("create", () => {
        it("creates and returns the status", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([modelRow()]);

            const repository = new StatusRepository(logger, db, actingUser);
            const input: CreateStatus = {icon: "✅", name: "Done", organizationId: 1};
            const result = await repository.create(input);

            expect(result).toEqual(expectedStatus);
            expect(qb.insert).toHaveBeenCalled();
            expect(qb.returning).toHaveBeenCalledWith("*");
        });

        it("throws CreationFailureException when no row is returned", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([]);

            const repository = new StatusRepository(logger, db, actingUser);
            const input: CreateStatus = {icon: "✅", name: "Done", organizationId: 1};

            await expect(repository.create(input)).rejects.toThrow(CreationFailureException);
        });

        it("throws InvalidScopeException when neither organization nor project is provided", async () => {
            const {db} = makeMockDb();

            const repository = new StatusRepository(logger, db, actingUser);
            const input: CreateStatus = {icon: "✅", name: "Done"};

            await expect(repository.create(input)).rejects.toThrow(InvalidScopeException);
        });

        it("throws InvalidScopeException when both organization and project are provided", async () => {
            const {db} = makeMockDb();

            const repository = new StatusRepository(logger, db, actingUser);
            const input: CreateStatus = {icon: "✅", name: "Done", organizationId: 1, projectId: 1};

            await expect(repository.create(input)).rejects.toThrow(InvalidScopeException);
        });
    });

    describe("update", () => {
        it("updates and returns the status", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([modelRow()]);

            const repository = new StatusRepository(logger, db, actingUser);
            const input: UpdateStatus = {icon: "✅", name: "Done", organizationId: 1, projectId: null};
            const result = await repository.update(1, input);

            expect(result).toEqual(expectedStatus);
            expect(qb.update).toHaveBeenCalled();
        });

        it("throws UpdateFailureException when no row is updated", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([]);

            const repository = new StatusRepository(logger, db, actingUser);
            const input: UpdateStatus = {icon: "✅", name: "Done", organizationId: 1, projectId: null};

            await expect(repository.update(1, input)).rejects.toThrow(UpdateFailureException);
        });

        it("throws InvalidScopeException when neither organization nor project is provided", async () => {
            const {db} = makeMockDb();

            const repository = new StatusRepository(logger, db, actingUser);
            const input: UpdateStatus = {icon: "✅", name: "Done", organizationId: null, projectId: null};

            await expect(repository.update(1, input)).rejects.toThrow(InvalidScopeException);
        });
    });

    describe("delete", () => {
        it("deletes and returns the status", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());
            qb.del.mockResolvedValue(1);

            const repository = new StatusRepository(logger, db, actingUser);
            const result = await repository.delete(1);

            expect(result).toEqual(expectedStatus);
        });

        it("throws DeletionFailureException when no row is deleted", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());
            qb.del.mockResolvedValue(0);

            const repository = new StatusRepository(logger, db, actingUser);

            await expect(repository.delete(1)).rejects.toThrow(DeletionFailureException);
        });

        it("throws NotFoundException when the status does not exist", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(undefined);

            const repository = new StatusRepository(logger, db, actingUser);

            await expect(repository.delete(1)).rejects.toThrow(NotFoundException);
        });
    });

    describe("organization/project scope (SQLite integration)", () => {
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
        const repository = new StatusRepository(logger, db, acting);
        const created = await repository.create({icon: "📋", name: "Todo", organizationId: seed.id});
        expect(created.createdByUserId).toBe(author.id);
        expect(created.updatedByUserId).toBe(author.id);

        currentUserId = editor.id;
        const updated = await repository.update(created.id, {icon: "✅", name: "Todo", organizationId: seed.id, projectId: null});
        expect(updated.createdByUserId).toBe(author.id);
        expect(updated.updatedByUserId).toBe(editor.id);
        });

        it("leaves the audit columns null when nobody is identified", async () => {
            const seed = await new OrganizationRepository(logger, db, actingUser).create({name: "Seed"});
        const created = await new StatusRepository(logger, db, actingUser).create({icon: "📋", name: "Todo", organizationId: seed.id});
        expect(created.createdByUserId).toBeNull();
        expect(created.updatedByUserId).toBeNull();
        });

        it("creates a status attached to an organization", async () => {
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organization = await organizationRepository.create({name: "Acme"}),
                repository = new StatusRepository(logger, db, actingUser);

            const created = await repository.create({icon: "✅", name: "Done", organizationId: organization.id});

            expect(created.organizationId).toBe(organization.id);
            expect(created.projectId).toBeNull();
            expect(created.slug).toBe("done");
        });

        it("creates a status attached to a project", async () => {
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organization = await organizationRepository.create({name: "Acme"}),
                projectRepository = new ProjectRepository(logger, db, actingUser),
                project = await projectRepository.create({organizationId: organization.id, name: "Website"}),
                repository = new StatusRepository(logger, db, actingUser);

            const created = await repository.create({icon: "✅", name: "Done", projectId: project.id});

            expect(created.projectId).toBe(project.id);
            expect(created.organizationId).toBeNull();
        });

        it("rejects creating a status attached to a non-existent organization", async () => {
            const repository = new StatusRepository(logger, db, actingUser);

            await expect(
                repository.create({icon: "✅", name: "Done", organizationId: 999}),
            ).rejects.toThrow(/FOREIGN KEY constraint failed/);
        });

        it("rejects two statuses sharing the same slug within the same organization", async () => {
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organization = await organizationRepository.create({name: "Acme"}),
                repository = new StatusRepository(logger, db, actingUser);

            await repository.create({icon: "✅", name: "Done", organizationId: organization.id});

            await expect(
                repository.create({icon: "☑️", name: "Done", organizationId: organization.id}),
            ).rejects.toThrow(/UNIQUE constraint failed/);
        });

        it("allows two statuses sharing the same slug in different organizations", async () => {
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organizationA = await organizationRepository.create({name: "Acme"}),
                organizationB = await organizationRepository.create({name: "Globex"}),
                repository = new StatusRepository(logger, db, actingUser);

            const statusA = await repository.create({icon: "✅", name: "Done", organizationId: organizationA.id}),
                statusB = await repository.create({icon: "✅", name: "Done", organizationId: organizationB.id});

            expect(statusA.slug).toBe("done");
            expect(statusB.slug).toBe("done");
        });

        it("deletes a status when its organization is deleted (ON DELETE CASCADE)", async () => {
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organization = await organizationRepository.create({name: "Acme"}),
                repository = new StatusRepository(logger, db, actingUser);

            const created = await repository.create({icon: "✅", name: "Done", organizationId: organization.id});

            await organizationRepository.delete(organization.id);

            await expect(repository.get(created.id)).rejects.toThrow(NotFoundException);
        });
    });
});
