import type { CreateOrganization } from "../../../../../core/entities/organization/create/create-organization.entity.js";
import type { OrganizationModel } from "../../models/organization/organization.model.js";
import type { UpdateOrganization } from "../../../../../core/entities/organization/update/update-organization.entity.js";
import type { Organization } from "../../../../../core/entities/organization/organization.entity.js";
import { sanitizeString } from "../../../../../utils/sanitizer.js";

export const createOrganizationToPersistent = (value: CreateOrganization): OrganizationModel => {
	return {
		name: value.name,
		slug: sanitizeString(value.name),
	};
};

export const updateOrganizationToPersistent = (value: UpdateOrganization): OrganizationModel => {
	return {
		name: value.name,
		slug: sanitizeString(value.name),
		updated_at: new Date().toISOString(),
	};
};

export const persistentToOrganization = (value: OrganizationModel): Organization => {
	return {
		id: value.id!,
		name: value.name!,
		slug: value.slug!,
		createdAt: new Date(value.created_at!),
		updatedAt: new Date(value.updated_at ?? value.created_at!),
	};
};
