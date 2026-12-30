import type { Id } from "../../data/id.type.js";
import type { PaginatedResponse } from "../../data/paginated-response.type.js";
import type { StatusQuery } from "../../entities/status/status.query.js";
import type { CreateStatus } from "../../entities/status/create/create-status.entity.js";
import type { Status } from "../../entities/status/status.entity.js";
import type { UpdateStatus } from "../../entities/status/update/update-status.entity.js";

export interface StatusRepositoryPort {
	get(id: Id): Promise<Status | null>;
	find(queries?: StatusQuery): Promise<PaginatedResponse<Status>>;
	create(value: CreateStatus): Promise<Status>;
	update(id: Id, value: UpdateStatus): Promise<Status>;
	delete(id: Id): Promise<Status>;
}
