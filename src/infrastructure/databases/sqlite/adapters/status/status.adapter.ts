import type { CreateStatus } from "../../../../../core/entities/status/create/create-status.entity.js";
import type { StatusModel } from "../../models/status/status.model.js";
import type { Id } from "../../../../../core/data/id.type.js";
import type { UpdateStatus } from "../../../../../core/entities/status/update/update-status.entity.js";
import type { Status } from "../../../../../core/entities/status/status.entity.js";
import { sanitizeString } from "../../../../../utils/sanitizer.js";

export const createStatusToPersistent = (
	value: CreateStatus,
	actingUserId: Id | null = null,
): StatusModel => {
	return {
		icon: value.icon,
		name: value.name,
		slug: sanitizeString(value.name),
		organization_id: value.organizationId ?? null,
		project_id: value.projectId ?? null,
		created_by_user_id: actingUserId,
		updated_by_user_id: actingUserId,
	};
};

export const updateStatusToPersistent = (
	value: UpdateStatus,
	actingUserId: Id | null = null,
): StatusModel => {
	return {
		icon: value.icon,
		name: value.name,
		slug: sanitizeString(value.name),
		organization_id: value.organizationId ?? null,
		project_id: value.projectId ?? null,
		updated_at: new Date().toISOString(),
		updated_by_user_id: actingUserId,
	};
};

export const persistentToStatus = (value: StatusModel): Status => {
	return {
		id: value.id!,
		icon: value.icon ?? "",
		slug: value.slug ?? "",
		name: value.name!,
		organizationId: value.organization_id ?? null,
		projectId: value.project_id ?? null,
		createdAt: new Date(value.created_at!),
		updatedAt: new Date(value.updated_at ?? value.created_at!),
		createdByUserId: value.created_by_user_id ?? null,
		updatedByUserId: value.updated_by_user_id ?? null,
	};
};
