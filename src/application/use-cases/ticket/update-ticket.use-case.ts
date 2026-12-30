import type { Id } from "../../../core/data/id.type.js";
import type { UpdateTicket } from "../../../core/entities/ticket/update/update-ticket.entity.js";
import type { Ticket } from "../../../core/entities/ticket/ticket.entity.js";
import type { IUpdateTicketUseCase } from "../../../core/ports/use-cases/ticket/update-ticket.interface.js";
import type { TicketRepositoryPort } from "../../../core/ports/repositories/ticket.repository.port.js";
import type { TicketFieldRepositoryPort } from "../../../core/ports/repositories/ticket-field.repository.port.js";
import { NotFoundException } from "../../../core/errors/resource/not-found.exception.js";
import { computeBroken } from "../../../core/entities/ticket/ticket-broken.js";

/**
 * Updates a ticket. No status transition constraint is enforced (ADR-0003,
 * Point 12): any status from the same organization/project scope as the
 * ticket can be chosen, that check being already enforced by
 * `TicketRepositoryPort.update()` (Phase 17).
 *
 * Relations (Phase 25, Lot 6) are attached after the update, additively: any
 * relation listed is added, existing relations are left untouched.
 *
 * `broken` (ADR-0008, Phase 47) is recomputed on every update from the
 * required fields declared by the ticket's type and the ticket's final
 * `fields`, then handed to the repository, which only persists it.
 */
export class UpdateTicketUseCase implements IUpdateTicketUseCase {
	public constructor(
		private readonly ticketRepository: TicketRepositoryPort,
		private readonly ticketFieldRepository: TicketFieldRepositoryPort,
	) {}

	public async execute(id: Id, ticket: UpdateTicket): Promise<Ticket> {
		const current = await this.ticketRepository.get(id);

		if (!current) {
			throw new NotFoundException("ticket", id);
		}

		const {data: declaredFields} = await this.ticketFieldRepository.find();
		const typeFields = declaredFields.filter((field) => field.ticketTypeId === current.ticketTypeId);
		const updated = await this.ticketRepository.update(id, {
			...ticket,
			broken: computeBroken(typeFields, ticket.fields ?? current.fields),
		});

		for (const relation of ticket.relations ?? []) {
			await this.ticketRepository.addRelation(updated.id, relation.childTicketId, relation.relationName);
		}

		return updated;
	}
}
