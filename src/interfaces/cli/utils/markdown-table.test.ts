import {describe, expect, it} from "vitest";
import {z} from "zod";
import {parseMarkdownTable, markdownTableToObject, MarkdownTableError} from "./markdown-table";
import {formatRows} from "./output-formatter";

const schema = z.object({
	name: z.string(),
	organizationSlug: z.string().optional(),
});

describe("parseMarkdownTable", () => {
	it("parses a header, separator and single data row", () => {
		const content = "| name | organizationSlug |\n|---|---|\n| Acme | acme |";

		expect(parseMarkdownTable(content)).toEqual({
			columns: ["name", "organizationSlug"],
			row: {name: "Acme", organizationSlug: "acme"},
		});
	});

	it("rejects a document with fewer than two lines", () => {
		expect(() => parseMarkdownTable("| name |")).toThrow(MarkdownTableError);
	});

	it("rejects an invalid separator line", () => {
		const content = "| name |\n| not-a-separator |\n| Acme |";

		expect(() => parseMarkdownTable(content)).toThrow(MarkdownTableError);
	});

	it("rejects a document with no data row", () => {
		const content = "| name |\n|---|";

		expect(() => parseMarkdownTable(content)).toThrow(/found none/);
	});

	it("rejects a document with more than one data row", () => {
		const content = "| name |\n|---|\n| Acme |\n| Beta |";

		expect(() => parseMarkdownTable(content)).toThrow(/found 2/);
	});
});

describe("markdownTableToObject", () => {
	it("round-trips an object through formatRows(..., {format: \"md\"})", () => {
		const data = {name: "Acme", organizationSlug: undefined};
		const columns = Object.keys(schema.shape);
		const markdown = formatRows([data], columns, {format: "md"});

		expect(markdownTableToObject(markdown, schema)).toEqual({name: "Acme", organizationSlug: undefined});
	});

	it("rejects a table with a missing column", () => {
		const content = "| name |\n|---|\n| Acme |";

		expect(() => markdownTableToObject(content, schema)).toThrow(/missing column\(s\): organizationSlug/);
	});

	it("rejects a table with an unknown column", () => {
		const content = "| name | organizationSlug | extra |\n|---|---|---|\n| Acme | acme | nope |";

		expect(() => markdownTableToObject(content, schema)).toThrow(/unknown column\(s\): extra/);
	});
});

describe("escaped pipes and backslashes (B4)", () => {
	it("keeps an escaped pipe inside its cell", () => {
		const content = "| id | title |\n|---|---|\n| 1 | a \\| b |";

		expect(parseMarkdownTable(content)).toEqual({columns: ["id", "title"], row: {id: "1", title: "a | b"}});
	});

	it("still splits on an unescaped pipe that follows an escaped backslash", () => {
		const content = "| id | title |\n|---|---|\n| 1 | a\\\\| b |";

		// `a\\` is an escaped backslash, so the following `|` is a real separator: 3 cells for 2 columns.
		expect(() => parseMarkdownTable(content)).toThrow(/found 3/);
	});

	it("reads back exactly what formatRows wrote, whatever pipes and backslashes the value holds", () => {
		for (const name of ["A | B", "A\\", "a\\|b", "C:\\dir\\", "||", "\\\\|"]) {
			const markdown = formatRows([{name}], ["name"], {format: "md"});

			expect(parseMarkdownTable(markdown).row.name, name).toBe(name);
		}
	});
});
