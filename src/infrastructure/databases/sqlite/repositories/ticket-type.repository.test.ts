import {describe, it, expect, vi, beforeEach} from "vitest";
import {TicketTypeRepository} from "./ticket-type.repository.js";
import type {IDbPort} from "../../../../core/ports/database/db-port.interface.js";
import type {ILoggerPort} from "../../../../core/ports/logger/logger-port.interface.js";
import {DbClientType} from "../../../../core/ports/database/db-client-type.enum.js";
import type {TicketType} from "../../../../core/entities/ticket-type/ticket-type.entity.js";
import {TicketTypeColorEnum} from "../../../../core/entities/ticket-type/ticket-type-color.enum.js";
import type {CreateTicketType} from "../../../../core/entities/ticket-type/create/create-ticket-type.entity.js";
import type {UpdateTicketType} from "../../../../core/entities/ticket-type/update/update-ticket-type.entity.js";
import {NotFoundException} from "../../../../core/errors/resource/not-found.exception.js";
import {CreationFailureException} from "../../../../core/errors/resource/creation-failure.exception.js";
import {UpdateFailureException} from "../../../../core/errors/resource/update-failure.exception.js";
import {DeletationFailureException} from "../../../../core/errors/resource/deletation-failure.exception.js";
import {ticketTypeTableName} from "../models/ticket-type/ticket-type.model.js";
import type {TicketTypeModel} from "../models/ticket-type/ticket-type.model.js";

const now = "2026-01-01T00:00:00.000Z";

const modelRow = (overrides: Partial<TicketTypeModel> = {}): TicketTypeModel => ({
    id: 1,
    name: "name",
    color: TicketTypeColorEnum.BLUE,
    created_at: now,
    updated_at: now,
    ...overrides,
});

const expectedTicketType: TicketType = {
    id: 1,
    color: TicketTypeColorEnum.BLUE,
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

describe("TicketTypeRepository", () => {
    let logger: ILoggerPort;

    beforeEach(() => {
        logger = makeMockLogger();
    });

    describe("get", () => {
        it("returns the ticket type and logs the fetch", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());

            const repository = new TicketTypeRepository(logger, db);
            const result = await repository.get(1);

            expect(result).toEqual(expectedTicketType);
            expect(qb.first).toHaveBeenCalled();
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Fetching ${ticketTypeTableName} by id`),
                expect.objectContaining({table: ticketTypeTableName, id: 1}),
            );
        });

        it("throws NotFoundException when not found", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(undefined);

            const repository = new TicketTypeRepository(logger, db);

            await expect(repository.get(1)).rejects.toThrow(NotFoundException);
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`${ticketTypeTableName} not found`),
                expect.objectContaining({table: ticketTypeTableName, id: 1}),
            );
        });

        it("logs the error and re-throws on database failure", async () => {
            const {db, qb} = makeMockDb();
            const error = new Error("db down");
            qb.first.mockRejectedValue(error);

            const repository = new TicketTypeRepository(logger, db);

            await expect(repository.get(1)).rejects.toThrow(error);
            expect(logger.error).toHaveBeenCalledWith(
                expect.stringContaining(`Failed to fetch ${ticketTypeTableName} by id`),
                error,
                expect.objectContaining({table: ticketTypeTableName, id: 1}),
            );
        });
    });

    describe("findOne", () => {
        it("returns the mapped ticket type", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());

            const repository = new TicketTypeRepository(logger, db);
            const result = await repository.findOne(1);

            expect(result).toEqual(expectedTicketType);
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Finding one ${ticketTypeTableName}`),
                expect.objectContaining({table: ticketTypeTableName, id: 1}),
            );
        });

        it("returns null when no row exists", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(undefined);

            const repository = new TicketTypeRepository(logger, db);
            const result = await repository.findOne(1);

            expect(result).toBeNull();
        });
    });

    describe("find", () => {
        it("returns all ticket types ordered by name and logs the count", async () => {
            const {db, qb} = makeMockDb();
            qb.orderBy.mockResolvedValue([modelRow(), modelRow({id: 2})]);

            const repository = new TicketTypeRepository(logger, db);
            const result = await repository.find();

            expect(result.data).toHaveLength(2);
            expect(qb.orderBy).toHaveBeenCalledWith("name", "desc");
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Finding ${ticketTypeTableName}`),
                expect.objectContaining({table: ticketTypeTableName}),
            );
        });
    });

    describe("create", () => {
        it("creates and returns the ticket type", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([modelRow()]);

            const repository = new TicketTypeRepository(logger, db);
            const input: CreateTicketType = {color: TicketTypeColorEnum.BLUE, name: "name"};
            const result = await repository.create(input);

            expect(result).toEqual(expectedTicketType);
            expect(qb.insert).toHaveBeenCalled();
            expect(qb.returning).toHaveBeenCalledWith("*");
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Creating ${ticketTypeTableName}`),
                expect.objectContaining({table: ticketTypeTableName}),
            );
        });

        it("throws CreationFailureException when no row is returned", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([]);

            const repository = new TicketTypeRepository(logger, db);
            const input: CreateTicketType = {color: TicketTypeColorEnum.BLUE, name: "name"};

            await expect(repository.create(input)).rejects.toThrow(CreationFailureException);
        });

        it("logs the error and re-throws on database failure", async () => {
            const {db, qb} = makeMockDb();
            const error = new Error("insert failed");
            qb.returning.mockRejectedValue(error);

            const repository = new TicketTypeRepository(logger, db);
            const input: CreateTicketType = {color: TicketTypeColorEnum.BLUE, name: "name"};

            await expect(repository.create(input)).rejects.toThrow(error);
            expect(logger.error).toHaveBeenCalledWith(
                expect.stringContaining(`Failed to create ${ticketTypeTableName}`),
                error,
                expect.objectContaining({table: ticketTypeTableName}),
            );
        });
    });

    describe("update", () => {
        it("updates and returns the ticket type", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([modelRow()]);

            const repository = new TicketTypeRepository(logger, db);
            const input: UpdateTicketType = {color: TicketTypeColorEnum.BLUE, name: "name"};
            const result = await repository.update(1, input);

            expect(result).toEqual(expectedTicketType);
            expect(qb.update).toHaveBeenCalled();
            expect(qb.returning).toHaveBeenCalledWith("*");
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Updating ${ticketTypeTableName}`),
                expect.objectContaining({table: ticketTypeTableName, id: 1}),
            );
        });

        it("throws UpdateFailureException when no row is updated", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([]);

            const repository = new TicketTypeRepository(logger, db);
            const input: UpdateTicketType = {color: TicketTypeColorEnum.BLUE, name: "name"};

            await expect(repository.update(1, input)).rejects.toThrow(UpdateFailureException);
        });
    });

    describe("delete", () => {
        it("deletes and returns the ticket type", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());
            qb.del.mockResolvedValue(1);

            const repository = new TicketTypeRepository(logger, db);
            const result = await repository.delete(1);

            expect(result).toEqual(expectedTicketType);
            expect(qb.del).toHaveBeenCalled();
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Deleting ${ticketTypeTableName}`),
                expect.objectContaining({table: ticketTypeTableName, id: 1}),
            );
        });

        it("throws DeletationFailureException when no row is deleted", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());
            qb.del.mockResolvedValue(0);

            const repository = new TicketTypeRepository(logger, db);

            await expect(repository.delete(1)).rejects.toThrow(DeletationFailureException);
        });

        it("throws NotFoundException when the type does not exist", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(undefined);

            const repository = new TicketTypeRepository(logger, db);

            await expect(repository.delete(1)).rejects.toThrow(NotFoundException);
        });
    });
});
