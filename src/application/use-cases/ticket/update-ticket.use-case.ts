import type { Id } from "../../../core/data/id.type.js";
import type { UpdateTicket } from "../../../core/entities/ticket/update/update-ticket.entity.js";
import type { Ticket } from "../../../core/entities/ticket/ticket.entity.js";
import type { IUpdateTicketUseCase } from "../../../core/ports/use-cases/ticket/update-ticket.interface.js";
import type { TicketRepositoryPort } from "../../../core/ports/repositories/ticket.repository.port.js";

/**
 * Updates a ticket. No status transition constraint is enforced (ADR-0003,
 * Point 12): any status from the same organization/project scope as the
 * ticket can be chosen, that check being already enforced by
 * `TicketRepositoryPort.update()` (Phase 17).
 *
 * Children (Phase 25, Lot 6) are attached after the update, additively: any
 * child listed is added, existing children are left untouched.
 */
export class UpdateTicketUseCase implements IUpdateTicketUseCase {
	public constructor(private readonly ticketRepository: TicketRepositoryPort) {}

	public async execute(id: Id, ticket: UpdateTicket): Promise<Ticket> {
		const updated = await this.ticketRepository.update(id, ticket);

		for (const child of ticket.children ?? []) {
			await this.ticketRepository.addChild(updated.id, child.childTicketId, child.relationName);
		}

		return updated;
	}
}
