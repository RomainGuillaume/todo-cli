import type { Id } from "../../../data/id.type.js";
import type { UpdateTicket } from "../../../entities/ticket/update/update-ticket.entity.js";
import type { Ticket } from "../../../entities/ticket/ticket.entity.js";

export interface IUpdateTicketUseCase {
	execute(id: Id, ticket: UpdateTicket): Promise<Ticket>;
}
