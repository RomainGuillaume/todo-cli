import type { Ticket } from "../ticket.entity.js";

export type TicketRelation = {
	relationName: string;
	ticket: Ticket;
};
