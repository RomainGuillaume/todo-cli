import {z} from "zod";

/**
 * Input schema for creating a user via the generic input mechanism (ADR-0006).
 * `organizationSlug` is optional: when omitted, the caller falls back to the
 * same "single organization" default used by the interactive prompt.
 */
export const createUserInputSchema = z.object({
	organizationSlug: z.string().min(1).optional(),
	name: z.string().min(1, "A name is required"),
});

/**
 * Input schema for updating/applying a user. `idOrName` identifies the
 * existing user to target (used by `apply`, same resolution as
 * `resolveSingleUser`); all fields optional, the caller enforces that at
 * least one is provided (ADR-0006 point 2).
 */
export const updateUserInputSchema = z.object({
	idOrName: z.string().min(1).optional(),
	name: z.string().min(1, "A name is required").optional(),
});

export type CreateUserInput = z.infer<typeof createUserInputSchema>;
export type UpdateUserInput = z.infer<typeof updateUserInputSchema>;
