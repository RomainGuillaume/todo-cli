import type { CreateTicket } from "../../../core/entities/ticket/create/create-ticket.entity.js";
import type { Ticket } from "../../../core/entities/ticket/ticket.entity.js";
import type { ICreateTicketUseCase } from "../../../core/ports/use-cases/ticket/create-ticket.interface.js";
import type { TicketRepositoryPort } from "../../../core/ports/repositories/ticket.repository.port.js";
import type { TicketFieldRepositoryPort } from "../../../core/ports/repositories/ticket-field.repository.port.js";
import { computeBroken } from "../../../core/entities/ticket/ticket-broken.js";

/**
 * Creates a ticket. The actual scope validation (the ticket's type and
 * status must belong to the same organization/project as its project,
 * ADR-0003) is enforced by `TicketRepositoryPort.create()` itself (Phase
 * 17), since it must hold regardless of the caller.
 *
 * Relations (Phase 25, Lot 6) are attached after creation, in declaration
 * order: a ticket can have relations to any type, no protection is added
 * (explicit decision, cf. Lot 6).
 *
 * `broken` (ADR-0008, Phase 47) is computed here from the required fields
 * declared by the ticket's type and the final `fields` of the payload, then
 * handed to the repository, which only persists it.
 */
export class CreateTicketUseCase implements ICreateTicketUseCase {
	public constructor(
		private readonly ticketRepository: TicketRepositoryPort,
		private readonly ticketFieldRepository: TicketFieldRepositoryPort,
	) {}

	public async execute(ticket: CreateTicket): Promise<Ticket> {
		const {data: declaredFields} = await this.ticketFieldRepository.find();
		const typeFields = declaredFields.filter((field) => field.ticketTypeId === ticket.ticketTypeId);
		const created = await this.ticketRepository.create({
			...ticket,
			broken: computeBroken(typeFields, ticket.fields ?? {}),
		});

		for (const relation of ticket.relations ?? []) {
			await this.ticketRepository.addRelation(created.id, relation.childTicketId, relation.relationName);
		}

		return created;
	}
}
