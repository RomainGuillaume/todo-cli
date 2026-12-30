import type { TicketFieldValues } from "./ticket-field-values.type.js";

/**
 * Computes the `broken` indicator of a ticket (ADR-0008, Phase 47): a ticket
 * is broken when at least one of the `required` fields declared by its type
 * has no entry in `fields` (missing key). An explicitly empty value (`""`,
 * `0`, `false`, `null`) is an entry, not a missing one. Independent of the
 * ticket's status.
 * @param declaredFields - The fields declared by the ticket's type.
 * @param fields - The ticket's field values.
 * @returns `true` when a required field has no value.
 */
export function computeBroken(
	declaredFields: ReadonlyArray<{ name: string; required: boolean }>,
	fields: TicketFieldValues,
): boolean {
	return declaredFields.some((field) => field.required && !(field.name in fields));
}
