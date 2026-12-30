import {describe, it, expect, vi, beforeEach, afterEach} from "vitest";
import {TicketTypeRepository} from "./ticket-type.repository.js";
import {UserRepository} from "./user.repository.js";
import {OrganizationRepository} from "./organization.repository.js";
import {ProjectRepository} from "./project.repository.js";
import {DbSqliteClient} from "../db-sqlite-client.js";
import {Logger} from "../../../adapters/logger/logger.js";
import type {IDbPort} from "../../../../core/ports/database/db-port.interface.js";
import type {ActingUserPort} from "../../../../core/ports/acting-user/acting-user.port.js";
import type {ILoggerPort} from "../../../../core/ports/logger/logger-port.interface.js";
import {DbClientType} from "../../../../core/ports/database/db-client-type.enum.js";
import type {TicketType} from "../../../../core/entities/ticket-type/ticket-type.entity.js";
import {TicketTypeColorEnum} from "../../../../core/entities/ticket-type/ticket-type-color.enum.js";
import type {CreateTicketType} from "../../../../core/entities/ticket-type/create/create-ticket-type.entity.js";
import type {UpdateTicketType} from "../../../../core/entities/ticket-type/update/update-ticket-type.entity.js";
import {NotFoundException} from "../../../../core/errors/resource/not-found.exception.js";
import {CreationFailureException} from "../../../../core/errors/resource/creation-failure.exception.js";
import {UpdateFailureException} from "../../../../core/errors/resource/update-failure.exception.js";
import {DeletionFailureException} from "../../../../core/errors/resource/deletion-failure.exception.js";
import {InvalidScopeException} from "../../../../core/errors/validation/invalid-scope.exception.js";
import {ticketTypeTableName} from "../models/ticket-type/ticket-type.model.js";
import type {TicketTypeModel} from "../models/ticket-type/ticket-type.model.js";

const actingUser: ActingUserPort = {getCurrentUserId: () => null};

const now = "2026-01-01T00:00:00.000Z";

const modelRow = (overrides: Partial<TicketTypeModel> = {}): TicketTypeModel => ({
    id: 1,
    name: "name",
    slug: "name",
    color: TicketTypeColorEnum.BLUE,
    organization_id: 1,
    project_id: null,
    created_at: now,
    updated_at: now,
    ...overrides,
});

const expectedTicketType: TicketType = {
    id: 1,
    color: TicketTypeColorEnum.BLUE,
    name: "name",
    slug: "name",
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

describe("TicketTypeRepository", () => {
    let logger: ILoggerPort;

    beforeEach(() => {
        logger = makeMockLogger();
    });

    describe("get", () => {
        it("returns the ticket type and logs the fetch", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());

            const repository = new TicketTypeRepository(logger, db, actingUser);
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

            const repository = new TicketTypeRepository(logger, db, actingUser);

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

            const repository = new TicketTypeRepository(logger, db, actingUser);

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

            const repository = new TicketTypeRepository(logger, db, actingUser);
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

            const repository = new TicketTypeRepository(logger, db, actingUser);
            const result = await repository.findOne(1);

            expect(result).toBeNull();
        });
    });

    describe("find", () => {
        it("returns all ticket types ordered by name and logs the count", async () => {
            const {db, qb} = makeMockDb();
            qb.orderBy.mockResolvedValue([modelRow(), modelRow({id: 2})]);

            const repository = new TicketTypeRepository(logger, db, actingUser);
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

            const repository = new TicketTypeRepository(logger, db, actingUser);
            const input: CreateTicketType = {color: TicketTypeColorEnum.BLUE, name: "name", organizationId: 1};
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

            const repository = new TicketTypeRepository(logger, db, actingUser);
            const input: CreateTicketType = {color: TicketTypeColorEnum.BLUE, name: "name", organizationId: 1};

            await expect(repository.create(input)).rejects.toThrow(CreationFailureException);
        });

        it("logs the error and re-throws on database failure", async () => {
            const {db, qb} = makeMockDb();
            const error = new Error("insert failed");
            qb.returning.mockRejectedValue(error);

            const repository = new TicketTypeRepository(logger, db, actingUser);
            const input: CreateTicketType = {color: TicketTypeColorEnum.BLUE, name: "name", organizationId: 1};

            await expect(repository.create(input)).rejects.toThrow(error);
            expect(logger.error).toHaveBeenCalledWith(
                expect.stringContaining(`Failed to create ${ticketTypeTableName}`),
                error,
                expect.objectContaining({table: ticketTypeTableName}),
            );
        });

        it("throws InvalidScopeException when neither organization nor project is provided", async () => {
            const {db} = makeMockDb();

            const repository = new TicketTypeRepository(logger, db, actingUser);
            const input: CreateTicketType = {color: TicketTypeColorEnum.BLUE, name: "name"};

            await expect(repository.create(input)).rejects.toThrow(InvalidScopeException);
        });

        it("throws InvalidScopeException when both organization and project are provided", async () => {
            const {db} = makeMockDb();

            const repository = new TicketTypeRepository(logger, db, actingUser);
            const input: CreateTicketType = {
                color: TicketTypeColorEnum.BLUE,
                name: "name",
                organizationId: 1,
                projectId: 1,
            };

            await expect(repository.create(input)).rejects.toThrow(InvalidScopeException);
        });
    });

    describe("update", () => {
        it("updates and returns the ticket type", async () => {
            const {db, qb} = makeMockDb();
            qb.returning.mockResolvedValue([modelRow()]);

            const repository = new TicketTypeRepository(logger, db, actingUser);
            const input: UpdateTicketType = {color: TicketTypeColorEnum.BLUE, name: "name", organizationId: 1, projectId: null};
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

            const repository = new TicketTypeRepository(logger, db, actingUser);
            const input: UpdateTicketType = {color: TicketTypeColorEnum.BLUE, name: "name", organizationId: 1, projectId: null};

            await expect(repository.update(1, input)).rejects.toThrow(UpdateFailureException);
        });

        it("throws InvalidScopeException when neither organization nor project is provided", async () => {
            const {db} = makeMockDb();

            const repository = new TicketTypeRepository(logger, db, actingUser);
            const input: UpdateTicketType = {color: TicketTypeColorEnum.BLUE, name: "name", organizationId: null, projectId: null};

            await expect(repository.update(1, input)).rejects.toThrow(InvalidScopeException);
        });
    });

    describe("delete", () => {
        it("deletes and returns the ticket type", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());
            qb.del.mockResolvedValue(1);

            const repository = new TicketTypeRepository(logger, db, actingUser);
            const result = await repository.delete(1);

            expect(result).toEqual(expectedTicketType);
            expect(qb.del).toHaveBeenCalled();
            expect(logger.debug).toHaveBeenCalledWith(
                expect.stringContaining(`Deleting ${ticketTypeTableName}`),
                expect.objectContaining({table: ticketTypeTableName, id: 1}),
            );
        });

        it("throws DeletionFailureException when no row is deleted", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(modelRow());
            qb.del.mockResolvedValue(0);

            const repository = new TicketTypeRepository(logger, db, actingUser);

            await expect(repository.delete(1)).rejects.toThrow(DeletionFailureException);
        });

        it("throws NotFoundException when the type does not exist", async () => {
            const {db, qb} = makeMockDb();
            qb.first.mockResolvedValue(undefined);

            const repository = new TicketTypeRepository(logger, db, actingUser);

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
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organization = await organizationRepository.create({name: "Acme"}),
                users = new UserRepository(logger, db, actingUser),
                author = await users.create({organizationId: organization.id, name: "Alice"}),
                editor = await users.create({organizationId: organization.id, name: "Bob"});
            let currentUserId: number | null = author.id;
            const repository = new TicketTypeRepository(logger, db, {getCurrentUserId: () => currentUserId});

            const created = await repository.create({name: "Bug", color: TicketTypeColorEnum.RED, organizationId: organization.id});
            expect(created.createdByUserId).toBe(author.id);
            expect(created.updatedByUserId).toBe(author.id);

            currentUserId = editor.id;
            const updated = await repository.update(created.id, {
                name: "Bug", color: TicketTypeColorEnum.BLUE, organizationId: organization.id, projectId: null,
            });
            expect(updated.createdByUserId).toBe(author.id);
            expect(updated.updatedByUserId).toBe(editor.id);
        });

        it("leaves the audit columns null when nobody is identified", async () => {
            const organization = await new OrganizationRepository(logger, db, actingUser).create({name: "Acme"}),
                repository = new TicketTypeRepository(logger, db, actingUser);

            const created = await repository.create({name: "Bug", color: TicketTypeColorEnum.RED, organizationId: organization.id});
            expect(created.createdByUserId).toBeNull();
            expect(created.updatedByUserId).toBeNull();
        });

        it("creates a ticket type attached to an organization", async () => {
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organization = await organizationRepository.create({name: "Acme"}),
                repository = new TicketTypeRepository(logger, db, actingUser);

            const created = await repository.create({
                name: "Bug",
                color: TicketTypeColorEnum.RED,
                organizationId: organization.id,
            });

            expect(created.organizationId).toBe(organization.id);
            expect(created.projectId).toBeNull();
        });

        it("creates a ticket type attached to a project", async () => {
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organization = await organizationRepository.create({name: "Acme"}),
                projectRepository = new ProjectRepository(logger, db, actingUser),
                project = await projectRepository.create({organizationId: organization.id, name: "Website"}),
                repository = new TicketTypeRepository(logger, db, actingUser);

            const created = await repository.create({
                name: "Bug",
                color: TicketTypeColorEnum.RED,
                projectId: project.id,
            });

            expect(created.projectId).toBe(project.id);
            expect(created.organizationId).toBeNull();
        });

        it("rejects creating a ticket type attached to a non-existent organization", async () => {
            const repository = new TicketTypeRepository(logger, db, actingUser);

            await expect(
                repository.create({name: "Bug", color: TicketTypeColorEnum.RED, organizationId: 999}),
            ).rejects.toThrow(/FOREIGN KEY constraint failed/);
        });

        it("deletes a ticket type when its organization is deleted (ON DELETE CASCADE)", async () => {
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organization = await organizationRepository.create({name: "Acme"}),
                repository = new TicketTypeRepository(logger, db, actingUser);

            const created = await repository.create({
                name: "Bug",
                color: TicketTypeColorEnum.RED,
                organizationId: organization.id,
            });

            await organizationRepository.delete(organization.id);

            await expect(repository.get(created.id)).rejects.toThrow(NotFoundException);
        });

        it("derives the slug from the name", async () => {
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organization = await organizationRepository.create({name: "Acme"}),
                repository = new TicketTypeRepository(logger, db, actingUser);

            const created = await repository.create({
                name: "User Story",
                color: TicketTypeColorEnum.GREEN,
                organizationId: organization.id,
            });

            expect(created.slug).toBe("user-story");
        });

        it("rejects two ticket types sharing the same slug within the same organization", async () => {
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organization = await organizationRepository.create({name: "Acme"}),
                repository = new TicketTypeRepository(logger, db, actingUser);

            await repository.create({name: "Bug", color: TicketTypeColorEnum.RED, organizationId: organization.id});

            await expect(
                repository.create({name: "Bug", color: TicketTypeColorEnum.RED, organizationId: organization.id}),
            ).rejects.toThrow(/UNIQUE constraint failed/);
        });

        it("rejects two ticket types sharing the same slug within the same project", async () => {
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organization = await organizationRepository.create({name: "Acme"}),
                projectRepository = new ProjectRepository(logger, db, actingUser),
                project = await projectRepository.create({organizationId: organization.id, name: "Website"}),
                repository = new TicketTypeRepository(logger, db, actingUser);

            await repository.create({name: "Bug", color: TicketTypeColorEnum.RED, projectId: project.id});

            await expect(
                repository.create({name: "Bug", color: TicketTypeColorEnum.RED, projectId: project.id}),
            ).rejects.toThrow(/UNIQUE constraint failed/);
        });

        it("allows two ticket types sharing the same slug in different organizations", async () => {
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organizationA = await organizationRepository.create({name: "Acme"}),
                organizationB = await organizationRepository.create({name: "Globex"}),
                repository = new TicketTypeRepository(logger, db, actingUser);

            const typeA = await repository.create({name: "Bug", color: TicketTypeColorEnum.RED, organizationId: organizationA.id}),
                typeB = await repository.create({name: "Bug", color: TicketTypeColorEnum.RED, organizationId: organizationB.id});

            expect(typeA.slug).toBe("bug");
            expect(typeB.slug).toBe("bug");
        });

        it("allows two ticket types sharing the same slug between an organization and a project", async () => {
            const organizationRepository = new OrganizationRepository(logger, db, actingUser),
                organization = await organizationRepository.create({name: "Acme"}),
                projectRepository = new ProjectRepository(logger, db, actingUser),
                project = await projectRepository.create({organizationId: organization.id, name: "Website"}),
                repository = new TicketTypeRepository(logger, db, actingUser);

            const typeA = await repository.create({name: "Bug", color: TicketTypeColorEnum.RED, organizationId: organization.id}),
                typeB = await repository.create({name: "Bug", color: TicketTypeColorEnum.RED, projectId: project.id});

            expect(typeA.slug).toBe("bug");
            expect(typeB.slug).toBe("bug");
        });
    });
});
