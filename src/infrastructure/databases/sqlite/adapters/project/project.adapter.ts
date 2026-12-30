import type { CreateProject } from "../../../../../core/entities/project/create/create-project.entity.js";
import type { ProjectModel } from "../../models/project/project.model.js";
import type { Id } from "../../../../../core/data/id.type.js";
import type { UpdateProject } from "../../../../../core/entities/project/update/update-project.entity.js";
import type { Project } from "../../../../../core/entities/project/project.entity.js";
import { sanitizeString } from "../../../../../utils/sanitizer.js";

export const createProjectToPersistent = (
	value: CreateProject,
	actingUserId: Id | null = null,
): ProjectModel => {
	return {
		organization_id: value.organizationId,
		name: value.name,
		slug: sanitizeString(value.name),
		created_by_user_id: actingUserId,
		updated_by_user_id: actingUserId,
	};
};

export const updateProjectToPersistent = (
	value: UpdateProject,
	actingUserId: Id | null = null,
): ProjectModel => {
	return {
		name: value.name,
		slug: sanitizeString(value.name),
		updated_at: new Date().toISOString(),
		updated_by_user_id: actingUserId,
	};
};

export const persistentToProject = (value: ProjectModel): Project => {
	return {
		id: value.id!,
		organizationId: value.organization_id!,
		name: value.name!,
		slug: value.slug!,
		createdAt: new Date(value.created_at!),
		updatedAt: new Date(value.updated_at ?? value.created_at!),
		createdByUserId: value.created_by_user_id ?? null,
		updatedByUserId: value.updated_by_user_id ?? null,
	};
};
