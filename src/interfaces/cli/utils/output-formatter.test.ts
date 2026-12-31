import {describe, it, expect, afterEach} from "vitest";
import {mkdtemp, readFile, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {formatRows, writeOutput, renderForDisplay, resolveOutputFormat, formatListTotals, formatFieldValues, formatList, formatFieldDate, stripAnsi} from "./output-formatter.js";
import chalk from "chalk";
import {TicketFieldTypeEnum} from "../../../core/entities/ticket-field/ticket-field-type.enum.js";

const rows = [
	{slug: "epic", name: "Epic", fields: 3},
	{slug: "bug", name: "Bug", fields: 2},
];
const columns = ["slug", "name", "fields"];

describe("formatRows", () => {
	it("formats rows as a readable table by default", () => {
		const result = formatRows(rows, columns);

		const lines = result.split("\n");
		expect(lines[0]).toContain("slug");
		expect(lines[0]).toContain("name");
		expect(lines[0]).toContain("fields");
		expect(lines[1]).toContain("epic");
		expect(lines[2]).toContain("bug");
	});

	it("formats rows as valid JSON", () => {
		const result = formatRows(rows, columns, {format: "json"});

		expect(() => JSON.parse(result)).not.toThrow();
		expect(JSON.parse(result)).toEqual(rows);
	});

	it("projects only the requested columns in JSON output", () => {
		const result = formatRows(rows, ["slug"], {format: "json"});

		expect(JSON.parse(result)).toEqual([{slug: "epic"}, {slug: "bug"}]);
	});

	it("formats rows as a valid markdown table", () => {
		const result = formatRows(rows, columns, {format: "markdown"});

		const lines = result.split("\n");
		expect(lines[0]).toBe("| slug | name | fields |");
		expect(lines[1]).toBe("| --- | --- | --- |");
		expect(lines[2]).toBe("| epic | Epic | 3 |");
		expect(lines[3]).toBe("| bug | Bug | 2 |");
	});

	it("treats the \"md\" format as an alias of markdown", () => {
		expect(formatRows(rows, columns, {format: "md"})).toBe(
			formatRows(rows, columns, {format: "markdown"}),
		);
	});

	it("handles an empty list of rows without throwing", () => {
		expect(() => formatRows([], columns)).not.toThrow();
		expect(JSON.parse(formatRows([], columns, {format: "json"}))).toEqual([]);
	});
});

describe("renderForDisplay", () => {
	it("leaves table and json content unchanged", () => {
		const table = formatRows(rows, columns);
		const json = formatRows(rows, columns, {format: "json"});

		expect(renderForDisplay(table, "table")).toBe(table);
		expect(renderForDisplay(json, "json")).toBe(json);
		expect(renderForDisplay(table, undefined)).toBe(table);
	});

	it("styles markdown content for the terminal instead of returning it raw", () => {
		const markdown = formatRows(rows, columns, {format: "markdown"});

		const styled = renderForDisplay(markdown, "markdown");

		expect(styled).not.toBe(markdown);
		expect(styled).toContain("epic");
	});

	it("styles the \"md\" alias the same way as \"markdown\"", () => {
		const markdown = formatRows(rows, columns, {format: "md"});

		expect(renderForDisplay(markdown, "md")).toBe(renderForDisplay(markdown, "markdown"));
	});
});

describe("resolveOutputFormat", () => {
	it("returns the format as-is when a single source is given", () => {
		expect(resolveOutputFormat({format: "json"})).toEqual({ok: true, format: "json"});
		expect(resolveOutputFormat({json: true})).toEqual({ok: true, format: "json"});
		expect(resolveOutputFormat({md: true})).toEqual({ok: true, format: "md"});
	});

	it("returns an undefined format when nothing is given", () => {
		expect(resolveOutputFormat({})).toEqual({ok: true, format: undefined});
	});

	it("rejects combining --format with a shorthand", () => {
		const result = resolveOutputFormat({format: "json", md: true});

		expect(result.ok).toBe(false);
	});

	it("rejects combining --json and --md", () => {
		const result = resolveOutputFormat({json: true, md: true});

		expect(result.ok).toBe(false);
	});

	it("uses the default format only when no explicit format is given", () => {
		expect(resolveOutputFormat({}, "json")).toEqual({ok: true, format: "json"});
		expect(resolveOutputFormat({}, "md")).toEqual({ok: true, format: "md"});
	});

	it("gives priority to --format, --json and --md over the default format", () => {
		expect(resolveOutputFormat({format: "table"}, "json")).toEqual({ok: true, format: "table"});
		expect(resolveOutputFormat({json: true}, "md")).toEqual({ok: true, format: "json"});
		expect(resolveOutputFormat({md: true}, "json")).toEqual({ok: true, format: "md"});
	});

	it("still rejects conflicting explicit options when a default format is given", () => {
		expect(resolveOutputFormat({json: true, md: true}, "table").ok).toBe(false);
	});
});

describe("formatListTotals", () => {
	it("formats a single entry", () => {
		expect(formatListTotals([{label: "relations", count: 3}])).toBe("3 relations");
	});

	it("formats zero as a valid count", () => {
		expect(formatListTotals([{label: "relations", count: 0}])).toBe("0 relations");
	});

	it("formats several entries in order, without a trailing \";\"", () => {
		expect(formatListTotals([{label: "relations", count: 5}, {label: "fields", count: 15}])).toBe(
			"5 relations; 15 fields",
		);
	});

	it("formats an empty list of entries as an empty string", () => {
		expect(formatListTotals([])).toBe("");
	});
});

describe("formatFieldValues", () => {
	it("formats a single pair", () => {
		expect(formatFieldValues([{label: "points", value: 5}])).toBe("points: 5");
	});

	it("formats a missing value as empty, keeping the label", () => {
		expect(formatFieldValues([{label: "priority", value: undefined}, {label: "owner", value: null}])).toBe(
			"priority: ; owner: ",
		);
	});

	it("formats several pairs in order, including empty ones, without a trailing \";\"", () => {
		expect(formatFieldValues([{label: "priority", value: undefined}, {label: "points", value: 5}])).toBe(
			"priority: ; points: 5",
		);
	});

	it("keeps falsy but defined values (false, 0)", () => {
		expect(formatFieldValues([{label: "done", value: false}, {label: "points", value: 0}])).toBe(
			"done: false; points: 0",
		);
	});

	it("formats an empty list of entries as an empty string", () => {
		expect(formatFieldValues([])).toBe("");
	});
});

describe("formatRows with styled cells (Phase 50)", () => {
	const previousLevel = chalk.level;

	afterEach(() => {
		chalk.level = previousLevel;
	});

	it("aligns table columns on the visible width, ignoring ANSI sequences", () => {
		chalk.level = 1;
		const lines = formatRows([{a: chalk.yellow("5"), b: "x"}, {a: "long value", b: "y"}], ["a", "b"]).split("\n");

		expect(lines[1]).toContain("\u001b[");
		expect(stripAnsi(lines[1]).indexOf("x")).toBe(stripAnsi(lines[2]).indexOf("y"));
	});

	it("keeps the same layout as the unstyled table", () => {
		chalk.level = 1;
		const plain = formatRows([{a: "5", b: "x"}, {a: "long value", b: "y"}], ["a", "b"]);
		const styled = formatRows([{a: chalk.yellow("5"), b: "x"}, {a: "long value", b: "y"}], ["a", "b"]);

		expect(stripAnsi(styled)).toBe(plain);
	});
});

describe("formatFieldDate", () => {
	it("formats an ISO date as 📅 YYYY/MM/DD-HH:II:SS (UTC)", () => {
		expect(formatFieldDate("2026-03-07T09:05:02.000Z")).toBe("📅 2026/03/07-09:05:02");
		expect(formatFieldDate(new Date("2026-12-30T23:59:59Z"))).toBe("📅 2026/12/30-23:59:59");
	});

	it("keeps a value that is not a date as is", () => {
		expect(formatFieldDate("soon")).toBe("soon");
	});
});

describe("formatFieldValues by field type (Phase 50)", () => {
	const previousLevel = chalk.level;
	const entries = [
		{label: "points", value: 5, type: TicketFieldTypeEnum.NUMBER},
		{label: "done", value: false, type: TicketFieldTypeEnum.BOOLEAN},
		{label: "due", value: "2026-03-07T09:05:02.000Z", type: TicketFieldTypeEnum.DATE},
		{label: "note", value: "hi", type: TicketFieldTypeEnum.STRING},
		{label: "empty", value: undefined, type: TicketFieldTypeEnum.NUMBER},
	];

	afterEach(() => {
		chalk.level = previousLevel;
	});

	it("colors numbers yellow and booleans violet, and reformats dates", () => {
		chalk.level = 1;

		expect(formatFieldValues(entries, {decorate: true, colorize: true})).toBe(
			`points: ${chalk.yellow("5")}; done: ${chalk.magenta("false")}; due: 📅 2026/03/07-09:05:02; note: hi; empty: `,
		);
	});

	it("reformats dates but adds no ANSI sequence without colorize (file output)", () => {
		chalk.level = 1;

		expect(formatFieldValues(entries, {decorate: true})).toBe(
			"points: 5; done: false; due: 📅 2026/03/07-09:05:02; note: hi; empty: ",
		);
	});

	it("keeps raw values without style (JSON)", () => {
		chalk.level = 1;

		expect(formatFieldValues(entries)).toBe("points: 5; done: false; due: 2026-03-07T09:05:02.000Z; note: hi; empty: ");
	});
});

describe("formatList", () => {
	it("formats items as a bullet list", () => {
		expect(formatList(["a", "b"])).toBe("- a\n- b");
	});

	it("formats a single item", () => {
		expect(formatList(["a"])).toBe("- a");
	});

	it("formats an empty list as \"(none)\"", () => {
		expect(formatList([])).toBe("(none)");
	});
});

describe("writeOutput", () => {
	let directory: string;

	afterEach(async () => {
		if (directory) {
			await rm(directory, {recursive: true, force: true});
		}
	});

	it("writes the formatted content to the given file", async () => {
		directory = await mkdtemp(join(tmpdir(), "output-formatter-"));
		const filePath = join(directory, "output.md");

		await writeOutput("hello", filePath);

		expect(await readFile(filePath, "utf-8")).toBe("hello");
	});
});

describe("formatRows markdown cells containing pipes and backslashes (B4)", () => {
	it("escapes a pipe so the row keeps exactly one cell per column", () => {
		const result = formatRows([{id: 1, title: "a | b"}], ["id", "title"], {format: "md"});

		expect(result.split("\n")[2]).toBe("| 1 | a \\| b |");
	});

	it("escapes a backslash so that it cannot swallow the next character", () => {
		const result = formatRows([{id: 1, title: "C:\\dir | x"}], ["id", "title"], {format: "md"});

		expect(result.split("\n")[2]).toBe("| 1 | C:\\\\dir \\| x |");
	});
});
