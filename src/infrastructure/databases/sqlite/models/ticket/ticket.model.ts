export const ticketTableName: string = "ticket";

export type TicketModel = {
	id?: number;
	project_id: number;
	ticket_type_id: number;
	status_id: number;
	title: string | null;
	content: string | null;
	fields: string;
	created_at?: Date | string;
	updated_at?: Date | string;
};
