export const projectTableName: string = "project";

export type ProjectModel = {
	id?: number;
	organization_id?: number | null;
	name: string | null;
	slug: string | null;
	created_at?: Date | string;
	updated_at?: Date | string;
};
