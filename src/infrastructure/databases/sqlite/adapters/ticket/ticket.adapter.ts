import type { CreateTicket } from "../../../../../core/entities/ticket/create/create-ticket.entity.js";
import type { TicketModel } from "../../models/ticket/ticket.model.js";
import type { UpdateTicket } from "../../../../../core/entities/ticket/update/update-ticket.entity.js";
import type { Id } from "../../../../../core/data/id.type.js";
import type { Ticket } from "../../../../../core/entities/ticket/ticket.entity.js";

export const createTicketToPersistent = (value: CreateTicket, actingUserId: Id | null = null): TicketModel => {
	return {
		project_id: value.projectId,
		ticket_type_id: value.ticketTypeId,
		status_id: value.statusId,
		title: value.title,
		content: value.content ?? "",
		fields: JSON.stringify(value.fields ?? {}),
		broken: value.broken ?? false,
		created_by_user_id: actingUserId,
		updated_by_user_id: actingUserId,
	};
};

export const updateTicketToPersistent = (
	value: UpdateTicket,
	current: Ticket,
	actingUserId: Id | null = null,
): Partial<TicketModel> => {
	return {
		status_id: value.statusId ?? current.statusId,
		title: value.title ?? current.title,
		content: value.content ?? current.content,
		fields: JSON.stringify(value.fields ?? current.fields),
		broken: value.broken ?? current.broken,
		updated_at: new Date().toISOString(),
		updated_by_user_id: actingUserId,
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
		broken: Boolean(value.broken),
		createdAt: new Date(value.created_at!),
		updatedAt: new Date(value.updated_at ?? value.created_at!),
		createdByUserId: value.created_by_user_id ?? null,
		updatedByUserId: value.updated_by_user_id ?? null,
	};
};
