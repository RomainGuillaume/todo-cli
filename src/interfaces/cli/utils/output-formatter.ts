import {writeFile} from "node:fs/promises";
import chalk from "chalk";
import {Marked} from "marked";
import {markedTerminal} from "marked-terminal";
import {TicketFieldTypeEnum} from "../../../core/entities/ticket-field/ticket-field-type.enum.js";
import {escapeTableCell} from "./markdown-table.js";

export type OutputFormat = "table" | "json" | "markdown" | "md";

const terminalMarked = new Marked();
terminalMarked.use(markedTerminal() as Parameters<Marked["use"]>[0]);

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

// eslint-disable-next-line no-control-regex
const ANSI_SEQUENCE = /\u001b\[[0-9;]*m/g;

/**
 * Removes the ANSI styling sequences (colors, bold...) of a string.
 * @param text - The possibly styled text.
 * @returns The text without any ANSI sequence.
 */
export function stripAnsi(text: string): string {
	return text.replace(ANSI_SEQUENCE, "");
}

/**
 * Length of a text as displayed on screen: styling sequences take room in
 * the string but not in the terminal (Phase 50). Used for column widths.
 * @param text - The possibly styled text.
 * @returns The number of visible characters.
 */
function visibleLength(text: string): number {
	return stripAnsi(text).length;
}

function formatAsTable(rows: Record<string, unknown>[], columns: string[]): string {
	const widths = columns.map((column) =>
		Math.max(column.length, ...rows.map((row) => visibleLength(toCell(row[column])))),
	);
	const renderLine = (cells: string[]): string =>
		cells.map((cell, index) => cell + " ".repeat(Math.max(0, widths[index] - visibleLength(cell)))).join("  ").trimEnd();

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
	const lines = rows.map((row) => `| ${columns.map((column) => escapeTableCell(toCell(row[column]))).join(" | ")} |`);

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

/**
 * Renders already-formatted content for display in a terminal: Markdown
 * content is styled (bold, bullet lists, etc., via `marked`/`marked-terminal`),
 * every other format is returned unchanged. Only meant for content printed to
 * the standard output — content written to a file (`--output`) must stay the
 * raw, unstyled Markdown produced by {@link formatRows}, both to stay readable
 * outside a terminal and to remain parseable by `apply` (ADR-0006).
 * @param content - The content to render, as produced by {@link formatRows} or a dedicated renderer (e.g. `renderTicketMarkdown`).
 * @param format - The format the content was rendered in.
 * @returns The content, styled for terminal display when it is Markdown.
 */
export function renderForDisplay(content: string, format?: OutputFormat): string {
	if (format !== "markdown" && format !== "md") {
		return content;
	}

	return (terminalMarked.parse(content, {async: false}) as string).trimEnd();
}

/**
 * Formats a list of name/count totals for display in a listing
 * (`ls`/`list`/`all`) column, e.g. `5 relations; 15 fields`, instead of
 * the list's full content — reserved for listing commands; `cat`/`show`
 * commands display the full list (Phase 32). No wrapping parentheses
 * (Phase 35), no trailing `;` after the last entry.
 * @param entries - The totals to format, in order.
 * @returns The formatted summary, the same for every output format (table/json/markdown); empty when there is no entry.
 */
export function formatListTotals(entries: {label: string; count: number}[]): string {
	return entries.map(entry => `${entry.count} ${entry.label}`).join("; ");
}

const pad2 = (value: number): string => String(value).padStart(2, "0");

/**
 * Formats a stored date (ISO string or `Date`) as `📅 YYYY/MM/DD-HH:II:SS`
 * (UTC, like the `createdAt` column) — Phase 50.
 * @param value - The stored date value.
 * @returns The formatted date, or the raw value as text when it is not a valid date.
 */
export function formatFieldDate(value: unknown): string {
	const date = value instanceof Date ? value : new Date(String(value));

	if (Number.isNaN(date.getTime())) {
		return String(value);
	}

	return `📅 ${date.getUTCFullYear()}/${pad2(date.getUTCMonth() + 1)}/${pad2(date.getUTCDate())}-${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())}:${pad2(date.getUTCSeconds())}`;
}

export type FieldValueStyle = {
	/** Reformats the values by declared type (dates as `📅 ...`). Off for JSON, which keeps raw values. */
	decorate?: boolean;
	/** Colors the values by declared type (numbers yellow, booleans violet). Only for terminal display, never for a file. */
	colorize?: boolean;
};

/**
 * Renders one field value according to its declared type (Phase 50).
 * @param value - The stored value; missing values are displayed empty.
 * @param type - The declared type of the field.
 * @param style - Whether to reformat and/or color the value.
 * @returns The text to display.
 */
function formatFieldValue(value: unknown, type: TicketFieldTypeEnum | undefined, style: FieldValueStyle): string {
	if (value === null || value === undefined) {
		return "";
	}

	if (!style.decorate) {
		return String(value);
	}

	switch (type) {
		case TicketFieldTypeEnum.NUMBER:
			return style.colorize ? chalk.yellow(String(value)) : String(value);
		case TicketFieldTypeEnum.BOOLEAN:
			return style.colorize ? chalk.magenta(String(value)) : String(value);
		case TicketFieldTypeEnum.DATE:
			return formatFieldDate(value);
		default:
			return String(value);
	}
}

/**
 * Formats a list of name/value pairs for display, e.g.
 * `priority: ; points: 5` — used for a ticket's fields in `ls`/`cat`
 * (Phase 35). Unlike {@link formatListTotals}, each entry carries a value
 * (not a count); a missing value is displayed empty. Without `style`, values
 * are displayed as stored; with it, numbers/booleans are colored and dates
 * reformatted according to the entry's declared `type` (Phase 50). No
 * trailing `;` after the last entry.
 * @param entries - The label/value pairs to format, in order, with the declared type of each field.
 * @param style - Reformatting/coloring to apply; none by default.
 * @returns The formatted pairs; empty when there is no entry.
 */
export function formatFieldValues(
	entries: {label: string; value: unknown; type?: TicketFieldTypeEnum}[],
	style: FieldValueStyle = {},
): string {
	return entries.map(entry => `${entry.label}: ${formatFieldValue(entry.value, entry.type, style)}`).join("; ");
}

/**
 * Formats a list of items as a bullet list (`- item`, one per line), for
 * the detailed view of a list-type field in `cat`/`show`/`detail` commands
 * (Phase 32) — the inverse of {@link formatListTotals}, used by `ls`.
 * @param items - The already-formatted item descriptions, in order.
 * @returns The formatted list, or `"(none)"` when empty.
 */
export function formatList(items: string[]): string {
	if (items.length === 0) {
		return "(none)";
	}

	return items.map(item => `- ${item}`).join("\n");
}

export type FormatOptions = {
	format?: string;
	json?: boolean;
	md?: boolean;
};

/**
 * Resolves the effective output format from `--format`, `--json` and `--md`,
 * the three ways of requesting a format (ADR-0006 point 7): `--json`/`--md`
 * are shorthands for `--format json`/`--format md`. Combining `--format`
 * with a shorthand, or both shorthands together, is an explicit error
 * rather than a silent priority.
 * @param options - The raw command options.
 * @param defaultFormat - The persisted `defaultOutputFormat` preference. Used only when none of
 * `--format`, `--json` and `--md` was provided: an explicit format always wins (ADR-0002 addendum, Lot 6.1).
 * @returns The resolved format (possibly `undefined`, meaning the command's default), or an error message.
 */
export function resolveOutputFormat(
	options: FormatOptions,
	defaultFormat?: OutputFormat,
): {ok: true; format?: OutputFormat} | {ok: false; error: string} {
	const provided = [
		options.format ? `--format ${options.format}` : null,
		options.json ? "--json" : null,
		options.md ? "--md" : null,
	].filter((value): value is string => value !== null);

	if (provided.length > 1) {
		return {ok: false, error: `Use only one of ${provided.join(", ")}, not several at once`};
	}

	if (options.json) {
		return {ok: true, format: "json"};
	}

	if (options.md) {
		return {ok: true, format: "md"};
	}

	return {ok: true, format: (options.format as OutputFormat | undefined) ?? defaultFormat};
}
