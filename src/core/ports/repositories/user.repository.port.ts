import type { Id } from "../../data/id.type.js";
import type { PaginatedResponse } from "../../data/paginated-response.type.js";
import type { UserQuery } from "../../entities/user/user.query.js";
import type { CreateUser } from "../../entities/user/create/create-user.entity.js";
import type { User } from "../../entities/user/user.entity.js";
import type { UpdateUser } from "../../entities/user/update/update-user.entity.js";

export interface UserRepositoryPort {
	get(id: Id): Promise<User | null>;
	find(queries?: UserQuery): Promise<PaginatedResponse<User>>;
	create(value: CreateUser): Promise<User>;
	update(id: Id, value: UpdateUser): Promise<User>;
	delete(id: Id): Promise<User>;
}
