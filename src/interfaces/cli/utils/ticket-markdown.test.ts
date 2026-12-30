import {describe, expect, it} from "vitest";
import {parseTicketMarkdown, TicketMarkdownError} from "./ticket-markdown";
import {renderTicketMarkdown} from "../commands/ticket/ticket.command";
import {TicketTypeColorEnum} from "../../../core/entities/ticket-type/ticket-type-color.enum";
import type {Ticket} from "../../../core/entities/ticket/ticket.entity";
import type {TicketType} from "../../../core/entities/ticket-type/ticket-type.entity";
import type {Status} from "../../../core/entities/status/status.entity";

const ticket: Ticket = {
	id: 42,
	projectId: 1,
	ticketTypeId: 1,
	statusId: 1,
	title: "Fix the bug",
	content: "Some details",
	fields: {severity: "high"},
	createdAt: new Date(),
	updatedAt: new Date(),
	createdByUserId: null,
	updatedByUserId: null, broken: false,
};

const type: TicketType = {
	id: 1, color: TicketTypeColorEnum.RED, name: "bug", slug: "bug",
	organizationId: 1, projectId: null, createdAt: new Date(), updatedAt: new Date(),
	createdByUserId: null, updatedByUserId: null,
};

const status: Status = {
	id: 1, icon: "📋", slug: "backlog", name: "backlog",
	organizationId: 1, projectId: null, createdAt: new Date(), updatedAt: new Date(),
	createdByUserId: null, updatedByUserId: null,
};

describe("parseTicketMarkdown", () => {
	it("is the exact inverse of renderTicketMarkdown (round-trip)", () => {
		const markdown = renderTicketMarkdown(ticket, type, status, [
			{id: 1, name: "severity", label: "Severity", required: false, type: 1, content: {_value: null}, ticketTypeId: 1, createdAt: new Date(), updatedAt: new Date()},
		], [
			{relationName: "blocks", ticket: {...ticket, id: 7, title: "Other ticket"}},
		]);

		const parsed = parseTicketMarkdown(markdown);

		expect(parsed.id).toBe(42);
		expect(parsed.title).toBe("Fix the bug");
		expect(parsed.statusText).toBe("backlog");
		expect(parsed.content).toBe("Some details");
		expect(parsed.fieldLabels).toEqual({Severity: "high"});
		expect(parsed.relations).toEqual([{relationName: "blocks", childTicketId: 7}]);
	});

	it("adds read-only audit rows that the parser ignores (ADR-0007)", () => {
		const dated = {...ticket, createdAt: new Date("2026-12-01T10:00:00Z"), updatedAt: new Date("2026-12-30T10:00:00Z")};
		const markdown = renderTicketMarkdown(dated, type, status, [], [], {createdBy: "Alice", updatedBy: ""});

		expect(markdown).toContain("| **Created at** | 2026-12-01 |");
		expect(markdown).toContain("| **Created by** | Alice |");
		expect(markdown).toContain("| **Updated at** | 2026-12-30 |");
		expect(markdown).toContain("| **Updated by** |  |");

		const parsed = parseTicketMarkdown(markdown);

		expect(Object.keys(parsed.fieldLabels)).toEqual(["severity"]);
		expect(parsed.id).toBe(42);
	});

	it("renders no audit row without audit names", () => {
		expect(renderTicketMarkdown(ticket, type, status, [], [])).not.toContain("Created");
	});

	it("parses \"_No content_\" back to an empty string", () => {
		const markdown = renderTicketMarkdown({...ticket, content: ""}, type, status, [], []);

		const parsed = parseTicketMarkdown(markdown);

		expect(parsed.content).toBe("");
	});

	it("rejects a document missing the ID row", () => {
		const markdown = "| **Type** | bug |\n|---|---|\n| **Title** | x |\n\n##### Content\n\nhi";

		expect(() => parseTicketMarkdown(markdown)).toThrow(TicketMarkdownError);
	});

	it("rejects a document missing the Content section", () => {
		const markdown = "| **ID** | `1` |\n|---|---|\n| **Title** | x |";

		expect(() => parseTicketMarkdown(markdown)).toThrow(/Content/);
	});

	it("rejects an invalid relation bullet line", () => {
		const markdown = "| **ID** | `1` |\n\n##### Content\n\nhi\n\n##### blocks\n\n- not-a-relation-line";

		expect(() => parseTicketMarkdown(markdown)).toThrow(/Invalid relation line/);
	});
});
