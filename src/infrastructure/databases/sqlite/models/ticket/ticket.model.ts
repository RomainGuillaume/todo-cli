export const ticketTableName: string = "ticket";

export type TicketModel = {
	id?: number;
	project_id: number;
	ticket_type_id: number;
	status_id: number;
	title: string | null;
	content: string | null;
	fields: string;
	broken?: number | boolean;
	created_by_user_id?: number | null;
	updated_by_user_id?: number | null;
	created_at?: Date | string;
	updated_at?: Date | string;
};
