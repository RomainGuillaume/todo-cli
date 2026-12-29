export const projectUserTableName: string = "project_user";

export type ProjectUserModel = {
	project_id: number;
	user_id: number;
	created_at?: Date | string;
};
