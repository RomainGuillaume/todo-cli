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
const RELATION_BULLET = /^-\s*`(\d+)`/;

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
 * one section per child relation. Any deviation from that structure is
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

		const [, label, value] = match;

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

		for (const bulletLine of section.lines) {
			const bulletMatch = RELATION_BULLET.exec(bulletLine);

			if (!bulletMatch) {
				throw new TicketMarkdownError(`Invalid relation line in section "${section.name}": "${bulletLine}"`);
			}

			relations.push({relationName: section.name, childTicketId: Number(bulletMatch[1])});
		}
	}

	return {id, title, statusText, content, fieldLabels, relations};
}
