import {describe, expect, it} from "vitest";
import {STATUS_TEMPLATES} from "./status-templates";
import {StatusTemplateEnum} from "./status-template.enum";

describe("STATUS_TEMPLATES", () => {
	it("creates no status for the default template", () => {
		expect(STATUS_TEMPLATES[StatusTemplateEnum.DEFAULT]).toEqual([]);
	});

	it("creates backlog, wip, done and cancel for the light template", () => {
		const names = STATUS_TEMPLATES[StatusTemplateEnum.LIGHT].map((status) => status.name);

		expect(names).toEqual(["backlog", "wip", "done", "cancel"]);
	});

	it("creates backlog, todo, in-progress, in-review, done and cancelled for the jira template", () => {
		const names = STATUS_TEMPLATES[StatusTemplateEnum.JIRA].map((status) => status.name);

		expect(names).toEqual(["backlog", "todo", "in-progress", "in-review", "done", "cancelled"]);
	});
});
