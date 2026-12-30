import type { CreateTicket } from "../../../core/entities/ticket/create/create-ticket.entity.js";
import type { Ticket } from "../../../core/entities/ticket/ticket.entity.js";
import type { ICreateTicketUseCase } from "../../../core/ports/use-cases/ticket/create-ticket.interface.js";
import type { TicketRepositoryPort } from "../../../core/ports/repositories/ticket.repository.port.js";

/**
 * Creates a ticket. The actual scope validation (the ticket's type and
 * status must belong to the same organization/project as its project,
 * ADR-0003) is enforced by `TicketRepositoryPort.create()` itself (Phase
 * 17), since it must hold regardless of the caller.
 *
 * Children (Phase 25, Lot 6) are attached after creation, in declaration
 * order: a ticket can have children of any type, no protection is added
 * (explicit decision, cf. Lot 6).
 */
export class CreateTicketUseCase implements ICreateTicketUseCase {
	public constructor(private readonly ticketRepository: TicketRepositoryPort) {}

	public async execute(ticket: CreateTicket): Promise<Ticket> {
		const created = await this.ticketRepository.create(ticket);

		for (const child of ticket.children ?? []) {
			await this.ticketRepository.addChild(created.id, child.childTicketId, child.relationName);
		}

		return created;
	}
}
