import {describe, expect, it} from "vitest";
import {TICKET_TYPE_TEMPLATES} from "./ticket-type-templates";
import {TicketTypeTemplateEnum} from "./ticket-type-template.enum";

describe("TICKET_TYPE_TEMPLATES", () => {
	it("creates no type for the default template", () => {
		expect(TICKET_TYPE_TEMPLATES[TicketTypeTemplateEnum.DEFAULT]).toEqual([]);
	});

	it("creates epic, us, ticket and bug for the light template", () => {
		const names = TICKET_TYPE_TEMPLATES[TicketTypeTemplateEnum.LIGHT].map((type) => type.name);

		expect(names).toEqual(["epic", "us", "ticket", "bug"]);
	});

	it("creates epic, story, task, bug and subtask for the jira template", () => {
		const names = TICKET_TYPE_TEMPLATES[TicketTypeTemplateEnum.JIRA].map((type) => type.name);

		expect(names).toEqual(["epic", "story", "task", "bug", "subtask"]);
	});
});
