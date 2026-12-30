import type { Id } from "../../../data/id.type.js";

export type TicketRelation = {
	parentTicketId: Id;
	childTicketId: Id;
	relationName: string;
};
