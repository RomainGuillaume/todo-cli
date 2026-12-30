import {isDeepStrictEqual} from "node:util";
import chalk from "chalk";

export type MutationAction = "add" | "update";

type PlainObject = Record<string, unknown>;

function isPlainObject(value: unknown): value is PlainObject {
	return typeof value === "object" && value !== null && !Array.isArray(value) && !(value instanceof Date);
}

/**
 * Counts the fields actually filled in a creation payload (Phase 51):
 * `null`, `undefined` and empty strings are not filled; an array counts one
 * per element; a nested object (e.g. a ticket's `fields`) counts one per
 * filled entry. Any other value, `false` and `0` included, counts as one.
 * @param payload - The values given to the creation.
 * @returns The number of filled fields.
 */
export function countFilledFields(payload: PlainObject): number {
	let count = 0;

	for (const value of Object.values(payload)) {
		if (value === null || value === undefined || value === "") {
			continue;
		}

		if (Array.isArray(value)) {
			count += value.length;
		} else if (isPlainObject(value)) {
			count += countFilledFields(value);
		} else {
			count += 1;
		}
	}

	return count;
}

/**
 * Counts the fields of a patch that really differ from the previous state
 * (Phase 51): a field sent with the value it already has does not count.
 * `undefined` entries of the patch are ignored; nested objects (e.g. a
 * ticket's `fields`) are compared entry by entry.
 * @param before - The state before the update.
 * @param patch - The values sent by the update.
 * @returns The number of fields that actually changed.
 */
export function countChangedFields(before: PlainObject, patch: PlainObject): number {
	let count = 0;

	for (const [key, value] of Object.entries(patch)) {
		if (value === undefined) {
			continue;
		}

		const previous = before[key];

		if (isPlainObject(value) && isPlainObject(previous)) {
			count += countChangedFields(previous, value);
		} else if (!isDeepStrictEqual(value, previous)) {
			count += isPlainObject(value) ? Math.max(1, countFilledFields(value)) : 1;
		}
	}

	return count;
}

/**
 * Shared output of every successful `add`/`update` (Phase 51): the full
 * detail of the element as `cat` shows it, then `change=<N>`, then the
 * `add done.`/`update done.` banner.
 * @param action - The mutation that just succeeded.
 * @param changedCount - Number of filled (add) or really modified (update) fields.
 * @param renderDetail - Prints the element's detail, the same way its `cat` command does.
 */
export async function printMutationResult(
	action: MutationAction,
	changedCount: number,
	renderDetail: () => Promise<void>,
): Promise<void> {
	await renderDetail();

	console.log(`change=${changedCount}`);
	console.log(chalk.cyan(`${action} done.`));
}
