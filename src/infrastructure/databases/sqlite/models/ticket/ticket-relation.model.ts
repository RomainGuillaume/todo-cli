export const ticketRelationTableName: string = "ticket_relation";

export type TicketRelationModel = {
	parent_ticket_id: number;
	child_ticket_id: number;
	relation_name: string;
};
