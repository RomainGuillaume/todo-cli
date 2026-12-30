import {describe, expect, it} from "vitest";
import {createUserInputSchema, updateUserInputSchema} from "./user.input-schema";

describe("createUserInputSchema", () => {
	it("accepts a valid payload", () => {
		expect(createUserInputSchema.safeParse({name: "Maxwell"}).success).toBe(true);
	});

	it("rejects a missing name", () => {
		expect(createUserInputSchema.safeParse({organizationSlug: "acme"}).success).toBe(false);
	});
});

describe("updateUserInputSchema", () => {
	it("accepts an empty payload (caller enforces at least one field)", () => {
		expect(updateUserInputSchema.safeParse({}).success).toBe(true);
	});
});
