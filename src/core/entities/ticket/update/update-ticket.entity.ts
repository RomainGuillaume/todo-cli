import type { Id } from "../../../data/id.type.js";
import type { TicketFieldValues } from "../ticket-field-values.type.js";
import type { CreateTicketRelation } from "../create/create-ticket.entity.js";

export type UpdateTicket = {
	statusId?: Id;
	title?: string;
	content?: string;
	fields?: TicketFieldValues;
	/** Set by the use-case (ADR-0008), never computed by the repository. Unchanged when omitted. */
	broken?: boolean;
	relations?: CreateTicketRelation[];
};
