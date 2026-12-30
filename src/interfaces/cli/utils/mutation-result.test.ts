import {afterEach, describe, expect, it, vi} from "vitest";
import {countChangedFields, countFilledFields, printMutationResult} from "./mutation-result";

describe("countFilledFields", () => {
	it("counts the values actually given", () => {
		expect(countFilledFields({name: "Acme", content: "", note: null, other: undefined})).toBe(1);
	});

	it("counts false and 0 as filled", () => {
		expect(countFilledFields({done: false, points: 0})).toBe(2);
	});

	it("counts one per entry of a nested object and one per array element", () => {
		expect(countFilledFields({title: "A", fields: {points: 5, note: "", done: true}, relations: [{}, {}]})).toBe(5);
	});

	it("is zero for an empty payload", () => {
		expect(countFilledFields({})).toBe(0);
	});
});

describe("countChangedFields", () => {
	it("ignores a field sent with its current value", () => {
		expect(countChangedFields({name: "Acme", color: 1}, {name: "Acme", color: 2})).toBe(1);
	});

	it("ignores undefined entries of the patch", () => {
		expect(countChangedFields({name: "Acme"}, {name: undefined})).toBe(0);
	});

	it("compares nested objects entry by entry", () => {
		const before = {fields: {points: 5, done: false}};

		expect(countChangedFields(before, {fields: {points: 5, done: true}})).toBe(1);
		expect(countChangedFields(before, {fields: {points: 5, done: false}})).toBe(0);
		expect(countChangedFields(before, {fields: {points: 8, done: true, note: "x"}})).toBe(3);
	});

	it("counts a nested object whose previous value is missing", () => {
		expect(countChangedFields({}, {fields: {points: 5, done: true}})).toBe(2);
	});

	it("compares arrays by value", () => {
		expect(countChangedFields({tags: ["a"]}, {tags: ["a"]})).toBe(0);
		expect(countChangedFields({tags: ["a"]}, {tags: ["a", "b"]})).toBe(1);
	});
});

describe("printMutationResult", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("prints the detail, then the count, then the banner", async () => {
		const lines: string[] = [];
		vi.spyOn(console, "log").mockImplementation((message: string) => {
			lines.push(message);
		});

		await printMutationResult("update", 2, async () => {
			console.log("DETAIL");
		});

		expect(lines[0]).toBe("DETAIL");
		expect(lines[1]).toBe("change=2");
		expect(lines[2]).toContain("update done.");
		expect(lines).toHaveLength(3);
	});

	it("uses the add banner for a creation", async () => {
		const lines: string[] = [];
		vi.spyOn(console, "log").mockImplementation((message: string) => {
			lines.push(message);
		});

		await printMutationResult("add", 0, async () => undefined);

		expect(lines).toEqual(["change=0", expect.stringContaining("add done.")]);
	});

	it("does not print the result when the detail rendering fails", async () => {
		const log = vi.spyOn(console, "log").mockImplementation(() => undefined);

		await expect(printMutationResult("add", 1, async () => {
			throw new Error("boom");
		})).rejects.toThrow("boom");

		expect(log).not.toHaveBeenCalled();
	});
});
