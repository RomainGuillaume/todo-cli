import {z} from "zod";

/**
 * Input schema for creating a status via the generic input mechanism (ADR-0006).
 * Exactly one of `organizationSlug`/`projectSlug` is expected; that cross-field
 * rule is enforced by the caller (same validator as the interactive flow,
 * `assertExactlyOneScope`), once slugs are resolved to ids.
 */
export const createStatusInputSchema = z.object({
	icon: z.string().min(1, "An icon is required"),
	name: z.string().min(1, "A name is required"),
	organizationSlug: z.string().min(1).optional(),
	projectSlug: z.string().min(1).optional(),
});

/**
 * Input schema for updating/applying a status. `slug` identifies the
 * existing status to target (used by `apply`); all fields optional, the
 * caller enforces that at least one is provided (ADR-0006 point 2).
 */
export const updateStatusInputSchema = z.object({
	slug: z.string().min(1).optional(),
	icon: z.string().min(1, "An icon is required").optional(),
	name: z.string().min(1, "A name is required").optional(),
	organizationSlug: z.string().min(1).optional(),
	projectSlug: z.string().min(1).optional(),
});

export type CreateStatusInput = z.infer<typeof createStatusInputSchema>;
export type UpdateStatusInput = z.infer<typeof updateStatusInputSchema>;
