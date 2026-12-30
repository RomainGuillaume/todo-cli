import type { CreateStatus } from "../../../core/entities/status/create/create-status.entity.js";
import type { Status } from "../../../core/entities/status/status.entity.js";
import type { ICreateStatusUseCase } from "../../../core/ports/use-cases/status/create-status.interface.js";
import type { StatusRepositoryPort } from "../../../core/ports/repositories/status.repository.port.js";

export class CreateStatusUseCase implements ICreateStatusUseCase {
	public constructor(private readonly statusRepository: StatusRepositoryPort) {}

	public async execute(status: CreateStatus): Promise<Status> {
		return await this.statusRepository.create(status);
	}
}
