import type {z} from "zod";

/**
 * Raised when a Markdown document does not match the generic "single-row
 * table" contract expected by {@link markdownTableToObject} (ADR-0006 point 4).
 */
export class MarkdownTableError extends Error {
}

/**
 * Escapes a value for a Markdown table cell: a `|` would open a new cell, so
 * it becomes `\|`, and the backslashes are doubled so that a value ending
 * with (or holding) `\|` cannot be mistaken for an escape.
 * @param value - The raw cell value.
 * @returns The value, safe inside a table row.
 */
export function escapeTableCell(value: string): string {
	return value.replace(/[\\|]/g, "\\$&");
}

/**
 * Reverses {@link escapeTableCell}.
 * @param cell - The cell text, as written in the table.
 * @returns The original value.
 */
export function unescapeTableCell(cell: string): string {
	return cell.replace(/\\([\\|])/g, "$1");
}

/**
 * Splits the inside of a Markdown table row into its trimmed, unescaped cells,
 * cutting on every `|` that is not escaped.
 * @param inner - The row without its outer pipes (`a | b`).
 * @returns The cell values, in column order.
 */
export function splitTableCells(inner: string): string[] {
	const cells: string[] = [];
	let start = 0;

	for (let index = 0; index < inner.length; index++) {
		if (inner[index] === "\\") {
			index++;
		} else if (inner[index] === "|") {
			cells.push(inner.slice(start, index));
			start = index + 1;
		}
	}

	cells.push(inner.slice(start));

	return cells.map(cell => unescapeTableCell(cell.trim()));
}

/**
 * Splits a Markdown table row (`| a | b |`) into its trimmed cell values.
 * @param line - The raw line to split.
 * @returns The cell values, in column order.
 */
function splitRow(line: string): string[] {
	if (!line.startsWith("|") || !line.endsWith("|")) {
		throw new MarkdownTableError(`Expected a table row starting and ending with "|", got: "${line}"`);
	}

	return splitTableCells(line.slice(1, -1));
}

/**
 * Parses a Markdown document expected to contain exactly one table made of
 * a header row, a separator row, and a single data row (the same shape
 * produced by `formatRows(..., {format: "md"})` on a single-row input).
 * @param content - The raw Markdown content.
 * @returns The table's column names and the single data row, keyed by column.
 */
export function parseMarkdownTable(content: string): {columns: string[]; row: Record<string, string>} {
	const lines = content.split(/\r?\n/).map(line => line.trim()).filter(line => line.length > 0);

	if (lines.length < 2) {
		throw new MarkdownTableError(
			`Expected a Markdown table with a header and a separator line, found ${lines.length} non-empty line(s)`,
		);
	}

	const columns = splitRow(lines[0]);
	const separator = splitRow(lines[1]);

	if (separator.length !== columns.length || !separator.every(cell => /^:?-+:?$/.test(cell))) {
		throw new MarkdownTableError(
			`Expected a valid Markdown table separator line matching the ${columns.length} header column(s), got: "${lines[1]}"`,
		);
	}

	const dataLines = lines.slice(2);

	if (dataLines.length === 0) {
		throw new MarkdownTableError("Expected exactly one data row after the header, found none");
	}

	if (dataLines.length > 1) {
		throw new MarkdownTableError(`Expected exactly one data row after the header, found ${dataLines.length}`);
	}

	const cells = splitRow(dataLines[0]);

	if (cells.length !== columns.length) {
		throw new MarkdownTableError(
			`Expected ${columns.length} cell(s) in the data row to match the header, found ${cells.length}`,
		);
	}

	const row: Record<string, string> = {};
	columns.forEach((column, index) => {
		row[column] = cells[index];
	});

	return {columns, row};
}

/**
 * Parses a generic "single-row table" Markdown document into a plain object
 * validated against an input schema's shape (ADR-0006 point 4): the header
 * columns must exactly match the schema's keys (no missing, no unknown
 * column), and empty cells are treated as absent (optional) values.
 * @param content - The raw Markdown content.
 * @param schema - The Zod object schema whose top-level keys describe the expected columns.
 * @returns A plain object with one entry per column, ready for schema validation.
 */
export function markdownTableToObject(content: string, schema: z.ZodObject<z.ZodRawShape>): Record<string, unknown> {
	const {columns, row} = parseMarkdownTable(content);
	const expectedColumns = Object.keys(schema.shape);
	const missing = expectedColumns.filter(column => !columns.includes(column));
	const unknown = columns.filter(column => !expectedColumns.includes(column));

	if (missing.length > 0 || unknown.length > 0) {
		const details = [
			missing.length > 0 ? `missing column(s): ${missing.join(", ")}` : null,
			unknown.length > 0 ? `unknown column(s): ${unknown.join(", ")}` : null,
		].filter(Boolean).join("; ");
		throw new MarkdownTableError(`Markdown table columns do not match the expected schema (${details})`);
	}

	const result: Record<string, unknown> = {};
	for (const column of columns) {
		result[column] = row[column] === "" ? undefined : row[column];
	}

	return result;
}
