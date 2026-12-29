import {describe, it, expect} from "vitest";
import {parseFilterOption} from "./filter-parser.js";

describe("parseFilterOption", () => {
	it("parses a comma-separated list of field/operator/value expressions", () => {
		const result = parseFilterOption("slug=ticket, date>=2026/10/01, name=.serSto.[a-z]");

		expect(result).toEqual({
			ok: true,
			filters: [
				{field: "slug", operator: "=", value: "ticket"},
				{field: "date", operator: ">=", value: "2026/10/01"},
				{field: "name", operator: "=", value: ".serSto.[a-z]"},
			],
		});
	});

	it("parses the <= operator", () => {
		const result = parseFilterOption("date<=2026/10/01");

		expect(result).toEqual({
			ok: true,
			filters: [{field: "date", operator: "<=", value: "2026/10/01"}],
		});
	});

	it("trims surrounding whitespace around fields and values", () => {
		const result = parseFilterOption("  slug  =  ticket  ");

		expect(result).toEqual({
			ok: true,
			filters: [{field: "slug", operator: "=", value: "ticket"}],
		});
	});

	it("returns an explicit error when no known operator is found", () => {
		const result = parseFilterOption("slug");

		expect(result.ok).toBe(false);
		expect(result).toHaveProperty("error");
	});

	it("returns an explicit error when the field name is missing", () => {
		const result = parseFilterOption("=ticket");

		expect(result.ok).toBe(false);
	});

	it("returns an explicit error when the value is missing", () => {
		const result = parseFilterOption("slug=");

		expect(result.ok).toBe(false);
	});

	it("never throws, even on invalid syntax", () => {
		expect(() => parseFilterOption("not a valid filter at all ???")).not.toThrow();
	});
});
