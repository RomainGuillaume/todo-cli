import {describe, it, expect, vi, beforeEach} from "vitest";
import {TicketFieldRepository} from "./ticket-field.repository.js";
import type {IDbPort} from "../../../../core/ports/database/db-port.interface.js";
import type {ILoggerPort} from "../../../../core/ports/logger/logger-port.interface.js";
import {DbClientType} from "../../../../core/ports/database/db-client-type.enum.js";
import type {TicketField} from "../../../../core/entities/ticket-field/ticket-field.entity.js";
import type {CreateTicketField} from "../../../../core/entities/ticket-field/create/create-ticket-field.entity.js";
import type {UpdateTicketField} from "../../../../core/entities/ticket-field/update/update-ticket-field.entity.js";
import {NotFoundException} from "../../../../core/errors/resource/not-found.exception.js";
import {CreationFailureException} from "../../../../core/errors/resource/creation-failure.exception.js";
import {UpdateFailureException} from "../../../../core/errors/resource/update-failure.exception.js";
import {DeletionFailureException} from "../../../../core/errors/resource/deletion-failure.exception.js";
import {ticketFieldTableName} from "../models/ticket-field/ticket-field.model.js";
import type {TicketFieldModel} from "../models/ticket-field/ticket-field.model.js";
import {DbSqliteClient} from "../db-sqlite-client.js";
import {Logger} from "../../../adapters/logger/logger.js";
import {TicketFieldTypeEnum} from "../../../../core/entities/ticket-field/ticket-field-type.enum.js";

const now = "2026-01-01T00:00:00.000Z";

const modelRow = (overrides: Partial<TicketFieldModel> = {}): TicketFieldModel => ({
    id: 1,
    type: 1,
    name: "name",
    label: "label",
    content: JSON.stringify({_value: null}),
    required: true,
    ticket_type_id: null,
    created_at: now,
    updated_at: now,
    ...overrides,
});

const expectedTicketField: TicketField = {
    id: 1,
    type: 1 as any,
    name: "name",
    label: "label",
    required: true,
    content: {_value: null},
    ticketTypeId: null,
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

describe("TicketFieldRepository", () => {
    let logger: ILoggerPort;

    beforeEach(() => {
        logger = makeMockLogger();
    });

    describe("get", () => {
        it("returns the ticket field and logs the fetch", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());

            const repository = new TicketFieldRepository(logger, db);
            const result = await repository.get(1);

            expect(result).toEqual(expectedTicketField);
            expect(qb.first).toHaveBeenCalled();
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Fetching ${ticketFieldTableName} by id`),
                expect.objectContaining({table: ticketFieldTableName, id: 1}),
            );
        });

        it("throws NotFoundException when not found", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(undefined);

            const repository = new TicketFieldRepository(logger, db);

            await expect(repository.get(1)).rejects.toThrow(NotFoundException);
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`${ticketFieldTableName} not found`),
                expect.objectContaining({table: ticketFieldTableName, id: 1}),
            );
        });

        it("logs the error and re-throws on database failure", async () => {
            const {db, qb} = makeMockDb();
            const error = new Error("db down");
            qb.first.mockRejectedValue(error);

            const repository = new TicketFieldRepository(logger, db);

            await expect(repository.get(1)).rejects.toThrow(error);
            expect(logger.error).toHaveBeenCalledWith(
                expect.stringContaining(`Failed to fetch ${ticketFieldTableName} by id`),
                error,
                expect.objectContaining({table: ticketFieldTableName, id: 1}),
            );
        });
    });

    describe("findOne", () => {
        it("returns the mapped ticket field", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());

            const repository = new TicketFieldRepository(logger, db);
            const result = await repository.findOne(1);

            expect(result).toEqual(expectedTicketField);
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Finding one ${ticketFieldTableName}`),
                expect.objectContaining({table: ticketFieldTableName, id: 1}),
            );
        });

        it("returns null when no row exists", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(undefined);

            const repository = new TicketFieldRepository(logger, db);
            const result = await repository.findOne(1);

            expect(result).toBeNull();
        });
    });

    describe("find", () => {
        it("returns all ticket fields in declaration order and logs the count", async () => {
            const {db, qb} = makeMockDb();
            qb.orderBy.mockResolvedValue([modelRow(), modelRow({id: 2})]);

            const repository = new TicketFieldRepository(logger, db);
            const result = await repository.find();

            expect(result.data).toHaveLength(2);
            expect(qb.orderBy).toHaveBeenCalledWith("id", "asc");
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Finding ${ticketFieldTableName}`),
                expect.objectContaining({table: ticketFieldTableName}),
            );
        });
    });

    describe("create", () => {
        it("creates and returns the ticket field", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([modelRow()]);

            const repository = new TicketFieldRepository(logger, db);
            const input: CreateTicketField = {
                type: 1,
                label: "label",
                required: true,
                content: {_value: null},
                ticketTypeId: null,
            };
            const result = await repository.create(input);

            expect(result).toEqual(expectedTicketField);
            expect(qb.insert).toHaveBeenCalled();
            expect(qb.returning).toHaveBeenCalledWith("*");
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Creating ${ticketFieldTableName}`),
                expect.objectContaining({table: ticketFieldTableName}),
            );
        });

        it("throws CreationFailureException when no row is returned", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([]);

            const repository = new TicketFieldRepository(logger, db);
            const input: CreateTicketField = {
                type: 1,
                label: "label",
                required: true,
                content: {_value: null},
                ticketTypeId: null,
            };

            await expect(repository.create(input)).rejects.toThrow(CreationFailureException);
        });

        it("logs the error and re-throws on database failure", async () => {
            const {db, qb} = makeMockDb();
            const error = new Error("insert failed");
            qb.returning.mockRejectedValue(error);

            const repository = new TicketFieldRepository(logger, db);
            const input: CreateTicketField = {
                type: 1,
                label: "label",
                required: true,
                content: {_value: null},
                ticketTypeId: null,
            };

            await expect(repository.create(input)).rejects.toThrow(error);
            expect(logger.error).toHaveBeenCalledWith(
                expect.stringContaining(`Failed to create ${ticketFieldTableName}`),
                error,
                expect.objectContaining({table: ticketFieldTableName}),
            );
        });
    });

    describe("update", () => {
        it("updates and returns the ticket field", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([modelRow()]);

            const repository = new TicketFieldRepository(logger, db);
            const input: UpdateTicketField = {
                name: "name",
                type: 1,
                label: "label",
                required: true,
                content: {_value: null},
                ticketTypeId: null,
            };
            const result = await repository.update(1, input);

            expect(result).toEqual(expectedTicketField);
            expect(qb.update).toHaveBeenCalled();
            expect(qb.returning).toHaveBeenCalledWith("*");
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Updating ${ticketFieldTableName}`),
                expect.objectContaining({table: ticketFieldTableName, id: 1}),
            );
        });

        it("throws UpdateFailureException when no row is updated", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([]);

            const repository = new TicketFieldRepository(logger, db);
            const input: UpdateTicketField = {
                name: "name",
                type: 1,
                label: "label",
                required: true,
                content: {_value: null},
                ticketTypeId: null,
            };

            await expect(repository.update(1, input)).rejects.toThrow(UpdateFailureException);
        });
    });

    describe("delete", () => {
        it("deletes and returns the ticket field", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());
            qb.del.mockResolvedValue(1);

            const repository = new TicketFieldRepository(logger, db);
            const result = await repository.delete(1);

            expect(result).toEqual(expectedTicketField);
            expect(qb.del).toHaveBeenCalled();
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Deleting ${ticketFieldTableName}`),
                expect.objectContaining({table: ticketFieldTableName, id: 1}),
            );
        });

        it("throws DeletionFailureException when no row is deleted", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());
            qb.del.mockResolvedValue(0);

            const repository = new TicketFieldRepository(logger, db);

            await expect(repository.delete(1)).rejects.toThrow(DeletionFailureException);
        });

        it("throws NotFoundException when the field does not exist", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(undefined);

            const repository = new TicketFieldRepository(logger, db);

            await expect(repository.delete(1)).rejects.toThrow(NotFoundException);
        });
    });
});

describe("find ordering against a real SQLite database (B3)", () => {
    it("returns the fields in declaration order, not in name order", async () => {
        const logger = new Logger("test");
        const db = new DbSqliteClient(logger, {connection: {filename: ":memory:"}});

        try {
            await db.ensureReady();
            const repository = new TicketFieldRepository(logger, db);

            for (const [label, type] of [["Points", TicketFieldTypeEnum.NUMBER], ["Flag", TicketFieldTypeEnum.BOOLEAN], ["Note", TicketFieldTypeEnum.STRING]] as const) {
                await repository.create({label, type, required: false});
            }

            const {data} = await repository.find();

            expect(data.map(field => field.label)).toEqual(["Points", "Flag", "Note"]);
        } finally {
            await db.destroy();
        }
    });
});
