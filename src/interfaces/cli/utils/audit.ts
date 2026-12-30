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

/**
 * Columns appended to the detail ("cat") view of an audited entity, after its
 * existing `createdAt` column (ADR-0007 point 4).
 */
export const AUDIT_DETAIL_COLUMNS = ["createdBy", "updatedAt", "updatedBy"];

/**
 * Builds the audit cells added to a detail row. An unknown author is an empty cell.
 * @param entity - The audited entity.
 * @param names - The resolved names of its creator and last modifier.
 * @returns The `createdBy`, `updatedAt` and `updatedBy` cells.
 */
export function toAuditCells(entity: {updatedAt: Date}, names: AuditNames): Record<string, string> {
	return {
		createdBy: names.createdBy,
		updatedAt: formatAuditDate(entity.updatedAt),
		updatedBy: names.updatedBy,
	};
}

/**
 * Builds the audit keys added to a JSON export. Unknown authors are `null`.
 * `apply` ignores them (the input schemas are not strict).
 * @param entity - The audited entity.
 * @param names - The resolved names of its creator and last modifier.
 * @returns The `createdAt`, `createdBy`, `updatedAt` and `updatedBy` keys.
 */
export function toAuditJson(entity: {createdAt: Date; updatedAt: Date}, names: AuditNames): Record<string, string | null> {
	return {
		createdAt: formatAuditDate(entity.createdAt),
		createdBy: names.createdBy || null,
		updatedAt: formatAuditDate(entity.updatedAt),
		updatedBy: names.updatedBy || null,
	};
}
