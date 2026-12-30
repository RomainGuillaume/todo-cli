import type { CreateStatus } from "../../../entities/status/create/create-status.entity.js";
import type { Status } from "../../../entities/status/status.entity.js";

export interface ICreateStatusUseCase {
	execute(status: CreateStatus): Promise<Status>;
}
