import {z} from "zod";

const ticketRelationInputSchema = z.object({
	relationName: z.string().min(1, "A relation name is required"),
	childTicketId: z.coerce.number().int().positive(),
});

/**
 * Input schema for creating a ticket via the generic input mechanism
 * (ADR-0006). `project`/`type`/`status` are resolved by slug, not by id
 * (ADR-0006 point 4), the same way `--project` is already used by the CLI.
 */
export const createTicketInputSchema = z.object({
	project: z.string().min(1, "A project slug is required"),
	type: z.string().min(1, "A ticket type slug is required"),
	status: z.string().min(1, "A status slug is required"),
	title: z.string().min(1, "A title is required"),
	content: z.string().optional(),
	fields: z.record(z.string(), z.unknown()).optional(),
	relations: z.array(ticketRelationInputSchema).optional(),
});

/**
 * Input schema for updating/applying a ticket. `id` identifies the
 * existing ticket to target (used by `apply`); all fields optional, the
 * caller enforces that at least one is provided (ADR-0006 point 2).
 */
export const updateTicketInputSchema = z.object({
	id: z.coerce.number().int().positive().optional(),
	status: z.string().min(1, "A status slug is required").optional(),
	title: z.string().min(1, "A title is required").optional(),
	content: z.string().optional(),
	fields: z.record(z.string(), z.unknown()).optional(),
	relations: z.array(ticketRelationInputSchema).optional(),
});

export type CreateTicketInput = z.infer<typeof createTicketInputSchema>;
export type UpdateTicketInput = z.infer<typeof updateTicketInputSchema>;
