import type { Knex as KnexType } from "knex";
import { organizationTableName } from "../models/organization/organization.model";

export async function up(knex: KnexType): Promise<void> {
	await knex.schema.raw(
		`CREATE TABLE IF NOT EXISTS ${organizationTableName} (
			id INTEGER PRIMARY KEY AUTOINCREMENT UNIQUE,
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
