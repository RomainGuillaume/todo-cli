export const organizationTableName: string = "organization";

export type OrganizationModel = {
	id?: number;
	name: string | null;
	slug: string | null;
	created_at?: Date | string;
	updated_at?: Date | string;
};
