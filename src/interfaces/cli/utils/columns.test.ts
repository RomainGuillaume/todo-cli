import {describe, it, expect} from "vitest";
import {resolveColumns} from "./columns.js";

describe("resolveColumns", () => {
	it("keeps every available column, in order, when --columns is not given", () => {
		const result = resolveColumns(["id", "slug", "name"], {});

		expect(result).toEqual({ok: true, columns: ["id", "slug", "name"]});
	});

	it("keeps only the requested columns, in the requested order", () => {
		const result = resolveColumns(["id", "slug", "name"], {columns: "name,id"});

		expect(result).toEqual({ok: true, columns: ["name", "id"]});
	});

	it("trims whitespace around column names and ignores empty entries", () => {
		const result = resolveColumns(["id", "slug", "name"], {columns: " id , , name "});

		expect(result).toEqual({ok: true, columns: ["id", "name"]});
	});

	it("returns an explicit error when a requested column does not exist", () => {
		const result = resolveColumns(["id", "slug", "name"], {columns: "id,color"});

		expect(result).toEqual({
			ok: false,
			error: "Unknown column(s): color. Available columns: id, slug, name",
		});
	});
});
