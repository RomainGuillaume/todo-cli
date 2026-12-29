import type { Id } from "../../data/id.type.js";
import type { PaginatedResponse } from "../../data/paginated-response.type.js";
import type { ProjectQuery } from "../../entities/project/project.query.js";
import type { CreateProject } from "../../entities/project/create/create-project.entity.js";
import type { Project } from "../../entities/project/project.entity.js";
import type { UpdateProject } from "../../entities/project/update/update-project.entity.js";
import type { User } from "../../entities/user/user.entity.js";

export interface ProjectRepositoryPort {
	get(id: Id): Promise<Project | null>;
	find(queries?: ProjectQuery): Promise<PaginatedResponse<Project>>;
	create(value: CreateProject): Promise<Project>;
	update(id: Id, value: UpdateProject): Promise<Project>;
	delete(id: Id): Promise<Project>;
	addUser(projectId: Id, userId: Id): Promise<void>;
	removeUser(projectId: Id, userId: Id): Promise<void>;
	listUsers(projectId: Id): Promise<User[]>;
}
