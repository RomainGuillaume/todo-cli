import {splitTableCells, unescapeTableCell} from "./markdown-table.js";

/**
 * Raised when a Markdown document does not match the `ticket` contract
 * produced by `renderTicketMarkdown` (ADR-0006 point 4).
 */
export class TicketMarkdownError extends Error {
}

/**
 * Labels of the read-only audit rows (ADR-0007) appended by
 * `renderTicketMarkdown`; `parseTicketMarkdown` ignores them so that an
 * exported document can still be re-applied.
 */
export const CREATED_AT_LABEL = "Created at";
export const CREATED_BY_LABEL = "Created by";
export const UPDATED_AT_LABEL = "Updated at";
export const UPDATED_BY_LABEL = "Updated by";

const AUDIT_LABELS = [CREATED_AT_LABEL, CREATED_BY_LABEL, UPDATED_AT_LABEL, UPDATED_BY_LABEL];

export type ParsedTicketMarkdown = {
	id: number;
	title?: string;
	statusText?: string;
	content: string;
	fieldLabels: Record<string, string>;
	relations: {relationName: string; childTicketId: number}[];
};

const LABEL_ROW = /^\|\s*\*\*(.+?)\*\*\s*\|\s*(.*?)\s*\|$/;
const SEPARATOR_ROW = /^\|\s*-+\s*\|\s*-+\s*\|$/;
const HEADING = /^#####\s+(.+)$/;
const TABLE_ROW = /^\|.*\|$/;
const TABLE_SEPARATOR_CELL = /^:?-+:?$/;

/**
 * Splits a Markdown table row into its trimmed cells, ignoring the outer
 * pipes and honoring `\|` escapes.
 * @param line - A trimmed `| a | b |` row.
 * @returns The cells of the row.
 */
function splitTableRow(line: string): string[] {
	return splitTableCells(line.slice(1, -1));
}

/**
 * Reads the table of tickets related under one relation name (Phase 49): a
 * header, a separator, then any number of data rows (possibly none). Only
 * the `id` column is read, the others (type, status, title, createdAt) are
 * derived from the related ticket and ignored.
 * @param sectionName - The relation name, used in error messages.
 * @param lines - The non-empty trimmed lines of the section.
 * @returns The ids of the related tickets, in row order.
 */
function parseRelationTable(sectionName: string, lines: string[]): number[] {
	if (lines.length === 0) {
		return [];
	}

	const [header, separator, ...rows] = lines;

	if (!TABLE_ROW.test(header)) {
		throw new TicketMarkdownError(`Invalid relation table in section "${sectionName}", expected a header row, got: "${header}"`);
	}

	const idColumn = splitTableRow(header).indexOf("id");

	if (idColumn === -1) {
		throw new TicketMarkdownError(`Invalid relation table in section "${sectionName}": no "id" column in "${header}"`);
	}

	if (separator === undefined || !TABLE_ROW.test(separator) || !splitTableRow(separator).every(cell => TABLE_SEPARATOR_CELL.test(cell))) {
		throw new TicketMarkdownError(`Invalid relation table in section "${sectionName}", expected a separator row, got: "${separator ?? ""}"`);
	}

	return rows.map(row => {
		const idCell = TABLE_ROW.test(row) ? splitTableRow(row)[idColumn] : undefined;

		if (idCell === undefined || !/^`?\d+`?$/.test(idCell)) {
			throw new TicketMarkdownError(`Invalid relation row in section "${sectionName}": "${row}"`);
		}

		return Number(idCell.replaceAll("`", ""));
	});
}

/**
 * Strips the leading emoji/color token of a "icon name" or "color name"
 * cell (e.g. "📋 backlog" → "backlog"), used for the `Status` row.
 * @param value - The raw cell value.
 * @returns The value with its leading token removed.
 */
function stripLeadingToken(value: string): string {
	return value.replace(/^\S+\s+/, "").trim();
}

/**
 * Parses a `ticket` Markdown document — the exact inverse of
 * `renderTicketMarkdown` (ADR-0006 point 4): a key/value table (`Type`,
 * `ID`, `Status`, `Title`, then any custom field), a `Content` section, and
 * one section per relation holding a table of the related tickets (Phase 49). Any deviation from that structure is
 * rejected with a detailed error rather than interpreted loosely.
 * @param raw - The raw Markdown content.
 * @returns The parsed ticket, with field labels and the status text left
 * for the caller to resolve (it needs the ticket's actual type/project).
 */
export function parseTicketMarkdown(raw: string): ParsedTicketMarkdown {
	const lines = raw.split(/\r?\n/);

	let id: number | undefined;
	let title: string | undefined;
	let statusText: string | undefined;
	const fieldLabels: Record<string, string> = {};

	let index = 0;
	for (; index < lines.length; index++) {
		const line = lines[index].trim();

		if (line === "") {
			index++;
			break;
		}

		if (SEPARATOR_ROW.test(line)) {
			continue;
		}

		const match = LABEL_ROW.exec(line);

		if (!match) {
			throw new TicketMarkdownError(`Expected a "| **Label** | value |" row, got: "${line}"`);
		}

		const label = unescapeTableCell(match[1]);
		const value = unescapeTableCell(match[2]);

		switch (label) {
			case "Type":
				break;
			case "ID": {
				const idMatch = /`(\d+)`/.exec(value);
				if (!idMatch) {
					throw new TicketMarkdownError(`Invalid "ID" cell, expected a backtick-quoted number: "${value}"`);
				}
				id = Number(idMatch[1]);
				break;
			}
			case "Status":
				statusText = stripLeadingToken(value);
				break;
			case "Title":
				title = value;
				break;
			default:
				if (!AUDIT_LABELS.includes(label)) {
					fieldLabels[label] = value;
				}
		}
	}

	if (id === undefined) {
		throw new TicketMarkdownError('Missing "| **ID** | `<id>` |" row');
	}

	const sections: {name: string; lines: string[]}[] = [];
	let current: {name: string; lines: string[]} | null = null;

	for (; index < lines.length; index++) {
		const line = lines[index];
		const headingMatch = HEADING.exec(line.trim());

		if (headingMatch) {
			current = {name: headingMatch[1].trim(), lines: []};
			sections.push(current);
			continue;
		}

		if (current && line.trim() !== "") {
			current.lines.push(line.trim());
		}
	}

	const contentSection = sections.find(section => section.name === "Content");

	if (!contentSection) {
		throw new TicketMarkdownError('Missing "##### Content" section');
	}

	const rawContent = contentSection.lines.join("\n");
	const content = rawContent === "_No content_" ? "" : rawContent;

	const relations: {relationName: string; childTicketId: number}[] = [];

	for (const section of sections) {
		if (section.name === "Content") {
			continue;
		}

		for (const childTicketId of parseRelationTable(section.name, section.lines)) {
			relations.push({relationName: section.name, childTicketId});
		}
	}

	return {id, title, statusText, content, fieldLabels, relations};
}
