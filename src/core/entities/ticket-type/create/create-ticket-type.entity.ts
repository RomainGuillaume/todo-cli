import type { Id } from "../../../data/id.type.js";
import type { TicketTypeColorEnum } from "../ticket-type-color.enum.js";

export type CreateTicketType = {
	color: TicketTypeColorEnum;
	name: string;
	organizationId?: Id | null;
	projectId?: Id | null;
};
