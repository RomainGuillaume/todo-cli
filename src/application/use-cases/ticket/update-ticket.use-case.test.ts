import {describe, expect, it, vi} from "vitest";
import {UpdateTicketUseCase} from "./update-ticket.use-case";
import type {TicketRepositoryPort} from "../../../core/ports/repositories/ticket.repository.port";
import type {Ticket} from "../../../core/entities/ticket/ticket.entity";
import type {TicketFieldRepositoryPort} from "../../../core/ports/repositories/ticket-field.repository.port";
import type {TicketField} from "../../../core/entities/ticket-field/ticket-field.entity";
import {TicketFieldTypeEnum} from "../../../core/entities/ticket-field/ticket-field-type.enum";
import {NotFoundException} from "../../../core/errors/resource/not-found.exception";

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
		get: vi.fn().mockResolvedValue(baseTicket),
		find: vi.fn(),
		create: vi.fn(),
		update: vi.fn().mockResolvedValue(baseTicket),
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

describe("UpdateTicketUseCase", () => {
	it("updates a ticket without attaching any relation when none is given", async () => {
		const repository = makeRepository();
		const useCase = new UpdateTicketUseCase(repository, makeFieldRepository());

		const result = await useCase.execute(1, {title: "New title"});

		expect(result).toBe(baseTicket);
		expect(repository.addRelation).not.toHaveBeenCalled();
	});

	it("additively attaches every declared relation after the update", async () => {
		const repository = makeRepository();
		const useCase = new UpdateTicketUseCase(repository, makeFieldRepository());

		await useCase.execute(1, {relations: [{relationName: "blocks", childTicketId: 2}]});

		expect(repository.addRelation).toHaveBeenCalledWith(baseTicket.id, 2, "blocks");
	});

	it("throws NotFoundException when the ticket does not exist", async () => {
		const repository = makeRepository();
		(repository.get as ReturnType<typeof vi.fn>).mockResolvedValue(null);
		const useCase = new UpdateTicketUseCase(repository, makeFieldRepository());

		await expect(useCase.execute(1, {title: "x"})).rejects.toThrow(NotFoundException);
		expect(repository.update).not.toHaveBeenCalled();
	});

	it("flags the ticket broken when a required field has no value", async () => {
		const repository = makeRepository();
		const useCase = new UpdateTicketUseCase(repository, makeFieldRepository([makeField({})]));

		await useCase.execute(1, {title: "New title"});

		expect(repository.update).toHaveBeenCalledWith(1, expect.objectContaining({title: "New title", broken: true}));
	});

	it("repairs a broken ticket once the missing field is filled in", async () => {
		const repository = makeRepository();
		(repository.get as ReturnType<typeof vi.fn>).mockResolvedValue({...baseTicket, broken: true});
		const useCase = new UpdateTicketUseCase(repository, makeFieldRepository([makeField({})]));

		await useCase.execute(1, {fields: {severity: "high"}});

		expect(repository.update).toHaveBeenCalledWith(1, expect.objectContaining({fields: {severity: "high"}, broken: false}));
	});

	it("keeps the existing values when the payload carries no fields", async () => {
		const repository = makeRepository();
		(repository.get as ReturnType<typeof vi.fn>).mockResolvedValue({...baseTicket, fields: {severity: "low"}});
		const useCase = new UpdateTicketUseCase(repository, makeFieldRepository([makeField({})]));

		await useCase.execute(1, {title: "x"});

		expect(repository.update).toHaveBeenCalledWith(1, expect.objectContaining({broken: false}));
	});

	it("only considers the required fields of the ticket's own type and ignores the status", async () => {
		const repository = makeRepository();
		const useCase = new UpdateTicketUseCase(repository, makeFieldRepository([makeField({ticketTypeId: 2}), makeField({id: 6, name: "owner", ticketTypeId: 1, required: false})]));

		await useCase.execute(1, {statusId: 7});

		expect(repository.update).toHaveBeenCalledWith(1, expect.objectContaining({statusId: 7, broken: false}));
	});
});
