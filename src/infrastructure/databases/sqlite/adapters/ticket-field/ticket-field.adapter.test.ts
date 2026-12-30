import {describe, expect, it} from "vitest";
import {updateTicketFieldToPersistent} from "./ticket-field.adapter";
import {TicketFieldTypeEnum} from "../../../../../core/entities/ticket-field/ticket-field-type.enum";

describe("updateTicketFieldToPersistent", () => {
	it("keeps the stored key (name) when the label changes", () => {
		const persistent = updateTicketFieldToPersistent({
			name: "severity", label: "Gravity of the issue", required: false, type: TicketFieldTypeEnum.STRING,
			content: {_value: null}, ticketTypeId: 1,
		});

		expect(persistent.name).toBe("severity");
		expect(persistent.label).toBe("Gravity of the issue");
	});
});
