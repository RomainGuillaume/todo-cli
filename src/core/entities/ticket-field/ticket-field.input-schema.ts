import {z} from "zod";
import {TicketFieldTypeEnum} from "./ticket-field-type.enum.js";

/**
 * Input schema for `tea type field update` (Phase 46), via the generic input
 * mechanism (ADR-0006). The field's `name` (the key stored in `ticket.fields`)
 * is deliberately absent: it is immutable. All properties are optional, the
 * caller enforces that at least one is provided. `defaultValue: null` clears
 * the default value.
 */
export const updateTicketFieldInputSchema = z.object({
	label: z.string().min(1, "A label is required").optional(),
	required: z.boolean().optional(),
	type: z.nativeEnum(TicketFieldTypeEnum).optional(),
	defaultValue: z.unknown().optional(),
});

export type UpdateTicketFieldInput = z.infer<typeof updateTicketFieldInputSchema>;
