import type { Id } from "../../../core/data/id.type.js";
import type { CreateTicketField } from "../../../core/entities/ticket-field/create/create-ticket-field.entity.js";
import type { TicketField } from "../../../core/entities/ticket-field/ticket-field.entity.js";
import type { TicketFieldRepositoryPort } from "../../../core/ports/repositories/ticket-field.repository.port.js";
import type { TicketRepositoryPort } from "../../../core/ports/repositories/ticket.repository.port.js";
import { MissingDefaultValueException } from "../../../core/errors/validation/missing-default-value.exception.js";

/**
 * Adds a field to an existing ticket type and retro-applies it to every
 * ticket of that type (Phase 27, Lot 6): each existing ticket's `fields`
 * JSON is completed with the new key, using the field's default value when
 * provided (resolved once, here — e.g. "today" for a DATE field is stored
 * as a fixed value, never recomputed later).
 *
 * A required field without a default value is rejected up front: applying
 * it would otherwise leave every existing ticket without a value for a
 * field declared as mandatory.
 */
export class AddFieldToTicketTypeUseCase {
	public constructor(
		private readonly ticketFieldRepository: TicketFieldRepositoryPort,
		private readonly ticketRepository: TicketRepositoryPort,
	) {}

	public async execute(ticketTypeId: Id, field: Omit<CreateTicketField, "ticketTypeId">): Promise<TicketField> {
		const defaultValue = field.content?._value;
		const hasDefaultValue = defaultValue !== undefined && defaultValue !== null;

		if (field.required && !hasDefaultValue) {
			throw new MissingDefaultValueException(field.label);
		}

		const created = await this.ticketFieldRepository.create({...field, ticketTypeId});

		const {data: tickets} = await this.ticketRepository.find();

		for (const ticket of tickets) {
			if (ticket.ticketTypeId !== ticketTypeId) {
				continue;
			}

			const fields = {...ticket.fields};

			if (hasDefaultValue) {
				fields[created.name] = defaultValue;
			}

			await this.ticketRepository.update(ticket.id, {fields});
		}

		return created;
	}
}
