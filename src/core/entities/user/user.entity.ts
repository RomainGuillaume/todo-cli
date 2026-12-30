import type { Entity } from "../entity.type.js";
import type { Id } from "../../data/id.type.js";

export type User = Entity & {
	organizationId: Id;
	name: string;
	createdByUserId: Id | null;
	updatedByUserId: Id | null;
};
