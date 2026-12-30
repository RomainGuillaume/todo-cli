export const userTableName: string = "user";

export type UserModel = {
	id?: number;
	organization_id?: number | null;
	name: string | null;
	created_by_user_id?: number | null;
	updated_by_user_id?: number | null;
	created_at?: Date | string;
	updated_at?: Date | string;
};
