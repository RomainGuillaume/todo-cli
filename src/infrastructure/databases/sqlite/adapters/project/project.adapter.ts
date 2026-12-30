import type { CreateProject } from "../../../../../core/entities/project/create/create-project.entity.js";
import type { ProjectModel } from "../../models/project/project.model.js";
import type { UpdateProject } from "../../../../../core/entities/project/update/update-project.entity.js";
import type { Project } from "../../../../../core/entities/project/project.entity.js";
import { sanitizeString } from "../../../../../utils/sanitizer.js";

export const createProjectToPersistent = (value: CreateProject): ProjectModel => {
	return {
		organization_id: value.organizationId,
		name: value.name,
		slug: sanitizeString(value.name),
	};
};

export const updateProjectToPersistent = (value: UpdateProject): ProjectModel => {
	return {
		name: value.name,
		slug: sanitizeString(value.name),
		updated_at: new Date().toISOString(),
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
	};
};
