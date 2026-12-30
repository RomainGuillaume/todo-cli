import type { CreateTicket } from "../../../../../core/entities/ticket/create/create-ticket.entity.js";
import type { TicketModel } from "../../models/ticket/ticket.model.js";
import type { UpdateTicket } from "../../../../../core/entities/ticket/update/update-ticket.entity.js";
import type { Ticket } from "../../../../../core/entities/ticket/ticket.entity.js";

export const createTicketToPersistent = (value: CreateTicket): TicketModel => {
	return {
		project_id: value.projectId,
		ticket_type_id: value.ticketTypeId,
		status_id: value.statusId,
		title: value.title,
		content: value.content ?? "",
		fields: JSON.stringify(value.fields ?? {}),
	};
};

export const updateTicketToPersistent = (value: UpdateTicket, current: Ticket): Partial<TicketModel> => {
	return {
		status_id: value.statusId ?? current.statusId,
		title: value.title ?? current.title,
		content: value.content ?? current.content,
		fields: JSON.stringify(value.fields ?? current.fields),
		updated_at: new Date().toISOString(),
	};
};

export const persistentToTicket = (value: TicketModel): Ticket => {
	return {
		id: value.id!,
		projectId: value.project_id,
		ticketTypeId: value.ticket_type_id,
		statusId: value.status_id,
		title: value.title ?? "",
		content: value.content ?? "",
		fields: JSON.parse(value.fields || "{}"),
		createdAt: new Date(value.created_at!),
		updatedAt: new Date(value.updated_at ?? value.created_at!),
	};
};
