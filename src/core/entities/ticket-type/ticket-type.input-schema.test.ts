import {describe, expect, it} from "vitest";
import {createTicketTypeInputSchema, updateTicketTypeInputSchema} from "./ticket-type.input-schema";
import {TicketTypeColorEnum} from "./ticket-type-color.enum";

describe("createTicketTypeInputSchema", () => {
	it("accepts a valid payload", () => {
		expect(
			createTicketTypeInputSchema.safeParse({name: "epic", color: TicketTypeColorEnum.PURPLE, organizationSlug: "acme"}).success,
		).toBe(true);
	});

	it("rejects an invalid color", () => {
		expect(createTicketTypeInputSchema.safeParse({name: "epic", color: "not-a-color"}).success).toBe(false);
	});
});

describe("updateTicketTypeInputSchema", () => {
	it("accepts an empty payload (caller enforces at least one field)", () => {
		expect(updateTicketTypeInputSchema.safeParse({}).success).toBe(true);
	});

	it("accepts a slug plus a changed field", () => {
		expect(updateTicketTypeInputSchema.safeParse({slug: "epic", name: "Epic"}).success).toBe(true);
	});
});
