import {describe, expect, it, vi} from "vitest";
import {formatAuditDate, resolveAuditNames, toAuditCells, toAuditJson} from "./audit";

const users = (names: Record<number, string>) => ({
	findOne: vi.fn(async (id: number) => (names[id] ? {id, name: names[id]} : null) as never),
});

describe("resolveAuditNames", () => {
	it("resolves the creator and the last modifier names", async () => {
		const result = await resolveAuditNames(users({1: "Alice", 2: "Bob"}), {createdByUserId: 1, updatedByUserId: 2});

		expect(result).toEqual({createdBy: "Alice", updatedBy: "Bob"});
	});

	it("returns empty names for null authors without querying users", async () => {
		const source = users({1: "Alice"});

		const result = await resolveAuditNames(source, {createdByUserId: null, updatedByUserId: null});

		expect(result).toEqual({createdBy: "", updatedBy: ""});
		expect(source.findOne).not.toHaveBeenCalled();
	});

	it("returns an empty name for a user that no longer exists", async () => {
		const result = await resolveAuditNames(users({}), {createdByUserId: 9, updatedByUserId: 9});

		expect(result).toEqual({createdBy: "", updatedBy: ""});
	});
});

describe("formatAuditDate", () => {
	it("formats a date as YYYY-MM-DD", () => {
		expect(formatAuditDate(new Date("2026-12-30T23:00:00Z"))).toBe("2026-12-30");
	});
});

describe("toAuditCells / toAuditJson", () => {
	const entity = {createdAt: new Date("2026-12-01T10:00:00Z"), updatedAt: new Date("2026-12-30T10:00:00Z")};

	it("builds the detail cells, empty for an unknown author", () => {
		expect(toAuditCells(entity, {createdBy: "Alice", updatedBy: ""})).toEqual({
			createdBy: "Alice",
			updatedAt: "2026-12-30",
			updatedBy: "",
		});
	});

	it("builds the JSON keys, null for an unknown author", () => {
		expect(toAuditJson(entity, {createdBy: "", updatedBy: "Bob"})).toEqual({
			createdAt: "2026-12-01",
			createdBy: null,
			updatedAt: "2026-12-30",
			updatedBy: "Bob",
		});
	});
});
