import {describe, it, expect, vi, beforeEach, afterEach} from "vitest";
import {OrganizationRepository} from "./organization.repository.js";
import type {IDbPort} from "../../../../core/ports/database/db-port.interface.js";
import type {ILoggerPort} from "../../../../core/ports/logger/logger-port.interface.js";
import {DbClientType} from "../../../../core/ports/database/db-client-type.enum.js";
import type {Organization} from "../../../../core/entities/organization/organization.entity.js";
import type {CreateOrganization} from "../../../../core/entities/organization/create/create-organization.entity.js";
import type {UpdateOrganization} from "../../../../core/entities/organization/update/update-organization.entity.js";
import {NotFoundException} from "../../../../core/errors/resource/not-found.exception.js";
import {CreationFailureException} from "../../../../core/errors/resource/creation-failure.exception.js";
import {UpdateFailureException} from "../../../../core/errors/resource/update-failure.exception.js";
import {DeletionFailureException} from "../../../../core/errors/resource/deletion-failure.exception.js";
import {organizationTableName} from "../models/organization/organization.model.js";
import type {OrganizationModel} from "../models/organization/organization.model.js";
import {DbSqliteClient} from "../db-sqlite-client.js";
import {UserRepository} from "./user.repository.js";
import {Logger} from "../../../adapters/logger/logger.js";
import type {ActingUserPort} from "../../../../core/ports/acting-user/acting-user.port.js";

const actingUser: ActingUserPort = {getCurrentUserId: () => null};

const now = "2026-01-01T00:00:00.000Z";

const modelRow = (overrides: Partial<OrganizationModel> = {}): OrganizationModel => ({
    id: 1,
    name: "name",
    slug: "name",
    created_at: now,
    updated_at: now,
    ...overrides,
});

const expectedOrganization: Organization = {
    id: 1,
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

describe("OrganizationRepository", () => {
    let logger: ILoggerPort;

    beforeEach(() => {
        logger = makeMockLogger();
    });

    describe("get", () => {
        it("returns the organization and logs the fetch", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());

            const repository = new OrganizationRepository(logger, db, actingUser);
            const result = await repository.get(1);

            expect(result).toEqual(expectedOrganization);
            expect(qb.first).toHaveBeenCalled();
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Fetching ${organizationTableName} by id`),
                expect.objectContaining({table: organizationTableName, id: 1}),
            );
        });

        it("throws NotFoundException when not found", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(undefined);

            const repository = new OrganizationRepository(logger, db, actingUser);

            await expect(repository.get(1)).rejects.toThrow(NotFoundException);
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`${organizationTableName} not found`),
                expect.objectContaining({table: organizationTableName, id: 1}),
            );
        });

        it("logs the error and re-throws on database failure", async () => {
            const {db, qb} = makeMockDb();
            const error = new Error("db down");
            qb.first.mockRejectedValue(error);

            const repository = new OrganizationRepository(logger, db, actingUser);

            await expect(repository.get(1)).rejects.toThrow(error);
            expect(logger.error).toHaveBeenCalledWith(
                expect.stringContaining(`Failed to fetch ${organizationTableName} by id`),
                error,
                expect.objectContaining({table: organizationTableName, id: 1}),
            );
        });
    });

    describe("findOne", () => {
        it("returns the mapped organization", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());

            const repository = new OrganizationRepository(logger, db, actingUser);
            const result = await repository.findOne(1);

            expect(result).toEqual(expectedOrganization);
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Finding one ${organizationTableName}`),
                expect.objectContaining({table: organizationTableName, id: 1}),
            );
        });

        it("returns null when no row exists", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(undefined);

            const repository = new OrganizationRepository(logger, db, actingUser);
            const result = await repository.findOne(1);

            expect(result).toBeNull();
        });
    });

    describe("find", () => {
        it("returns all organizations ordered by name and logs the count", async () => {
            const {db, qb} = makeMockDb();
            qb.orderBy.mockResolvedValue([modelRow(), modelRow({id: 2})]);

            const repository = new OrganizationRepository(logger, db, actingUser);
            const result = await repository.find();

            expect(result.data).toHaveLength(2);
            expect(qb.orderBy).toHaveBeenCalledWith("name", "desc");
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Finding ${organizationTableName}`),
                expect.objectContaining({table: organizationTableName}),
            );
        });
    });

    describe("create", () => {
        it("creates and returns the organization", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([modelRow()]);

            const repository = new OrganizationRepository(logger, db, actingUser);
            const input: CreateOrganization = {name: "name"};
            const result = await repository.create(input);

            expect(result).toEqual(expectedOrganization);
            expect(qb.insert).toHaveBeenCalled();
            expect(qb.returning).toHaveBeenCalledWith("*");
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Creating ${organizationTableName}`),
                expect.objectContaining({table: organizationTableName}),
            );
        });

        it("throws CreationFailureException when no row is returned", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([]);

            const repository = new OrganizationRepository(logger, db, actingUser);
            const input: CreateOrganization = {name: "name"};

            await expect(repository.create(input)).rejects.toThrow(CreationFailureException);
        });

        it("logs the error and re-throws on database failure", async () => {
            const {db, qb} = makeMockDb();
            const error = new Error("insert failed");
            qb.returning.mockRejectedValue(error);

            const repository = new OrganizationRepository(logger, db, actingUser);
            const input: CreateOrganization = {name: "name"};

            await expect(repository.create(input)).rejects.toThrow(error);
            expect(logger.error).toHaveBeenCalledWith(
                expect.stringContaining(`Failed to create ${organizationTableName}`),
                error,
                expect.objectContaining({table: organizationTableName}),
            );
        });
    });

    describe("update", () => {
        it("updates and returns the organization", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([modelRow()]);

            const repository = new OrganizationRepository(logger, db, actingUser);
            const input: UpdateOrganization = {name: "name"};
            const result = await repository.update(1, input);

            expect(result).toEqual(expectedOrganization);
            expect(qb.update).toHaveBeenCalled();
            expect(qb.returning).toHaveBeenCalledWith("*");
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Updating ${organizationTableName}`),
                expect.objectContaining({table: organizationTableName, id: 1}),
            );
        });

        it("throws UpdateFailureException when no row is updated", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([]);

            const repository = new OrganizationRepository(logger, db, actingUser);
            const input: UpdateOrganization = {name: "name"};

            await expect(repository.update(1, input)).rejects.toThrow(UpdateFailureException);
        });
    });

    describe("delete", () => {
        it("deletes and returns the organization", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());
            qb.del.mockResolvedValue(1);

            const repository = new OrganizationRepository(logger, db, actingUser);
            const result = await repository.delete(1);

            expect(result).toEqual(expectedOrganization);
            expect(qb.del).toHaveBeenCalled();
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Deleting ${organizationTableName}`),
                expect.objectContaining({table: organizationTableName, id: 1}),
            );
        });

        it("throws DeletionFailureException when no row is deleted", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());
            qb.del.mockResolvedValue(0);

            const repository = new OrganizationRepository(logger, db, actingUser);

            await expect(repository.delete(1)).rejects.toThrow(DeletionFailureException);
        });

        it("throws NotFoundException when the organization does not exist", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(undefined);

            const repository = new OrganizationRepository(logger, db, actingUser);

            await expect(repository.delete(1)).rejects.toThrow(NotFoundException);
        });
    });

    describe("slug uniqueness (SQLite integration)", () => {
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
        const repository = new OrganizationRepository(logger, db, acting);
        const created = await repository.create({name: "Acme"});
        expect(created.createdByUserId).toBe(author.id);
        expect(created.updatedByUserId).toBe(author.id);

        currentUserId = editor.id;
        const updated = await repository.update(created.id, {name: "Acme Corp"});
        expect(updated.createdByUserId).toBe(author.id);
        expect(updated.updatedByUserId).toBe(editor.id);
        });

        it("leaves the audit columns null when nobody is identified", async () => {
            const seed = await new OrganizationRepository(logger, db, actingUser).create({name: "Seed"});
        const created = await new OrganizationRepository(logger, db, actingUser).create({name: "Acme"});
        expect(created.createdByUserId).toBeNull();
        expect(created.updatedByUserId).toBeNull();
        });

        it("rejects a second organization sharing the same slug", async () => {
            const repository = new OrganizationRepository(logger, db, actingUser);

            await repository.create({name: "Acme"});

            await expect(repository.create({name: "Acme"})).rejects.toThrow(/UNIQUE constraint failed/);
        });

        it("creates, lists, reads, updates and deletes an organization", async () => {
            const repository = new OrganizationRepository(logger, db, actingUser);

            const created = await repository.create({name: "Acme Corp"});
            expect(created.slug).toBe("acme-corp");

            const found = await repository.get(created.id);
            expect(found).toEqual(created);

            const listed = await repository.find();
            expect(listed.data).toHaveLength(1);

            const updated = await repository.update(created.id, {name: "Acme Corp Renamed"});
            expect(updated.slug).toBe("acme-corp-renamed");

            const deleted = await repository.delete(created.id);
            expect(deleted.id).toBe(created.id);

            await expect(repository.get(created.id)).rejects.toThrow(NotFoundException);
        });
    });
});
