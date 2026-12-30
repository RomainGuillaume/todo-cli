import type { Ticket } from "../ticket.entity.js";

export type TicketChild = {
	relationName: string;
	ticket: Ticket;
};
