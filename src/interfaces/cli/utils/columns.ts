export type ColumnsOptions = {
	columns?: string;
};

export type ColumnsResolveResult =
	| {ok: true; columns: string[]}
	| {ok: false; error: string};

/**
 * Resolves the effective columns of a listing (`ls`) from its `--columns`
 * option: a comma-separated allow-list and order override of the command's
 * available columns, e.g. `--columns id` to show only the `id` column.
 * Omitting `--columns` keeps every available column, in their default order.
 * @param available - Every column the command can display, in their default order.
 * @param options - The raw command options.
 * @returns The resolved columns, or an error message when a requested column does not exist.
 */
export function resolveColumns(available: string[], options: ColumnsOptions): ColumnsResolveResult {
	if (!options.columns) {
		return {ok: true, columns: available};
	}

	const requested = options.columns.split(",").map((column) => column.trim()).filter((column) => column.length > 0);
	const unknown = requested.filter((column) => !available.includes(column));

	if (unknown.length > 0) {
		return {ok: false, error: `Unknown column(s): ${unknown.join(", ")}. Available columns: ${available.join(", ")}`};
	}

	return {ok: true, columns: requested};
}
