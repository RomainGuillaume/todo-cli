import type { Id } from "../../../data/id.type.js";
import type { TicketFieldValues } from "../ticket-field-values.type.js";

export type CreateTicketRelation = {
	relationName: string;
	childTicketId: Id;
};

export type CreateTicket = {
	projectId: Id;
	ticketTypeId: Id;
	statusId: Id;
	title: string;
	content?: string;
	fields?: TicketFieldValues;
	relations?: CreateTicketRelation[];
};
