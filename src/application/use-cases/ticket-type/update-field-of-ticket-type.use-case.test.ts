import {describe, expect, it, vi} from "vitest";
import {UpdateFieldOfTicketTypeUseCase} from "./update-field-of-ticket-type.use-case";
import {NotFoundException} from "../../../core/errors/resource/not-found.exception";
import {TicketFieldTypeEnum} from "../../../core/entities/ticket-field/ticket-field-type.enum";
import type {TicketFieldRepositoryPort} from "../../../core/ports/repositories/ticket-field.repository.port";
import type {TicketRepositoryPort} from "../../../core/ports/repositories/ticket.repository.port";
import type {Ticket} from "../../../core/entities/ticket/ticket.entity";
import type {TicketField} from "../../../core/entities/ticket-field/ticket-field.entity";

function makeTicket(overrides: Partial<Ticket>): Ticket {
	return {
		id: 1, projectId: 1, ticketTypeId: 1, statusId: 1, title: "t", content: "",
		fields: {}, createdAt: new Date(), updatedAt: new Date(), createdByUserId: null, updatedByUserId: null, broken: false, ...overrides,
	};
}

function makeField(overrides: Partial<TicketField>): TicketField {
	return {
		id: 5, type: TicketFieldTypeEnum.STRING, name: "severity", label: "Severity",
		required: false, content: {_value: null}, ticketTypeId: 1, createdAt: new Date(), updatedAt: new Date(),
		...overrides,
	};
}

function setup(field: TicketField | null, tickets: Ticket[] = []) {
	let current = field;
	const fieldRepository = {
		get: vi.fn().mockResolvedValue(field),
		update: vi.fn().mockImplementation(async (_id, value) => (current = {...field, ...value} as TicketField)),
		find: vi.fn().mockImplementation(async () => ({data: current ? [current] : []})),
	} as unknown as TicketFieldRepositoryPort;
	const ticketRepository = {
		find: vi.fn().mockResolvedValue({data: tickets}),
		update: vi.fn().mockResolvedValue(tickets[0]),
	} as unknown as TicketRepositoryPort;

	return {fieldRepository, ticketRepository, useCase: new UpdateFieldOfTicketTypeUseCase(fieldRepository, ticketRepository)};
}

describe("UpdateFieldOfTicketTypeUseCase", () => {
	it("throws NotFoundException when the field does not exist", async () => {
		const {useCase} = setup(null);

		await expect(useCase.execute(5, {label: "x"})).rejects.toThrow(NotFoundException);
	});

	it("changes the label only, keeping the stored key and the other properties, without touching tickets", async () => {
		const {useCase, fieldRepository, ticketRepository} = setup(
			makeField({required: true, content: {_value: "high"}}), [makeTicket({id: 10, fields: {severity: "low"}})],
		);

		await useCase.execute(5, {label: "Gravity"});

		expect(fieldRepository.update).toHaveBeenCalledWith(5, {
			name: "severity", label: "Gravity", required: true, type: TicketFieldTypeEnum.STRING,
			content: {_value: "high"}, ticketTypeId: 1,
		});
		expect(ticketRepository.update).not.toHaveBeenCalled();
	});

	it("accepts making a field required without a default value and flags the tickets lacking it broken", async () => {
		const lacking = makeTicket({id: 10, fields: {other: 1}});
		const filled = makeTicket({id: 11, fields: {severity: "low"}});
		const otherType = makeTicket({id: 20, ticketTypeId: 2, fields: {}});
		const {useCase, fieldRepository, ticketRepository} = setup(makeField({}), [lacking, filled, otherType]);

		await useCase.execute(5, {required: true});

		expect(fieldRepository.update).toHaveBeenCalled();
		expect(ticketRepository.update).toHaveBeenCalledTimes(1);
		expect(ticketRepository.update).toHaveBeenCalledWith(10, {fields: {other: 1}, broken: true});
	});

	it("accepts clearing the default value of a required field without touching tickets", async () => {
		const {useCase, fieldRepository, ticketRepository} = setup(
			makeField({required: true, content: {_value: "high"}}), [makeTicket({id: 10, fields: {severity: "low"}})],
		);

		await useCase.execute(5, {defaultValue: null});

		expect(fieldRepository.update).toHaveBeenCalledWith(5, expect.objectContaining({content: {_value: null}}));
		expect(ticketRepository.update).not.toHaveBeenCalled();
	});

	it("repairs the broken tickets when a field becomes optional", async () => {
		const {useCase, ticketRepository} = setup(
			makeField({required: true}), [makeTicket({id: 10, fields: {}, broken: true}), makeTicket({id: 11, fields: {severity: "x"}})],
		);

		await useCase.execute(5, {required: false});

		expect(ticketRepository.update).toHaveBeenCalledTimes(1);
		expect(ticketRepository.update).toHaveBeenCalledWith(10, {fields: {}, broken: false});
	});

	it("does not touch tickets that already have a value when the default value changes", async () => {
		const {useCase, fieldRepository, ticketRepository} = setup(
			makeField({required: true, content: {_value: "high"}}), [makeTicket({id: 10, fields: {severity: "low"}})],
		);

		await useCase.execute(5, {defaultValue: "medium"});

		expect(fieldRepository.update).toHaveBeenCalledWith(5, expect.objectContaining({content: {_value: "medium"}}));
		expect(ticketRepository.find).not.toHaveBeenCalled();
		expect(ticketRepository.update).not.toHaveBeenCalled();
	});

	it("gives the default value to tickets of the type that have no entry when the field becomes required", async () => {
		const empty = makeTicket({id: 10, fields: {other: 1}});
		const filled = makeTicket({id: 12, fields: {severity: "low"}});
		const otherType = makeTicket({id: 20, ticketTypeId: 2, fields: {}});
		const {useCase, ticketRepository} = setup(makeField({}), [empty, filled, otherType]);

		await useCase.execute(5, {required: true, defaultValue: "medium"});

		expect(ticketRepository.update).toHaveBeenCalledTimes(1);
		expect(ticketRepository.update).toHaveBeenCalledWith(10, {fields: {other: 1, severity: "medium"}, broken: false});
	});

	it("keeps an explicit null value and only fills the missing keys when the field becomes required (B5, ADR-0008)", async () => {
		const missingKey = makeTicket({id: 10, fields: {other: 1}});
		const explicitNull = makeTicket({id: 11, fields: {severity: null}});
		const {useCase, ticketRepository} = setup(makeField({}), [missingKey, explicitNull]);

		await useCase.execute(5, {required: true, defaultValue: "medium"});

		expect(ticketRepository.update).toHaveBeenCalledTimes(1);
		expect(ticketRepository.update).toHaveBeenCalledWith(10, {fields: {other: 1, severity: "medium"}, broken: false});
		expect(ticketRepository.update).not.toHaveBeenCalledWith(11, expect.anything());
	});

	it("does not convert the stored values when the type changes", async () => {
		const {useCase, fieldRepository, ticketRepository} = setup(makeField({}), [makeTicket({id: 10, fields: {severity: "3"}})]);

		await useCase.execute(5, {type: TicketFieldTypeEnum.NUMBER});

		expect(fieldRepository.update).toHaveBeenCalledWith(5, expect.objectContaining({type: TicketFieldTypeEnum.NUMBER}));
		expect(ticketRepository.update).not.toHaveBeenCalled();
	});
});
