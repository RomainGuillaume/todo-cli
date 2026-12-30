import type { Id } from "../../data/id.type.js";
import type { PaginatedResponse } from "../../data/paginated-response.type.js";
import type { TicketQuery } from "../../entities/ticket/ticket.query.js";
import type { CreateTicket } from "../../entities/ticket/create/create-ticket.entity.js";
import type { Ticket } from "../../entities/ticket/ticket.entity.js";
import type { UpdateTicket } from "../../entities/ticket/update/update-ticket.entity.js";
import type { TicketRelation } from "../../entities/ticket/relation/ticket-relation.type.js";

export interface TicketRepositoryPort {
	get(id: Id): Promise<Ticket | null>;
	find(queries?: TicketQuery): Promise<PaginatedResponse<Ticket>>;
	create(value: CreateTicket): Promise<Ticket>;
	update(id: Id, value: UpdateTicket): Promise<Ticket>;
	delete(id: Id): Promise<Ticket>;
	addRelation(parentTicketId: Id, childTicketId: Id, relationName: string): Promise<void>;
	removeRelation(parentTicketId: Id, childTicketId: Id, relationName: string): Promise<void>;
	listRelations(parentTicketId: Id): Promise<TicketRelation[]>;
}
