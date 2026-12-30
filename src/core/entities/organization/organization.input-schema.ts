import {z} from "zod";

/**
 * Input schema for creating an organization via the generic input mechanism
 * (ADR-0006): the sole source of truth for JSON/Markdown/interactive validation.
 */
export const createOrganizationInputSchema = z.object({
	name: z.string().min(1, "A name is required"),
});

/**
 * Input schema for updating/applying an organization. `slug` identifies the
 * existing organization to target (used by `apply`); all fields optional,
 * the caller enforces that at least one is provided (ADR-0006 point 2).
 */
export const updateOrganizationInputSchema = z.object({
	slug: z.string().min(1).optional(),
	name: z.string().min(1, "A name is required").optional(),
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationInputSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationInputSchema>;
