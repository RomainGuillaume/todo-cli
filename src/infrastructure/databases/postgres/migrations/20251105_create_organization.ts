import type { Knex as KnexType } from "knex";
import { organizationTableName } from "../../sqlite/models/organization/organization.model.js";

export async function up(knex: KnexType): Promise<void> {
	await knex.schema.raw(
		`CREATE TABLE IF NOT EXISTS ${organizationTableName} (
			id SERIAL PRIMARY KEY,
			name TEXT,
			slug TEXT UNIQUE,
			created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
			updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
		)`,
	);
}

export async function down(knex: KnexType): Promise<void> {
	await knex.schema.dropTable(organizationTableName);
}
