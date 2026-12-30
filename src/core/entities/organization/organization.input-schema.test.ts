import {describe, expect, it} from "vitest";
import {createOrganizationInputSchema, updateOrganizationInputSchema} from "./organization.input-schema";

describe("createOrganizationInputSchema", () => {
	it("accepts a valid payload", () => {
		expect(createOrganizationInputSchema.safeParse({name: "Acme"}).success).toBe(true);
	});

	it("rejects a missing name", () => {
		expect(createOrganizationInputSchema.safeParse({}).success).toBe(false);
	});
});

describe("updateOrganizationInputSchema", () => {
	it("accepts an empty payload (caller enforces at least one field)", () => {
		expect(updateOrganizationInputSchema.safeParse({}).success).toBe(true);
	});

	it("rejects an empty name", () => {
		expect(updateOrganizationInputSchema.safeParse({name: ""}).success).toBe(false);
	});
});
