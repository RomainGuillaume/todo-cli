import type { Id } from "../../../core/data/id.type.js";
import type { CreateTicketField } from "../../../core/entities/ticket-field/create/create-ticket-field.entity.js";
import type { TicketField } from "../../../core/entities/ticket-field/ticket-field.entity.js";
import type { TicketFieldRepositoryPort } from "../../../core/ports/repositories/ticket-field.repository.port.js";
import type { TicketRepositoryPort } from "../../../core/ports/repositories/ticket.repository.port.js";
import { computeBroken } from "../../../core/entities/ticket/ticket-broken.js";

/**
 * Adds a field to an existing ticket type and retro-applies it to every
 * ticket of that type (Phase 27, Lot 6): each existing ticket's `fields`
 * JSON is completed with the new key, using the field's default value when
 * provided (resolved once, here — e.g. "today" for a DATE field is stored
 * as a fixed value, never recomputed later).
 *
 * A required field without a default value is accepted (ADR-0008, Phase
 * 47): the existing tickets of the type left without a value for it are
 * flagged `broken`, which is recomputed for every ticket of the type.
 */
export class AddFieldToTicketTypeUseCase {
	public constructor(
		private readonly ticketFieldRepository: TicketFieldRepositoryPort,
		private readonly ticketRepository: TicketRepositoryPort,
	) {}

	public async execute(ticketTypeId: Id, field: Omit<CreateTicketField, "ticketTypeId">): Promise<TicketField> {
		const defaultValue = field.content?._value;
		const hasDefaultValue = defaultValue !== undefined && defaultValue !== null;

		const created = await this.ticketFieldRepository.create({...field, ticketTypeId});

		const {data: declaredFields} = await this.ticketFieldRepository.find();
		const typeFields = declaredFields.filter((candidate) => candidate.ticketTypeId === ticketTypeId);
		const {data: tickets} = await this.ticketRepository.find();

		for (const ticket of tickets) {
			if (ticket.ticketTypeId !== ticketTypeId) {
				continue;
			}

			const fields = {...ticket.fields};

			if (hasDefaultValue) {
				fields[created.name] = defaultValue;
			}

			await this.ticketRepository.update(ticket.id, {fields, broken: computeBroken(typeFields, fields)});
		}

		return created;
	}
}
