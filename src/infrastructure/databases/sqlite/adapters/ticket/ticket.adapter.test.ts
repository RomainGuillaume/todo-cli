import {describe, expect, it} from "vitest";
import {createTicketToPersistent, persistentToTicket, updateTicketToPersistent} from "./ticket.adapter";
import type {Ticket} from "../../../../../core/entities/ticket/ticket.entity";

const current: Ticket = {
	id: 1, projectId: 1, ticketTypeId: 1, statusId: 1, title: "t", content: "", fields: {},
	createdAt: new Date(), updatedAt: new Date(), createdByUserId: null, updatedByUserId: null, broken: true,
};

describe("ticket adapter, broken indicator", () => {
	it("persists broken on creation, false by default", () => {
		expect(createTicketToPersistent({projectId: 1, ticketTypeId: 1, statusId: 1, title: "t"}).broken).toBe(false);
		expect(createTicketToPersistent({projectId: 1, ticketTypeId: 1, statusId: 1, title: "t", broken: true}).broken).toBe(true);
	});

	it("keeps the current broken value on update unless the use-case sets one", () => {
		expect(updateTicketToPersistent({title: "x"}, current).broken).toBe(true);
		expect(updateTicketToPersistent({broken: false}, current).broken).toBe(false);
	});

	it("reads broken back as a boolean, whatever the engine returns (0/1 or true/false)", () => {
		const row = {project_id: 1, ticket_type_id: 1, status_id: 1, title: "t", content: "", fields: "{}", created_at: new Date().toISOString()};

		expect(persistentToTicket({...row, broken: 1}).broken).toBe(true);
		expect(persistentToTicket({...row, broken: 0}).broken).toBe(false);
		expect(persistentToTicket({...row, broken: true}).broken).toBe(true);
		expect(persistentToTicket(row).broken).toBe(false);
	});
});
