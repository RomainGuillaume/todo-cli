import {z} from "zod";
import {TicketTypeColorEnum} from "./ticket-type-color.enum.js";
import {TicketFieldTypeEnum} from "../ticket-field/ticket-field-type.enum.js";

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

/**
 * Shape of a single field definition inside a ticket type's JSON export
 * (Phase 30): the name identifies the field for diffing against existing
 * fields (no implicit rename), the other properties mirror what
 * `AddFieldToTicketTypeUseCase` needs to (re)create it.
 */
export const ticketTypeFieldExportSchema = z.object({
	name: z.string().min(1),
	label: z.string().min(1),
	type: z.nativeEnum(TicketFieldTypeEnum),
	required: z.boolean(),
	defaultValue: z.unknown().optional(),
});

/**
 * Input schema for `tea type apply` (Phase 30): extends
 * `updateTicketTypeInputSchema` with an optional `fields` array, only
 * reachable through a JSON file (the generic Markdown "single-row table"
 * contract, ADR-0006 point 4, has no room for a list and keeps using
 * `updateTicketTypeInputSchema` as-is). When provided, `fields` is diffed
 * by `name` against the type's existing fields and applied through the
 * Phase 27 use cases (add/remove with retro-application), never a direct
 * field update.
 */
export const applyTicketTypeInputSchema = updateTicketTypeInputSchema.extend({
	fields: z.array(ticketTypeFieldExportSchema).optional(),
});

export type TicketTypeFieldExport = z.infer<typeof ticketTypeFieldExportSchema>;
export type ApplyTicketTypeInput = z.infer<typeof applyTicketTypeInputSchema>;
