import type { Knex as KnexType } from "knex";
import { userTableName } from "../models/user/user.model";
import { organizationTableName } from "../models/organization/organization.model";

export async function up(knex: KnexType): Promise<void> {
	await knex.schema.raw(
		`CREATE TABLE IF NOT EXISTS ${userTableName} (
			id INTEGER PRIMARY KEY AUTOINCREMENT UNIQUE,
			organization_id INTEGER NOT NULL,
			name TEXT,
			created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
			updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
			FOREIGN KEY (organization_id) REFERENCES ${organizationTableName}(id) ON DELETE CASCADE ON UPDATE CASCADE
		)`,
	);
}

export async function down(knex: KnexType): Promise<void> {
	await knex.schema.dropTable(userTableName);
}
