export const ticketTypeTableName: string = "ticket_type";

export type TicketTypeModel = {
	id?: number;
	name: string | null;
	slug?: string | null;
	color: "red" | "orange" | "yellow" | "green" | "blue" | "purple" | "brown" | "white" | "black" | null;
	organization_id?: number | null;
	project_id?: number | null;
	created_by_user_id?: number | null;
	updated_by_user_id?: number | null;
	created_at?: Date | string;
	updated_at?: Date | string;
};
