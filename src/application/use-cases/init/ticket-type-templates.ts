import type {CreateTicketType} from "../../../core/entities/ticket-type/create/create-ticket-type.entity.js";
import {TicketTypeColorEnum} from "../../../core/entities/ticket-type/ticket-type-color.enum.js";
import {TicketTypeTemplateEnum} from "./ticket-type-template.enum.js";

/**
 * Hardcoded catalogue of ticket type templates applied at initialization (ADR-0004).
 * No remote download/edition in this iteration.
 */
export const TICKET_TYPE_TEMPLATES: Readonly<Record<TicketTypeTemplateEnum, readonly CreateTicketType[]>> = {
	[TicketTypeTemplateEnum.DEFAULT]: [],
	[TicketTypeTemplateEnum.LIGHT]: [
		{name: "epic", color: TicketTypeColorEnum.PURPLE},
		{name: "us", color: TicketTypeColorEnum.GREEN},
		{name: "ticket", color: TicketTypeColorEnum.BLUE},
		{name: "bug", color: TicketTypeColorEnum.RED},
	],
	[TicketTypeTemplateEnum.JIRA]: [
		{name: "epic", color: TicketTypeColorEnum.PURPLE},
		{name: "story", color: TicketTypeColorEnum.GREEN},
		{name: "task", color: TicketTypeColorEnum.BLUE},
		{name: "bug", color: TicketTypeColorEnum.RED},
		{name: "subtask", color: TicketTypeColorEnum.ORANGE},
	],
};
