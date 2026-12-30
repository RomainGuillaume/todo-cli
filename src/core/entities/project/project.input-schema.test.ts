import {describe, expect, it} from "vitest";
import {createProjectInputSchema, updateProjectInputSchema} from "./project.input-schema";

describe("createProjectInputSchema", () => {
	it("accepts a valid payload without organizationSlug", () => {
		expect(createProjectInputSchema.safeParse({name: "Website"}).success).toBe(true);
	});

	it("accepts a valid payload with organizationSlug", () => {
		expect(createProjectInputSchema.safeParse({name: "Website", organizationSlug: "acme"}).success).toBe(true);
	});

	it("rejects a missing name", () => {
		expect(createProjectInputSchema.safeParse({organizationSlug: "acme"}).success).toBe(false);
	});
});

describe("updateProjectInputSchema", () => {
	it("accepts an empty payload (caller enforces at least one field)", () => {
		expect(updateProjectInputSchema.safeParse({}).success).toBe(true);
	});
});
