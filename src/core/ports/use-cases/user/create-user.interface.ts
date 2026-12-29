import type { CreateUser } from "../../../entities/user/create/create-user.entity.js";
import type { User } from "../../../entities/user/user.entity.js";

export interface ICreateUserUseCase {
	execute(user: CreateUser): Promise<User>;
}
