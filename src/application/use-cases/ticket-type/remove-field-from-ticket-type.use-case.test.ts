import {describe, expect, it, vi} from "vitest";
import {RemoveFieldFromTicketTypeUseCase} from "./remove-field-from-ticket-type.use-case";
import {TicketFieldTypeEnum} from "../../../core/entities/ticket-field/ticket-field-type.enum";
import type {TicketFieldRepositoryPort} from "../../../core/ports/repositories/ticket-field.repository.port";
import type {TicketRepositoryPort} from "../../../core/ports/repositories/ticket.repository.port";
import type {Ticket} from "../../../core/entities/ticket/ticket.entity";
import type {TicketField} from "../../../core/entities/ticket-field/ticket-field.entity";

function makeTicket(overrides: Partial<Ticket>): Ticket {
	return {
		id: 1, projectId: 1, ticketTypeId: 1, statusId: 1, title: "t", content: "",
		fields: {}, createdAt: new Date(), updatedAt: new Date(),
		createdByUserId: null, updatedByUserId: null, ...overrides,
	};
}

const field: TicketField = {
	id: 1, type: TicketFieldTypeEnum.STRING, name: "severity", label: "Severity",
	required: false, content: {_value: null}, ticketTypeId: 1, createdAt: new Date(), updatedAt: new Date(),
};

describe("RemoveFieldFromTicketTypeUseCase", () => {
	it("deletes the field and strips its key from every ticket of that type", async () => {
		const fieldRepository = {
			get: vi.fn().mockResolvedValue(field),
			delete: vi.fn().mockResolvedValue(field),
		} as unknown as TicketFieldRepositoryPort;
		const withField = makeTicket({id: 10, ticketTypeId: 1, fields: {severity: "high", other: 1}});
		const withoutField = makeTicket({id: 11, ticketTypeId: 1, fields: {other: 2}});
		const otherType = makeTicket({id: 20, ticketTypeId: 2, fields: {severity: "low"}});
		const ticketRepository = {
			find: vi.fn().mockResolvedValue({data: [withField, withoutField, otherType]}),
			update: vi.fn().mockResolvedValue(withField),
		} as unknown as TicketRepositoryPort;
		const useCase = new RemoveFieldFromTicketTypeUseCase(fieldRepository, ticketRepository);

		const result = await useCase.execute(1);

		expect(result).toBe(field);
		expect(fieldRepository.delete).toHaveBeenCalledWith(1);
		expect(ticketRepository.update).toHaveBeenCalledTimes(1);
		expect(ticketRepository.update).toHaveBeenCalledWith(10, {fields: {other: 1}});
	});
});
