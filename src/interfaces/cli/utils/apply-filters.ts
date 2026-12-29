import type {FilterExpression} from "../../../core/queries/filter-expression.type.js";

/**
 * Converts a cell value into a value usable for ordering comparisons:
 * dates and date-like strings become epoch milliseconds, numeric strings
 * become numbers, anything else is compared as a plain string.
 * @param value - The raw cell value.
 * @returns A number or string suitable for `<=`/`>=` comparisons.
 */
function toComparable(value: unknown): number | string {
	if (value instanceof Date) {
		return value.getTime();
	}

	if (typeof value === "number") {
		return value;
	}

	const text = String(value ?? "");
	const asDate = Date.parse(text);

	if (!Number.isNaN(asDate) && /\d{4}/.test(text)) {
		return asDate;
	}

	const asNumber = Number(text);

	return text.trim() !== "" && !Number.isNaN(asNumber) ? asNumber : text;
}

/**
 * Checks whether a single row matches a filter expression. The "=" operator
 * matches the field's text representation against the value as a regular
 * expression; ">=" and "<=" compare dates, numbers or strings.
 * @param row - The row to test.
 * @param filter - The filter expression to apply.
 * @returns Whether the row matches the filter.
 */
function matchesFilter(row: Record<string, unknown>, filter: FilterExpression): boolean {
	if (filter.operator === "=") {
		try {
			return new RegExp(filter.value).test(String(row[filter.field] ?? ""));
		} catch {
			return String(row[filter.field] ?? "") === filter.value;
		}
	}

	const actual = toComparable(row[filter.field]);
	const expected = toComparable(filter.value);

	if (typeof actual !== typeof expected) {
		return false;
	}

	return filter.operator === ">=" ? actual >= expected : actual <= expected;
}

/**
 * Applies a list of generic filter expressions to in-memory rows, keeping
 * only the rows that satisfy every expression. This is the in-memory
 * counterpart of {@link import("./filter-parser.js").parseFilterOption}:
 * callers that do not translate filters into a query language apply them
 * here, once the rows are already loaded.
 * @param rows - The rows to filter, as plain objects.
 * @param filters - The filter expressions to apply (logical AND).
 * @returns The rows matching every filter expression.
 */
export function applyFilters<T extends Record<string, unknown>>(rows: T[], filters: FilterExpression[]): T[] {
	return rows.filter((row) => filters.every((filter) => matchesFilter(row, filter)));
}
