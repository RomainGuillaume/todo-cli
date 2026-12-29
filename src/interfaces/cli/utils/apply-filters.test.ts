import {describe, it, expect} from "vitest";
import {applyFilters} from "./apply-filters.js";

const rows = [
	{slug: "epic", name: "Epic", createdAt: new Date("2026-01-01")},
	{slug: "bug", name: "Bug", createdAt: new Date("2026-10-15")},
];

describe("applyFilters", () => {
	it("keeps rows matching an exact text filter", () => {
		expect(applyFilters(rows, [{field: "slug", operator: "=", value: "epic"}])).toEqual([rows[0]]);
	});

	it("treats the \"=\" operator as a regular expression", () => {
		expect(applyFilters(rows, [{field: "name", operator: "=", value: "^B"}])).toEqual([rows[1]]);
	});

	it("falls back to an exact string comparison when the value is not a valid regex", () => {
		expect(applyFilters(rows, [{field: "slug", operator: "=", value: "("}])).toEqual([]);
	});

	it("compares dates with >= and <=", () => {
		expect(applyFilters(rows, [{field: "createdAt", operator: ">=", value: "2026/06/01"}])).toEqual([rows[1]]);
		expect(applyFilters(rows, [{field: "createdAt", operator: "<=", value: "2026/06/01"}])).toEqual([rows[0]]);
	});

	it("combines several filters with a logical AND", () => {
		const result = applyFilters(rows, [
			{field: "slug", operator: "=", value: "epic"},
			{field: "createdAt", operator: "<=", value: "2026/06/01"},
		]);

		expect(result).toEqual([rows[0]]);
	});

	it("returns an empty array when a field is missing from the row", () => {
		expect(applyFilters(rows, [{field: "missing", operator: ">=", value: "1"}])).toEqual([]);
	});
});
