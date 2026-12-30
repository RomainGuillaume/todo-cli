import {z} from "zod";
import {TicketTypeColorEnum} from "./ticket-type-color.enum.js";

/**
 * Input schema for creating a ticket type via the generic input mechanism
 * (ADR-0006). Exactly one of `organizationSlug`/`projectSlug` is expected;
 * that cross-field rule is enforced by the caller once slugs are resolved.
 */
export const createTicketTypeInputSchema = z.object({
	name: z.string().min(1, "A name is required"),
	color: z.nativeEnum(TicketTypeColorEnum),
	organizationSlug: z.string().min(1).optional(),
	projectSlug: z.string().min(1).optional(),
});

/**
 * Input schema for updating/applying a ticket type. `slug` identifies the
 * existing type to target (used by `apply`); field management (add/remove)
 * is out of scope of this schema (dedicated commands, Phase 27). All
 * fields optional, the caller enforces that at least one is provided.
 */
export const updateTicketTypeInputSchema = z.object({
	slug: z.string().min(1).optional(),
	name: z.string().min(1, "A name is required").optional(),
	color: z.nativeEnum(TicketTypeColorEnum).optional(),
	organizationSlug: z.string().min(1).optional(),
	projectSlug: z.string().min(1).optional(),
});

export type CreateTicketTypeInput = z.infer<typeof createTicketTypeInputSchema>;
export type UpdateTicketTypeInput = z.infer<typeof updateTicketTypeInputSchema>;
