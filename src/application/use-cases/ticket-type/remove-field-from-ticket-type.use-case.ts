import type { Id } from "../../../core/data/id.type.js";
import type { TicketField } from "../../../core/entities/ticket-field/ticket-field.entity.js";
import type { TicketFieldRepositoryPort } from "../../../core/ports/repositories/ticket-field.repository.port.js";
import type { TicketRepositoryPort } from "../../../core/ports/repositories/ticket.repository.port.js";
import { NotFoundException } from "../../../core/errors/resource/not-found.exception.js";

/**
 * Removes a field from an existing ticket type and retro-applies the
 * removal to every ticket of that type (Phase 27, Lot 6): the
 * corresponding key is stripped from each existing ticket's `fields` JSON.
 */
export class RemoveFieldFromTicketTypeUseCase {
	public constructor(
		private readonly ticketFieldRepository: TicketFieldRepositoryPort,
		private readonly ticketRepository: TicketRepositoryPort,
	) {}

	public async execute(fieldId: Id): Promise<TicketField> {
		const field = await this.ticketFieldRepository.get(fieldId);

		if (!field) {
			throw new NotFoundException("ticket_field", fieldId);
		}

		const deleted = await this.ticketFieldRepository.delete(fieldId);

		const {data: tickets} = await this.ticketRepository.find();

		for (const ticket of tickets) {
			if (ticket.ticketTypeId !== field.ticketTypeId || !(field.name in ticket.fields)) {
				continue;
			}

			const fields = {...ticket.fields};
			delete fields[field.name];

			await this.ticketRepository.update(ticket.id, {fields});
		}

		return deleted;
	}
}
