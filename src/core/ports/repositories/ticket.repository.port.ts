import type { Id } from "../../data/id.type.js";
import type { PaginatedResponse } from "../../data/paginated-response.type.js";
import type { TicketQuery } from "../../entities/ticket/ticket.query.js";
import type { CreateTicket } from "../../entities/ticket/create/create-ticket.entity.js";
import type { Ticket } from "../../entities/ticket/ticket.entity.js";
import type { UpdateTicket } from "../../entities/ticket/update/update-ticket.entity.js";
import type { TicketChild } from "../../entities/ticket/relation/ticket-child.type.js";

export interface TicketRepositoryPort {
	get(id: Id): Promise<Ticket | null>;
	find(queries?: TicketQuery): Promise<PaginatedResponse<Ticket>>;
	create(value: CreateTicket): Promise<Ticket>;
	update(id: Id, value: UpdateTicket): Promise<Ticket>;
	delete(id: Id): Promise<Ticket>;
	addChild(parentTicketId: Id, childTicketId: Id, relationName: string): Promise<void>;
	removeChild(parentTicketId: Id, childTicketId: Id, relationName: string): Promise<void>;
	listChildren(parentTicketId: Id): Promise<TicketChild[]>;
}
