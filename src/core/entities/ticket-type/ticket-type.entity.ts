import type { Entity } from "../entity.type.js";
import type { Id } from "../../data/id.type.js";
import type { TicketTypeColorEnum } from "./ticket-type-color.enum";

export type TicketType = Entity & {
	color: TicketTypeColorEnum;
	name: string;
	slug: string;
	organizationId: Id | null;
	projectId: Id | null;
	createdByUserId: Id | null;
	updatedByUserId: Id | null;
};
