import type { CreateUser } from "../../../core/entities/user/create/create-user.entity.js";
import type { User } from "../../../core/entities/user/user.entity.js";
import type { ICreateUserUseCase } from "../../../core/ports/use-cases/user/create-user.interface.js";
import type { UserRepositoryPort } from "../../../core/ports/repositories/user.repository.port.js";

export class CreateUserUseCase implements ICreateUserUseCase {
	public constructor(private readonly userRepository: UserRepositoryPort) {}

	public async execute(user: CreateUser): Promise<User> {
		return await this.userRepository.create(user);
	}
}
