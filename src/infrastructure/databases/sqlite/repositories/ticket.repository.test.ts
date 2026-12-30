import {describe, it, expect, beforeEach, afterEach} from "vitest";
import {TicketRepository} from "./ticket.repository.js";
import {UserRepository} from "./user.repository.js";
import {OrganizationRepository} from "./organization.repository.js";
import {ProjectRepository} from "./project.repository.js";
import {TicketTypeRepository} from "./ticket-type.repository.js";
import {StatusRepository} from "./status.repository.js";
import {DbSqliteClient} from "../db-sqlite-client.js";
import {Logger} from "../../../adapters/logger/logger.js";
import type {ActingUserPort} from "../../../../core/ports/acting-user/acting-user.port.js";
import type {ILoggerPort} from "../../../../core/ports/logger/logger-port.interface.js";
import {TicketTypeColorEnum} from "../../../../core/entities/ticket-type/ticket-type-color.enum.js";
import {NotFoundException} from "../../../../core/errors/resource/not-found.exception.js";
import {ScopeMismatchException} from "../../../../core/errors/validation/scope-mismatch.exception.js";

const actingUser: ActingUserPort = {getCurrentUserId: () => null};

describe("TicketRepository (SQLite integration)", () => {
    let db: DbSqliteClient;
    let logger: ILoggerPort;

    beforeEach(async () => {
        logger = new Logger("test");
        db = new DbSqliteClient(logger, {connection: {filename: ":memory:"}});
        await db.ensureReady();
    });

    afterEach(async () => {
        await db.destroy();
    });

    async function seed() {
        const organization = await new OrganizationRepository(logger, db, actingUser).create({name: "Acme"});
        const project = await new ProjectRepository(logger, db, actingUser).create({organizationId: organization.id, name: "Website"});
        const ticketType = await new TicketTypeRepository(logger, db, actingUser).create({
            name: "Bug",
            color: TicketTypeColorEnum.RED,
            organizationId: organization.id,
        });
        const status = await new StatusRepository(logger, db, actingUser).create({icon: "✅", name: "Done", organizationId: organization.id});

        return {organization, project, ticketType, status};
    }

    it("creates, reads, updates and deletes a ticket", async () => {
        const {project, ticketType, status} = await seed();
        const repository = new TicketRepository(logger, db, actingUser);

        const created = await repository.create({
            projectId: project.id,
            ticketTypeId: ticketType.id,
            statusId: status.id,
            title: "Fix the bug",
            content: "Something is broken",
            fields: {severity: "high"},
        });

        expect(created.title).toBe("Fix the bug");
        expect(created.fields).toEqual({severity: "high"});

        const found = await repository.get(created.id);
        expect(found).toEqual(created);

        const updated = await repository.update(created.id, {title: "Fix the critical bug"});
        expect(updated.title).toBe("Fix the critical bug");
        expect(updated.content).toBe("Something is broken");

        const deleted = await repository.delete(created.id);
        expect(deleted.id).toBe(created.id);

        await expect(repository.get(created.id)).rejects.toThrow(NotFoundException);
    });

    it("audits the acting user on create and only rewrites updatedByUserId on update", async () => {
        const {organization, project, ticketType, status} = await seed();
        const users = new UserRepository(logger, db, actingUser),
            author = await users.create({organizationId: organization.id, name: "Alice"}),
            editor = await users.create({organizationId: organization.id, name: "Bob"});
        let currentUserId: number | null = author.id;
        const repository = new TicketRepository(logger, db, {getCurrentUserId: () => currentUserId});

        const created = await repository.create({
            projectId: project.id, ticketTypeId: ticketType.id, statusId: status.id, title: "Audited",
        });
        expect(created.createdByUserId).toBe(author.id);
        expect(created.updatedByUserId).toBe(author.id);

        currentUserId = editor.id;
        const updated = await repository.update(created.id, {title: "Audited again"});
        expect(updated.createdByUserId).toBe(author.id);
        expect(updated.updatedByUserId).toBe(editor.id);
    });

    it("leaves the audit columns null when nobody is identified", async () => {
        const {project, ticketType, status} = await seed();
        const repository = new TicketRepository(logger, db, actingUser);

        const created = await repository.create({
            projectId: project.id, ticketTypeId: ticketType.id, statusId: status.id, title: "Anonymous",
        });
        expect(created.createdByUserId).toBeNull();
        expect(created.updatedByUserId).toBeNull();

        const updated = await repository.update(created.id, {title: "Still anonymous"});
        expect(updated.createdByUserId).toBeNull();
        expect(updated.updatedByUserId).toBeNull();
    });

    it("reads rows created before the audit columns existed as null", async () => {
        const {project, ticketType, status} = await seed();
        await db.getClient()("ticket").insert({
            project_id: project.id, ticket_type_id: ticketType.id, status_id: status.id, title: "Legacy", fields: "{}",
        });

        const [legacy] = (await new TicketRepository(logger, db, actingUser).find()).data;
        expect(legacy.createdByUserId).toBeNull();
        expect(legacy.updatedByUserId).toBeNull();
    });

    it("rejects a ticket whose type belongs to another organization", async () => {
        const {project, status} = await seed();
        const otherOrganization = await new OrganizationRepository(logger, db, actingUser).create({name: "Globex"});
        const otherType = await new TicketTypeRepository(logger, db, actingUser).create({
            name: "Epic",
            color: TicketTypeColorEnum.PURPLE,
            organizationId: otherOrganization.id,
        });
        const repository = new TicketRepository(logger, db, actingUser);

        await expect(
            repository.create({projectId: project.id, ticketTypeId: otherType.id, statusId: status.id, title: "Oops"}),
        ).rejects.toThrow(ScopeMismatchException);
    });

    it("rejects a ticket whose status belongs to another organization", async () => {
        const {project, ticketType} = await seed();
        const otherOrganization = await new OrganizationRepository(logger, db, actingUser).create({name: "Globex"});
        const otherStatus = await new StatusRepository(logger, db, actingUser).create({icon: "🚧", name: "Doing", organizationId: otherOrganization.id});
        const repository = new TicketRepository(logger, db, actingUser);

        await expect(
            repository.create({projectId: project.id, ticketTypeId: ticketType.id, statusId: otherStatus.id, title: "Oops"}),
        ).rejects.toThrow(ScopeMismatchException);
    });

    it("rejects updating a ticket to a status from another organization", async () => {
        const {project, ticketType, status} = await seed();
        const otherOrganization = await new OrganizationRepository(logger, db, actingUser).create({name: "Globex"});
        const otherStatus = await new StatusRepository(logger, db, actingUser).create({icon: "🚧", name: "Doing", organizationId: otherOrganization.id});
        const repository = new TicketRepository(logger, db, actingUser);

        const created = await repository.create({projectId: project.id, ticketTypeId: ticketType.id, statusId: status.id, title: "Fix"});

        await expect(repository.update(created.id, {statusId: otherStatus.id})).rejects.toThrow(ScopeMismatchException);
    });

    it("accepts a type/status attached to the ticket's project directly", async () => {
        const {organization, project} = await seed();
        const projectScopedType = await new TicketTypeRepository(logger, db, actingUser).create({
            name: "Task",
            color: TicketTypeColorEnum.BLUE,
            projectId: project.id,
        });
        const projectScopedStatus = await new StatusRepository(logger, db, actingUser).create({icon: "🆕", name: "New", projectId: project.id});
        const repository = new TicketRepository(logger, db, actingUser);

        const created = await repository.create({
            projectId: project.id,
            ticketTypeId: projectScopedType.id,
            statusId: projectScopedStatus.id,
            title: "Task ticket",
        });

        expect(created.projectId).toBe(project.id);
        void organization;
    });

    it("adds, lists and removes a child ticket relation", async () => {
        const {project, ticketType, status} = await seed();
        const repository = new TicketRepository(logger, db, actingUser);

        const epic = await repository.create({projectId: project.id, ticketTypeId: ticketType.id, statusId: status.id, title: "Epic"});
        const story = await repository.create({projectId: project.id, ticketTypeId: ticketType.id, statusId: status.id, title: "Story"});

        await repository.addRelation(epic.id, story.id, "UserStory");

        const relations = await repository.listRelations(epic.id);
        expect(relations).toHaveLength(1);
        expect(relations[0].relationName).toBe("UserStory");
        expect(relations[0].ticket.id).toBe(story.id);

        await repository.removeRelation(epic.id, story.id, "UserStory");
        expect(await repository.listRelations(epic.id)).toHaveLength(0);
    });

    it("deletes ticket_relation rows when the parent ticket is deleted (ON DELETE CASCADE)", async () => {
        const {project, ticketType, status} = await seed();
        const repository = new TicketRepository(logger, db, actingUser);

        const epic = await repository.create({projectId: project.id, ticketTypeId: ticketType.id, statusId: status.id, title: "Epic"});
        const story = await repository.create({projectId: project.id, ticketTypeId: ticketType.id, statusId: status.id, title: "Story"});

        await repository.addRelation(epic.id, story.id, "UserStory");
        await repository.delete(epic.id);

        const rows = await db.getClient()("ticket_relation").where({parent_ticket_id: epic.id});
        expect(rows).toHaveLength(0);
    });

    it("rejects creating a ticket for a non-existent project", async () => {
        const {ticketType, status} = await seed();
        const repository = new TicketRepository(logger, db, actingUser);

        await expect(
            repository.create({projectId: 999, ticketTypeId: ticketType.id, statusId: status.id, title: "Oops"}),
        ).rejects.toThrow(NotFoundException);
    });
});
