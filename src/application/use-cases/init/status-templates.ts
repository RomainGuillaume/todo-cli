import type {CreateStatus} from "../../../core/entities/status/create/create-status.entity.js";
import {StatusTemplateEnum} from "./status-template.enum.js";

/**
 * Hardcoded catalogue of status templates applied at initialization (ADR-0004, Lot 6).
 * No remote download/edition in this iteration. Chosen independently of the ticket
 * type template (separate question in the `init` assistant).
 */
export const STATUS_TEMPLATES: Readonly<Record<StatusTemplateEnum, readonly CreateStatus[]>> = {
	[StatusTemplateEnum.DEFAULT]: [],
	[StatusTemplateEnum.LIGHT]: [
		{icon: "📋", name: "backlog"},
		{icon: "🚧", name: "wip"},
		{icon: "✅", name: "done"},
		{icon: "🚫", name: "cancel"},
	],
	[StatusTemplateEnum.JIRA]: [
		{icon: "📋", name: "backlog"},
		{icon: "📝", name: "todo"},
		{icon: "🚧", name: "in-progress"},
		{icon: "🔎", name: "in-review"},
		{icon: "✅", name: "done"},
		{icon: "🚫", name: "cancelled"},
	],
};
