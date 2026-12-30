import {describe, expect, it} from "vitest";
import {updateTicketFieldInputSchema} from "./ticket-field.input-schema";
import {TicketFieldTypeEnum} from "./ticket-field-type.enum";

describe("updateTicketFieldInputSchema", () => {
	it("accepts any subset of label, required, type and defaultValue", () => {
		expect(updateTicketFieldInputSchema.safeParse({label: "New"}).success).toBe(true);
		expect(updateTicketFieldInputSchema.safeParse({required: true, defaultValue: "x"}).success).toBe(true);
		expect(updateTicketFieldInputSchema.safeParse({type: TicketFieldTypeEnum.NUMBER, defaultValue: null}).success).toBe(true);
	});

	it("rejects an empty label, a non-boolean required and an unknown type", () => {
		expect(updateTicketFieldInputSchema.safeParse({label: ""}).success).toBe(false);
		expect(updateTicketFieldInputSchema.safeParse({required: "yes"}).success).toBe(false);
		expect(updateTicketFieldInputSchema.safeParse({type: 99}).success).toBe(false);
	});

	it("keeps an explicit null default value so it can clear the default", () => {
		expect(updateTicketFieldInputSchema.parse({defaultValue: null})).toEqual({defaultValue: null});
	});
});
