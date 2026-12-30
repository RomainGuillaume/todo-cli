import type { CreateUser } from "../../../../../core/entities/user/create/create-user.entity.js";
import type { UserModel } from "../../models/user/user.model.js";
import type { Id } from "../../../../../core/data/id.type.js";
import type { UpdateUser } from "../../../../../core/entities/user/update/update-user.entity.js";
import type { User } from "../../../../../core/entities/user/user.entity.js";

export const createUserToPersistent = (
	value: CreateUser,
	actingUserId: Id | null = null,
): UserModel => {
	return {
		organization_id: value.organizationId,
		name: value.name,
		created_by_user_id: actingUserId,
		updated_by_user_id: actingUserId,
	};
};

export const updateUserToPersistent = (
	value: UpdateUser,
	actingUserId: Id | null = null,
): UserModel => {
	return {
		name: value.name,
		updated_at: new Date().toISOString(),
		updated_by_user_id: actingUserId,
	};
};

export const persistentToUser = (value: UserModel): User => {
	return {
		id: value.id!,
		organizationId: value.organization_id!,
		name: value.name!,
		createdAt: new Date(value.created_at!),
		updatedAt: new Date(value.updated_at ?? value.created_at!),
		createdByUserId: value.created_by_user_id ?? null,
		updatedByUserId: value.updated_by_user_id ?? null,
	};
};
