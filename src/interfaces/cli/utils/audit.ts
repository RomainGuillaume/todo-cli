import type {Id} from "../../../core/data/id.type.js";
import type {User} from "../../../core/entities/user/user.entity.js";

/**
 * Display names of the users who created and last modified an entity
 * (ADR-0007 point 4). An empty string stands for "unknown author" (`null`
 * column, or a user that no longer exists), never for an error.
 */
export type AuditNames = {
	createdBy: string;
	updatedBy: string;
};

type AuditedEntity = {
	createdByUserId: Id | null;
	updatedByUserId: Id | null;
};

/**
 * Resolves the names of the creator and of the last modifier of an entity.
 * @param users - Source used to look users up (a `UserRepository`).
 * @param entity - The audited entity.
 * @returns The two names, empty when unknown.
 */
export async function resolveAuditNames(
	users: {findOne(id: Id): Promise<User | null>},
	entity: AuditedEntity,
): Promise<AuditNames> {
	const nameOf = async (userId: Id | null): Promise<string> => {
		if (userId === null) {
			return "";
		}

		return (await users.findOne(userId))?.name ?? "";
	};

	return {
		createdBy: await nameOf(entity.createdByUserId),
		updatedBy: await nameOf(entity.updatedByUserId),
	};
}

/**
 * Formats an audit date like every other date column (`YYYY-MM-DD`).
 * @param date - The date to format.
 * @returns The formatted date.
 */
export function formatAuditDate(date: Date): string {
	return date.toISOString().slice(0, 10);
}
