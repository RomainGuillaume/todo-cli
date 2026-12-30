import type { Id } from "../../../core/data/id.type.js";
import type { TicketField } from "../../../core/entities/ticket-field/ticket-field.entity.js";
import type { UpdateTicketFieldInput } from "../../../core/entities/ticket-field/ticket-field.input-schema.js";
import type { TicketFieldRepositoryPort } from "../../../core/ports/repositories/ticket-field.repository.port.js";
import type { TicketRepositoryPort } from "../../../core/ports/repositories/ticket.repository.port.js";
import { NotFoundException } from "../../../core/errors/resource/not-found.exception.js";
import { MissingDefaultValueException } from "../../../core/errors/validation/missing-default-value.exception.js";

/**
 * Updates the declaration of a field of an existing ticket type (Phase 46,
 * Lot 6.1): label, required flag, type and/or default value. The stored key
 * (`name`) never changes.
 *
 * Effect on the existing tickets of the type:
 * - changing the label, the type or the default value never touches the
 *   values already entered (no automatic conversion on a type change);
 * - making a field required (it was not) gives the tickets that have no
 *   value for it the field's default value, so they stay valid — the same
 *   principle as `AddFieldToTicketTypeUseCase`.
 *
 * A field that would end up required without a default value is rejected
 * (guard kept as is until the "broken" indicator of ADR-0008 exists).
 */
export class UpdateFieldOfTicketTypeUseCase {
	public constructor(
		private readonly ticketFieldRepository: TicketFieldRepositoryPort,
		private readonly ticketRepository: TicketRepositoryPort,
	) {}

	public async execute(fieldId: Id, patch: UpdateTicketFieldInput): Promise<TicketField> {
		const field = await this.ticketFieldRepository.get(fieldId);

		if (!field) {
			throw new NotFoundException("ticket_field", fieldId);
		}

		const label = patch.label ?? field.label;
		const required = patch.required ?? field.required;
		const type = patch.type ?? field.type;
		const defaultValue = "defaultValue" in patch ? patch.defaultValue : field.content?._value;
		const hasDefaultValue = defaultValue !== undefined && defaultValue !== null;

		if (required && !hasDefaultValue) {
			throw new MissingDefaultValueException(label);
		}

		const updated = await this.ticketFieldRepository.update(fieldId, {
			name: field.name,
			label,
			required,
			type,
			content: {_value: hasDefaultValue ? defaultValue : null},
			ticketTypeId: field.ticketTypeId,
		});

		if (!required || field.required || !hasDefaultValue) {
			return updated;
		}

		const {data: tickets} = await this.ticketRepository.find();

		for (const ticket of tickets) {
			if (ticket.ticketTypeId !== field.ticketTypeId) {
				continue;
			}

			const current = ticket.fields[field.name];

			if (current !== undefined && current !== null) {
				continue;
			}

			await this.ticketRepository.update(ticket.id, {fields: {...ticket.fields, [field.name]: defaultValue}});
		}

		return updated;
	}
}
