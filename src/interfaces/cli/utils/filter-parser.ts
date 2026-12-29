import type {FilterExpression, FilterOperator} from "../../../core/queries/filter-expression.type.js";

export type FilterParseResult =
	| {ok: true; filters: FilterExpression[]}
	| {ok: false; error: string};

const SUPPORTED_OPERATORS: FilterOperator[] = [">=", "<=", "="];

/**
 * Parses a single "field operator value" expression.
 * @param raw - The raw expression, e.g. "date>=2026/10/01".
 * @returns The parsed expression, or an error message if the syntax is invalid.
 */
function parseExpression(raw: string): FilterExpression | string {
	const trimmed = raw.trim();

	if (trimmed === "") {
		return "Invalid filter: empty expression";
	}

	const operator = SUPPORTED_OPERATORS.find((candidate) => trimmed.includes(candidate));

	if (!operator) {
		return `Invalid filter expression "${trimmed}": expected one of the operators "=", ">=", "<="`;
	}

	const operatorIndex = trimmed.indexOf(operator);
	const field = trimmed.slice(0, operatorIndex).trim();
	const value = trimmed.slice(operatorIndex + operator.length).trim();

	if (field === "") {
		return `Invalid filter expression "${trimmed}": missing field name`;
	}

	if (value === "") {
		return `Invalid filter expression "${trimmed}": missing value`;
	}

	return {field, operator, value};
}

/**
 * Parses a `--filter` option value into a list of filter expressions.
 * The grammar is intentionally simple: a comma-separated list of
 * "field operator value" expressions, supporting "=", ">=" and "<=".
 * Text values may hold a simple regular expression, kept as-is (its
 * translation to a query language is left to the caller).
 * @param input - The raw `--filter` option value.
 * @returns A success result with the parsed filters, or an explicit error.
 */
export function parseFilterOption(input: string): FilterParseResult {
	const filters: FilterExpression[] = [];

	for (const part of input.split(",")) {
		const result = parseExpression(part);

		if (typeof result === "string") {
			return {ok: false, error: result};
		}

		filters.push(result);
	}

	return {ok: true, filters};
}
