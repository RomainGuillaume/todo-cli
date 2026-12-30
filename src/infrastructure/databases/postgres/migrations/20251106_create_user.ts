import type { Knex as KnexType } from "knex";
import { userTableName } from "../../sqlite/models/user/user.model.js";
import { organizationTableName } from "../../sqlite/models/organization/organization.model.js";

// "user" is a reserved word in PostgreSQL, so raw SQL must quote the identifier.
export async function up(knex: KnexType): Promise<void> {
	await knex.schema.raw(
		`CREATE TABLE IF NOT EXISTS "${userTableName}" (
			id SERIAL PRIMARY KEY,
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
