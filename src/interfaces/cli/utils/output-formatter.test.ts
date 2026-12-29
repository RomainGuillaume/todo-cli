import {describe, it, expect, afterEach} from "vitest";
import {mkdtemp, readFile, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {formatRows, writeOutput} from "./output-formatter.js";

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
