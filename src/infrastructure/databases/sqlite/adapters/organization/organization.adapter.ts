import type { CreateOrganization } from "../../../../../core/entities/organization/create/create-organization.entity.js";
import type { OrganizationModel } from "../../models/organization/organization.model.js";
import type { Id } from "../../../../../core/data/id.type.js";
import type { UpdateOrganization } from "../../../../../core/entities/organization/update/update-organization.entity.js";
import type { Organization } from "../../../../../core/entities/organization/organization.entity.js";
import { sanitizeString } from "../../../../../utils/sanitizer.js";

export const createOrganizationToPersistent = (
	value: CreateOrganization,
	actingUserId: Id | null = null,
): OrganizationModel => {
	return {
		name: value.name,
		slug: sanitizeString(value.name),
		created_by_user_id: actingUserId,
		updated_by_user_id: actingUserId,
	};
};

export const updateOrganizationToPersistent = (
	value: UpdateOrganization,
	actingUserId: Id | null = null,
): OrganizationModel => {
	return {
		name: value.name,
		slug: sanitizeString(value.name),
		updated_at: new Date().toISOString(),
		updated_by_user_id: actingUserId,
	};
};

export const persistentToOrganization = (value: OrganizationModel): Organization => {
	return {
		id: value.id!,
		name: value.name!,
		slug: value.slug!,
		createdAt: new Date(value.created_at!),
		updatedAt: new Date(value.updated_at ?? value.created_at!),
		createdByUserId: value.created_by_user_id ?? null,
		updatedByUserId: value.updated_by_user_id ?? null,
	};
};
