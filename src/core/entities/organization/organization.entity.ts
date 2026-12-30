import type { Entity } from "../entity.type.js";
import type { Id } from "../../data/id.type.js";

export type Organization = Entity & {
	name: string;
	slug: string;
	createdByUserId: Id | null;
	updatedByUserId: Id | null;
};
