import type { Entity } from "../entity.type.js";
import type { Id } from "../../data/id.type.js";

export type Status = Entity & {
	icon: string;
	slug: string;
	name: string;
	organizationId: Id | null;
	projectId: Id | null;
	createdByUserId: Id | null;
	updatedByUserId: Id | null;
};
