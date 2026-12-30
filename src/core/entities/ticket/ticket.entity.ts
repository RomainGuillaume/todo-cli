import type { Entity } from "../entity.type.js";
import type { Id } from "../../data/id.type.js";
import type { TicketFieldValues } from "./ticket-field-values.type.js";

export type Ticket = Entity & {
	projectId: Id;
	ticketTypeId: Id;
	statusId: Id;
	title: string;
	content: string;
	fields: TicketFieldValues;
	createdByUserId: Id | null;
	updatedByUserId: Id | null;
};
