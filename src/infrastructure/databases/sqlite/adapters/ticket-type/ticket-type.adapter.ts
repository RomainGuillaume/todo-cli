import type { CreateTicketType } from "../../../../../core/entities/ticket-type/create/create-ticket-type.entity.js";
import type { TicketTypeModel } from "../../models/ticket-type/ticket-type.model.js";
import type { UpdateTicketType } from "../../../../../core/entities/ticket-type/update/update-ticket-type.entity.js";
import type { Id } from "../../../../../core/data/id.type.js";
import type { TicketType } from "../../../../../core/entities/ticket-type/ticket-type.entity.js";
import type { TicketTypeColorEnum } from "../../../../../core/entities/ticket-type/ticket-type-color.enum.js";
import { sanitizeString } from "../../../../../utils/sanitizer.js";

export const createTicketTypeToPersistent = (
	value: CreateTicketType,
	actingUserId: Id | null = null,
): TicketTypeModel => {
	return {
		name: value.name,
		slug: sanitizeString(value.name),
		color: value.color,
		organization_id: value.organizationId ?? null,
		project_id: value.projectId ?? null,
		created_by_user_id: actingUserId,
		updated_by_user_id: actingUserId,
	};
};

export const updateTicketTypeToPersistent = (
	value: UpdateTicketType,
	actingUserId: Id | null = null,
): TicketTypeModel => {
	return {
		name: value.name,
		slug: sanitizeString(value.name),
		color: value.color,
		organization_id: value.organizationId ?? null,
		project_id: value.projectId ?? null,
		updated_at: new Date().toISOString(),
		updated_by_user_id: actingUserId,
	};
};

export const persistentToTicketType = (value: TicketTypeModel): TicketType => {
	return {
		id: value.id!,
		color: (value.color ?? "blue") as TicketTypeColorEnum,
		name: value.name!,
		slug: value.slug ?? "",
		organizationId: value.organization_id ?? null,
		projectId: value.project_id ?? null,
		createdAt: new Date(value.created_at!),
		updatedAt: new Date(value.updated_at ?? value.created_at!),
		createdByUserId: value.created_by_user_id ?? null,
		updatedByUserId: value.updated_by_user_id ?? null,
	};
};
