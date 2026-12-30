import {describe, expect, it, vi} from "vitest";
import {AddFieldToTicketTypeUseCase} from "./add-field-to-ticket-type.use-case";
import {MissingDefaultValueException} from "../../../core/errors/validation/missing-default-value.exception";
import {TicketFieldTypeEnum} from "../../../core/entities/ticket-field/ticket-field-type.enum";
import type {TicketFieldRepositoryPort} from "../../../core/ports/repositories/ticket-field.repository.port";
import type {TicketRepositoryPort} from "../../../core/ports/repositories/ticket.repository.port";
import type {Ticket} from "../../../core/entities/ticket/ticket.entity";
import type {TicketField} from "../../../core/entities/ticket-field/ticket-field.entity";

function makeTicket(overrides: Partial<Ticket>): Ticket {
	return {
		id: 1, projectId: 1, ticketTypeId: 1, statusId: 1, title: "t", content: "",
		fields: {}, createdAt: new Date(), updatedAt: new Date(), createdByUserId: null, updatedByUserId: null, ...overrides,
	};
}

function makeField(overrides: Partial<TicketField>): TicketField {
	return {
		id: 1, type: TicketFieldTypeEnum.STRING, name: "severity", label: "Severity",
		required: false, content: {_value: null}, ticketTypeId: 1, createdAt: new Date(), updatedAt: new Date(),
		...overrides,
	};
}

describe("AddFieldToTicketTypeUseCase", () => {
	it("rejects a required field without a default value", async () => {
		const fieldRepository = {create: vi.fn()} as unknown as TicketFieldRepositoryPort;
		const ticketRepository = {find: vi.fn()} as unknown as TicketRepositoryPort;
		const useCase = new AddFieldToTicketTypeUseCase(fieldRepository, ticketRepository);

		await expect(useCase.execute(1, {
			label: "Severity", required: true, type: TicketFieldTypeEnum.STRING, content: {_value: null},
		})).rejects.toThrow(MissingDefaultValueException);

		expect(fieldRepository.create).not.toHaveBeenCalled();
	});

	it("creates the field and retro-applies its default value to existing tickets of that type", async () => {
		const createdField = makeField({required: true, content: {_value: "high"}});
		const fieldRepository = {create: vi.fn().mockResolvedValue(createdField)} as unknown as TicketFieldRepositoryPort;
		const matchingTicket = makeTicket({id: 10, ticketTypeId: 1, fields: {other: 1}});
		const otherTypeTicket = makeTicket({id: 20, ticketTypeId: 2});
		const ticketRepository = {
			find: vi.fn().mockResolvedValue({data: [matchingTicket, otherTypeTicket]}),
			update: vi.fn().mockResolvedValue(matchingTicket),
		} as unknown as TicketRepositoryPort;
		const useCase = new AddFieldToTicketTypeUseCase(fieldRepository, ticketRepository);

		await useCase.execute(1, {label: "Severity", required: true, type: TicketFieldTypeEnum.STRING, content: {_value: "high"}});

		expect(ticketRepository.update).toHaveBeenCalledTimes(1);
		expect(ticketRepository.update).toHaveBeenCalledWith(10, {fields: {other: 1, severity: "high"}});
	});

	it("leaves the field absent on existing tickets when no default value is given for an optional field", async () => {
		const createdField = makeField({required: false, content: {_value: null}});
		const fieldRepository = {create: vi.fn().mockResolvedValue(createdField)} as unknown as TicketFieldRepositoryPort;
		const matchingTicket = makeTicket({id: 10, ticketTypeId: 1, fields: {}});
		const ticketRepository = {
			find: vi.fn().mockResolvedValue({data: [matchingTicket]}),
			update: vi.fn().mockResolvedValue(matchingTicket),
		} as unknown as TicketRepositoryPort;
		const useCase = new AddFieldToTicketTypeUseCase(fieldRepository, ticketRepository);

		await useCase.execute(1, {label: "Severity", required: false, type: TicketFieldTypeEnum.STRING, content: {_value: null}});

		expect(ticketRepository.update).toHaveBeenCalledWith(10, {fields: {}});
	});
});
