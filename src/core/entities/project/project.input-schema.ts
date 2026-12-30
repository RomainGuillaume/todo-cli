import {z} from "zod";

/**
 * Input schema for creating a project via the generic input mechanism (ADR-0006).
 * `organizationSlug` is optional: when omitted, the caller falls back to the
 * same "single organization" default used by the interactive prompt.
 */
export const createProjectInputSchema = z.object({
	organizationSlug: z.string().min(1).optional(),
	name: z.string().min(1, "A name is required"),
});

/**
 * Input schema for updating/applying a project. `slug` identifies the
 * existing project to target (used by `apply`), `organizationSlug`
 * disambiguates it when the slug alone is ambiguous (same role as
 * `resolveSingleProject`'s `--organization` option); all fields optional,
 * the caller enforces that at least one is provided (ADR-0006 point 2).
 */
export const updateProjectInputSchema = z.object({
	slug: z.string().min(1).optional(),
	organizationSlug: z.string().min(1).optional(),
	name: z.string().min(1, "A name is required").optional(),
});

export type CreateProjectInput = z.infer<typeof createProjectInputSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectInputSchema>;
