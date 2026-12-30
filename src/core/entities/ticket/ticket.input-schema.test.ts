import {describe, expect, it} from "vitest";
import {createTicketInputSchema, updateTicketInputSchema} from "./ticket.input-schema";

describe("createTicketInputSchema", () => {
	it("accepts a valid payload without relations", () => {
		expect(
			createTicketInputSchema.safeParse({project: "web", type: "bug", status: "backlog", title: "Fix it"}).success,
		).toBe(true);
	});

	it("accepts a valid payload with relations", () => {
		const result = createTicketInputSchema.safeParse({
			project: "web", type: "bug", status: "backlog", title: "Fix it",
			relations: [{relationName: "blocks", childTicketId: "3"}],
		});

		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.relations).toEqual([{relationName: "blocks", childTicketId: 3}]);
		}
	});

	it("rejects a missing title", () => {
		expect(createTicketInputSchema.safeParse({project: "web", type: "bug", status: "backlog"}).success).toBe(false);
	});
});

describe("updateTicketInputSchema", () => {
	it("accepts an empty payload (caller enforces at least one field)", () => {
		expect(updateTicketInputSchema.safeParse({}).success).toBe(true);
	});

	it("accepts an id plus a changed field, used by apply", () => {
		expect(updateTicketInputSchema.safeParse({id: 1, title: "New title"}).success).toBe(true);
	});
});
