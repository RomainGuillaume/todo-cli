import type { Id } from "../../../data/id.type.js";

export type CreateUser = {
	organizationId: Id;
	name: string;
};
