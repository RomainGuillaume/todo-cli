import {describe, it, expect, vi, beforeEach, afterEach} from "vitest";
import {UserRepository} from "./user.repository.js";
import {OrganizationRepository} from "./organization.repository.js";
import type {IDbPort} from "../../../../core/ports/database/db-port.interface.js";
import type {ILoggerPort} from "../../../../core/ports/logger/logger-port.interface.js";
import {DbClientType} from "../../../../core/ports/database/db-client-type.enum.js";
import type {User} from "../../../../core/entities/user/user.entity.js";
import type {CreateUser} from "../../../../core/entities/user/create/create-user.entity.js";
import type {UpdateUser} from "../../../../core/entities/user/update/update-user.entity.js";
import {NotFoundException} from "../../../../core/errors/resource/not-found.exception.js";
import {CreationFailureException} from "../../../../core/errors/resource/creation-failure.exception.js";
import {UpdateFailureException} from "../../../../core/errors/resource/update-failure.exception.js";
import {DeletationFailureException} from "../../../../core/errors/resource/deletation-failure.exception.js";
import {userTableName} from "../models/user/user.model.js";
import type {UserModel} from "../models/user/user.model.js";
import {DbSqliteClient} from "../db-sqlite-client.js";
import {Logger} from "../../../adapters/logger/logger.js";

const now = "2026-01-01T00:00:00.000Z";

const modelRow = (overrides: Partial<UserModel> = {}): UserModel => ({
    id: 1,
    organization_id: 1,
    name: "name",
    created_at: now,
    updated_at: now,
    ...overrides,
});

const expectedUser: User = {
    id: 1,
    organizationId: 1,
    name: "name",
    createdAt: new Date(now),
    updatedAt: new Date(now),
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

describe("UserRepository", () => {
    let logger: ILoggerPort;

    beforeEach(() => {
        logger = makeMockLogger();
    });

    describe("get", () => {
        it("returns the user and logs the fetch", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());

            const repository = new UserRepository(logger, db);
            const result = await repository.get(1);

            expect(result).toEqual(expectedUser);
            expect(qb.first).toHaveBeenCalled();
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Fetching ${userTableName} by id`),
                expect.objectContaining({table: userTableName, id: 1}),
            );
        });

        it("throws NotFoundException when not found", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(undefined);

            const repository = new UserRepository(logger, db);

            await expect(repository.get(1)).rejects.toThrow(NotFoundException);
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`${userTableName} not found`),
                expect.objectContaining({table: userTableName, id: 1}),
            );
        });

        it("logs the error and re-throws on database failure", async () => {
            const {db, qb} = makeMockDb();
            const error = new Error("db down");
            qb.first.mockRejectedValue(error);

            const repository = new UserRepository(logger, db);

            await expect(repository.get(1)).rejects.toThrow(error);
            expect(logger.error).toHaveBeenCalledWith(
                expect.stringContaining(`Failed to fetch ${userTableName} by id`),
                error,
                expect.objectContaining({table: userTableName, id: 1}),
            );
        });
    });

    describe("findOne", () => {
        it("returns the mapped user", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());

            const repository = new UserRepository(logger, db);
            const result = await repository.findOne(1);

            expect(result).toEqual(expectedUser);
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Finding one ${userTableName}`),
                expect.objectContaining({table: userTableName, id: 1}),
            );
        });

        it("returns null when no row exists", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(undefined);

            const repository = new UserRepository(logger, db);
            const result = await repository.findOne(1);

            expect(result).toBeNull();
        });
    });

    describe("find", () => {
        it("returns all users ordered by name and logs the count", async () => {
            const {db, qb} = makeMockDb();
            qb.orderBy.mockResolvedValue([modelRow(), modelRow({id: 2})]);

            const repository = new UserRepository(logger, db);
            const result = await repository.find();

            expect(result.data).toHaveLength(2);
            expect(qb.orderBy).toHaveBeenCalledWith("name", "desc");
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Finding ${userTableName}`),
                expect.objectContaining({table: userTableName}),
            );
        });
    });

    describe("create", () => {
        it("creates and returns the user", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([modelRow()]);

            const repository = new UserRepository(logger, db);
            const input: CreateUser = {organizationId: 1, name: "name"};
            const result = await repository.create(input);

            expect(result).toEqual(expectedUser);
            expect(qb.insert).toHaveBeenCalled();
            expect(qb.returning).toHaveBeenCalledWith("*");
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Creating ${userTableName}`),
                expect.objectContaining({table: userTableName}),
            );
        });

        it("throws CreationFailureException when no row is returned", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([]);

            const repository = new UserRepository(logger, db);
            const input: CreateUser = {organizationId: 1, name: "name"};

            await expect(repository.create(input)).rejects.toThrow(CreationFailureException);
        });

        it("logs the error and re-throws on database failure", async () => {
            const {db, qb} = makeMockDb();
            const error = new Error("insert failed");
            qb.returning.mockRejectedValue(error);

            const repository = new UserRepository(logger, db);
            const input: CreateUser = {organizationId: 1, name: "name"};

            await expect(repository.create(input)).rejects.toThrow(error);
            expect(logger.error).toHaveBeenCalledWith(
                expect.stringContaining(`Failed to create ${userTableName}`),
                error,
                expect.objectContaining({table: userTableName}),
            );
        });
    });

    describe("update", () => {
        it("updates and returns the user", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([modelRow()]);

            const repository = new UserRepository(logger, db);
            const input: UpdateUser = {name: "name"};
            const result = await repository.update(1, input);

            expect(result).toEqual(expectedUser);
            expect(qb.update).toHaveBeenCalled();
            expect(qb.returning).toHaveBeenCalledWith("*");
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Updating ${userTableName}`),
                expect.objectContaining({table: userTableName, id: 1}),
            );
        });

        it("throws UpdateFailureException when no row is updated", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([]);

            const repository = new UserRepository(logger, db);
            const input: UpdateUser = {name: "name"};

            await expect(repository.update(1, input)).rejects.toThrow(UpdateFailureException);
        });
    });

    describe("delete", () => {
        it("deletes and returns the user", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());
            qb.del.mockResolvedValue(1);

            const repository = new UserRepository(logger, db);
            const result = await repository.delete(1);

            expect(result).toEqual(expectedUser);
            expect(qb.del).toHaveBeenCalled();
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Deleting ${userTableName}`),
                expect.objectContaining({table: userTableName, id: 1}),
            );
        });

        it("throws DeletationFailureException when no row is deleted", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());
            qb.del.mockResolvedValue(0);

            const repository = new UserRepository(logger, db);

            await expect(repository.delete(1)).rejects.toThrow(DeletationFailureException);
        });

        it("throws NotFoundException when the user does not exist", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(undefined);

            const repository = new UserRepository(logger, db);

            await expect(repository.delete(1)).rejects.toThrow(NotFoundException);
        });
    });

    describe("organization foreign key (SQLite integration)", () => {
        let db: DbSqliteClient;

        beforeEach(async () => {
            db = new DbSqliteClient(new Logger("test"), {connection: {filename: ":memory:"}});
            await db.ensureReady();
        });

        afterEach(async () => {
            await db.destroy();
        });

        it("rejects creating a user with a non-existent organization", async () => {
            const repository = new UserRepository(logger, db);

            await expect(repository.create({organizationId: 999, name: "Ada"})).rejects.toThrow(
                /FOREIGN KEY constraint failed/,
            );
        });

        it("creates, lists, reads, updates and deletes a user attached to an existing organization", async () => {
            const organizationRepository = new OrganizationRepository(logger, db),
                organization = await organizationRepository.create({name: "Acme"}),
                repository = new UserRepository(logger, db);

            const created = await repository.create({organizationId: organization.id, name: "Ada"});
            expect(created.organizationId).toBe(organization.id);

            const found = await repository.get(created.id);
            expect(found).toEqual(created);

            const listed = await repository.find();
            expect(listed.data).toHaveLength(1);

            const updated = await repository.update(created.id, {name: "Ada Lovelace"});
            expect(updated.name).toBe("Ada Lovelace");

            const deleted = await repository.delete(created.id);
            expect(deleted.id).toBe(created.id);

            await expect(repository.get(created.id)).rejects.toThrow(NotFoundException);
        });

        it("deletes a user when its organization is deleted (ON DELETE CASCADE)", async () => {
            const organizationRepository = new OrganizationRepository(logger, db),
                organization = await organizationRepository.create({name: "Acme"}),
                repository = new UserRepository(logger, db);

            const created = await repository.create({organizationId: organization.id, name: "Ada"});

            await organizationRepository.delete(organization.id);

            await expect(repository.get(created.id)).rejects.toThrow(NotFoundException);
        });
    });
});
