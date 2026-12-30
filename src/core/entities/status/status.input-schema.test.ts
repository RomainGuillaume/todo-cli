import {describe, expect, it} from "vitest";
import {createStatusInputSchema, updateStatusInputSchema} from "./status.input-schema";

describe("createStatusInputSchema", () => {
	it("accepts a valid payload scoped to an organization", () => {
		expect(createStatusInputSchema.safeParse({icon: "✅", name: "Done", organizationSlug: "acme"}).success).toBe(true);
	});

	it("rejects a missing icon", () => {
		expect(createStatusInputSchema.safeParse({name: "Done", organizationSlug: "acme"}).success).toBe(false);
	});
});

describe("updateStatusInputSchema", () => {
	it("accepts an empty payload (caller enforces at least one field)", () => {
		expect(updateStatusInputSchema.safeParse({}).success).toBe(true);
	});

	it("accepts a slug plus a changed field", () => {
		expect(updateStatusInputSchema.safeParse({slug: "done", name: "Finished"}).success).toBe(true);
	});
});
