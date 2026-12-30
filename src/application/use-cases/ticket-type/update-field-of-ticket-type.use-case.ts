import type { Id } from "../../../core/data/id.type.js";
import type { TicketField } from "../../../core/entities/ticket-field/ticket-field.entity.js";
import type { UpdateTicketFieldInput } from "../../../core/entities/ticket-field/ticket-field.input-schema.js";
import type { TicketFieldRepositoryPort } from "../../../core/ports/repositories/ticket-field.repository.port.js";
import type { TicketRepositoryPort } from "../../../core/ports/repositories/ticket.repository.port.js";
import { NotFoundException } from "../../../core/errors/resource/not-found.exception.js";
import { computeBroken } from "../../../core/entities/ticket/ticket-broken.js";

/**
 * Updates the declaration of a field of an existing ticket type (Phase 46,
 * Lot 6.1): label, required flag, type and/or default value. The stored key
 * (`name`) never changes.
 *
 * Effect on the existing tickets of the type:
 * - changing the label, the type or the default value never touches the
 *   values already entered (no automatic conversion on a type change);
 * - making a field required (it was not) gives the tickets that have no
 *   entry for it (key absent from `fields`, as `computeBroken` defines a
 *   missing field — an explicit `null` is an entry and is kept) the field's
 *   default value — the same principle as `AddFieldToTicketTypeUseCase`;
 * - whenever the `required` flag changes, `broken` is recomputed for every
 *   ticket of the type (ADR-0008, Phase 47): a required field without a
 *   default value is accepted and leaves the tickets lacking it broken,
 *   while making a field optional can repair them.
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

		const updated = await this.ticketFieldRepository.update(fieldId, {
			name: field.name,
			label,
			required,
			type,
			content: {_value: hasDefaultValue ? defaultValue : null},
			ticketTypeId: field.ticketTypeId,
		});

		if (required === field.required) {
			return updated;
		}

		const {data: declaredFields} = await this.ticketFieldRepository.find();
		const typeFields = declaredFields.filter((candidate) => candidate.ticketTypeId === field.ticketTypeId);
		const {data: tickets} = await this.ticketRepository.find();

		for (const ticket of tickets) {
			if (ticket.ticketTypeId !== field.ticketTypeId) {
				continue;
			}

			const fields = {...ticket.fields};

			if (required && hasDefaultValue && !(field.name in fields)) {
				fields[field.name] = defaultValue;
			}

			const broken = computeBroken(typeFields, fields);

			if (broken === ticket.broken && fields[field.name] === ticket.fields[field.name]) {
				continue;
			}

			await this.ticketRepository.update(ticket.id, {fields, broken});
		}

		return updated;
	}
}
