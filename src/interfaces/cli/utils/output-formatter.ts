import {writeFile} from "node:fs/promises";

export type OutputFormat = "table" | "json" | "markdown" | "md";

export type FormatRowsOptions = {
	format?: OutputFormat;
};

/**
 * Renders the value of a cell as a displayable string.
 * @param value - The raw cell value.
 * @returns An empty string for nullish values, otherwise the stringified value.
 */
function toCell(value: unknown): string {
	return value === null || value === undefined ? "" : String(value);
}

/**
 * Keeps only the requested columns of a row, in the given order.
 * @param row - The source row.
 * @param columns - The columns to keep.
 * @returns A new row with only the requested columns.
 */
function projectRow(row: Record<string, unknown>, columns: string[]): Record<string, unknown> {
	const projected: Record<string, unknown> = {};

	for (const column of columns) {
		projected[column] = row[column];
	}

	return projected;
}

function formatAsTable(rows: Record<string, unknown>[], columns: string[]): string {
	const widths = columns.map((column) =>
		Math.max(column.length, ...rows.map((row) => toCell(row[column]).length)),
	);
	const renderLine = (cells: string[]): string =>
		cells.map((cell, index) => cell.padEnd(widths[index])).join("  ").trimEnd();

	return [renderLine(columns), ...rows.map((row) => renderLine(columns.map((column) => toCell(row[column]))))].join(
		"\n",
	);
}

function formatAsJson(rows: Record<string, unknown>[], columns: string[]): string {
	return JSON.stringify(
		rows.map((row) => projectRow(row, columns)),
		null,
		2,
	);
}

function formatAsMarkdown(rows: Record<string, unknown>[], columns: string[]): string {
	const header = `| ${columns.join(" | ")} |`;
	const separator = `| ${columns.map(() => "---").join(" | ")} |`;
	const lines = rows.map((row) => `| ${columns.map((column) => toCell(row[column])).join(" | ")} |`);

	return [header, separator, ...lines].join("\n");
}

/**
 * Formats a list of flat rows for display, as a terminal-friendly table,
 * JSON, or a Markdown table. The caller decides which columns to display.
 * @param rows - The rows to format, as plain objects.
 * @param columns - The columns to display, in order.
 * @param options - Formatting options; defaults to the "table" format.
 * @returns The formatted content, ready to print or write to a file.
 */
export function formatRows(
	rows: Record<string, unknown>[],
	columns: string[],
	options: FormatRowsOptions = {},
): string {
	switch (options.format) {
		case "json":
			return formatAsJson(rows, columns);
		case "markdown":
		case "md":
			return formatAsMarkdown(rows, columns);
		case "table":
		default:
			return formatAsTable(rows, columns);
	}
}

/**
 * Writes already-formatted content to a file, as an alternative to printing
 * it to the standard output.
 * @param content - The formatted content, as produced by {@link formatRows}.
 * @param filePath - The destination file path.
 */
export async function writeOutput(content: string, filePath: string): Promise<void> {
	await writeFile(filePath, content, "utf-8");
}
