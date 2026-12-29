import type { Entity } from "../entity.type.js";

export type Organization = Entity & {
	name: string;
	slug: string;
};
