import {describe, expect, it, vi} from "vitest";
import {CreateTicketUseCase} from "./create-ticket.use-case";
import type {TicketRepositoryPort} from "../../../core/ports/repositories/ticket.repository.port";
import type {Ticket} from "../../../core/entities/ticket/ticket.entity";
import type {TicketFieldRepositoryPort} from "../../../core/ports/repositories/ticket-field.repository.port";
import type {TicketField} from "../../../core/entities/ticket-field/ticket-field.entity";
import {TicketFieldTypeEnum} from "../../../core/entities/ticket-field/ticket-field-type.enum";

const baseTicket: Ticket = {
	id: 1,
	projectId: 1,
	ticketTypeId: 1,
	statusId: 1,
	title: "Fix it",
	content: "",
	fields: {},
	createdAt: new Date(),
	updatedAt: new Date(),
	createdByUserId: null,
	updatedByUserId: null,
	broken: false,
};

function makeRepository(): TicketRepositoryPort {
	return {
		get: vi.fn(),
		find: vi.fn(),
		create: vi.fn().mockResolvedValue(baseTicket),
		update: vi.fn(),
		delete: vi.fn(),
		addRelation: vi.fn().mockResolvedValue(undefined),
		removeRelation: vi.fn(),
		listRelations: vi.fn(),
	};
}

function makeField(overrides: Partial<TicketField>): TicketField {
	return {
		id: 5, type: TicketFieldTypeEnum.STRING, name: "severity", label: "Severity",
		required: true, content: {_value: null}, ticketTypeId: 1, createdAt: new Date(), updatedAt: new Date(),
		...overrides,
	};
}

function makeFieldRepository(fields: TicketField[] = []): TicketFieldRepositoryPort {
	return {find: vi.fn().mockResolvedValue({data: fields})} as unknown as TicketFieldRepositoryPort;
}

describe("CreateTicketUseCase", () => {
	it("creates a ticket without attaching any relation when none is given", async () => {
		const repository = makeRepository();
		const useCase = new CreateTicketUseCase(repository, makeFieldRepository());

		const result = await useCase.execute({projectId: 1, ticketTypeId: 1, statusId: 1, title: "Fix it"});

		expect(result).toBe(baseTicket);
		expect(repository.addRelation).not.toHaveBeenCalled();
	});

	it("attaches every declared relation after creation", async () => {
		const repository = makeRepository();
		const useCase = new CreateTicketUseCase(repository, makeFieldRepository());

		await useCase.execute({
			projectId: 1, ticketTypeId: 1, statusId: 1, title: "Fix it",
			relations: [{relationName: "blocks", childTicketId: 2}, {relationName: "blocks", childTicketId: 3}],
		});

		expect(repository.addRelation).toHaveBeenNthCalledWith(1, baseTicket.id, 2, "blocks");
		expect(repository.addRelation).toHaveBeenNthCalledWith(2, baseTicket.id, 3, "blocks");
	});

	it("creates a ticket broken when a required field of its type has no value", async () => {
		const repository = makeRepository();
		const useCase = new CreateTicketUseCase(repository, makeFieldRepository([makeField({})]));

		await useCase.execute({projectId: 1, ticketTypeId: 1, statusId: 1, title: "Fix it", fields: {}});

		expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({broken: true}));
	});

	it("creates a ticket that is not broken once every required field has a value", async () => {
		const repository = makeRepository();
		const useCase = new CreateTicketUseCase(repository, makeFieldRepository([makeField({})]));

		await useCase.execute({projectId: 1, ticketTypeId: 1, statusId: 1, title: "Fix it", fields: {severity: "high"}});

		expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({broken: false}));
	});

	it("only considers the required fields of the ticket's own type", async () => {
		const repository = makeRepository();
		const useCase = new CreateTicketUseCase(repository, makeFieldRepository([makeField({ticketTypeId: 2})]));

		await useCase.execute({projectId: 1, ticketTypeId: 1, statusId: 1, title: "Fix it"});

		expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({broken: false}));
	});

	it("is independent of the status", async () => {
		const repository = makeRepository();
		const useCase = new CreateTicketUseCase(repository, makeFieldRepository([makeField({})]));

		await useCase.execute({projectId: 1, ticketTypeId: 1, statusId: 99, title: "Done already"});

		expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({statusId: 99, broken: true}));
	});
});
