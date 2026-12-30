export const statusTableName: string = "status";

export type StatusModel = {
	id?: number;
	icon: string | null;
	slug: string | null;
	name: string | null;
	organization_id?: number | null;
	project_id?: number | null;
	created_by_user_id?: number | null;
	updated_by_user_id?: number | null;
	created_at?: Date | string;
	updated_at?: Date | string;
};
