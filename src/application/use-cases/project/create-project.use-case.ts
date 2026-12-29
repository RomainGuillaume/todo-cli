import type { CreateProject } from "../../../core/entities/project/create/create-project.entity.js";
import type { Project } from "../../../core/entities/project/project.entity.js";
import type { ICreateProjectUseCase } from "../../../core/ports/use-cases/project/create-project.interface.js";
import type { ProjectRepositoryPort } from "../../../core/ports/repositories/project.repository.port.js";

export class CreateProjectUseCase implements ICreateProjectUseCase {
	public constructor(private readonly projectRepository: ProjectRepositoryPort) {}

	public async execute(project: CreateProject): Promise<Project> {
		return await this.projectRepository.create(project);
	}
}
