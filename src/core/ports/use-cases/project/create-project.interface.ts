import type { CreateProject } from "../../../entities/project/create/create-project.entity.js";
import type { Project } from "../../../entities/project/project.entity.js";

export interface ICreateProjectUseCase {
	execute(project: CreateProject): Promise<Project>;
}
