import {describe, it, expect, afterEach} from "vitest";
import {mkdtemp, readFile, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {formatRows, writeOutput, renderForDisplay, resolveOutputFormat, formatListTotals, formatFieldValues, formatList} from "./output-formatter.js";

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
		expect(formatListTotals([{label: "relations", count: 3}])).toBe("3 relations;");
	});

	it("formats zero as a valid count", () => {
		expect(formatListTotals([{label: "relations", count: 0}])).toBe("0 relations;");
	});

	it("formats several entries in order", () => {
		expect(formatListTotals([{label: "relations", count: 5}, {label: "fields", count: 15}])).toBe(
			"5 relations; 15 fields;",
		);
	});

	it("formats an empty list of entries as an empty string", () => {
		expect(formatListTotals([])).toBe("");
	});
});

describe("formatFieldValues", () => {
	it("formats a single pair", () => {
		expect(formatFieldValues([{label: "points", value: 5}])).toBe("points: 5;");
	});

	it("formats a missing value as empty, keeping the label", () => {
		expect(formatFieldValues([{label: "priority", value: undefined}, {label: "owner", value: null}])).toBe(
			"priority: ; owner: ;",
		);
	});

	it("formats several pairs in order, including empty ones", () => {
		expect(formatFieldValues([{label: "priority", value: undefined}, {label: "points", value: 5}])).toBe(
			"priority: ; points: 5;",
		);
	});

	it("keeps falsy but defined values (false, 0)", () => {
		expect(formatFieldValues([{label: "done", value: false}, {label: "points", value: 0}])).toBe(
			"done: false; points: 0;",
		);
	});

	it("formats an empty list of entries as an empty string", () => {
		expect(formatFieldValues([])).toBe("");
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
