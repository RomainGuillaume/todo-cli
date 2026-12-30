import type { CreateTicket } from "../../../entities/ticket/create/create-ticket.entity.js";
import type { Ticket } from "../../../entities/ticket/ticket.entity.js";

export interface ICreateTicketUseCase {
	execute(ticket: CreateTicket): Promise<Ticket>;
}
