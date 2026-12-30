import type { Id } from "../../../data/id.type.js";

export type CreateStatus = {
	icon: string;
	name: string;
	organizationId?: Id | null;
	projectId?: Id | null;
};
