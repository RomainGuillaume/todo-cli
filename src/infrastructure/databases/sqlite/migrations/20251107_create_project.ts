import type { Knex as KnexType } from "knex";
import { projectTableName } from "../models/project/project.model";
import { organizationTableName } from "../models/organization/organization.model";

export async function up(knex: KnexType): Promise<void> {
	await knex.schema.raw(
		`CREATE TABLE IF NOT EXISTS ${projectTableName} (
			id INTEGER PRIMARY KEY AUTOINCREMENT UNIQUE,
			organization_id INTEGER NOT NULL,
			name TEXT,
			slug TEXT,
			created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
			updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
			FOREIGN KEY (organization_id) REFERENCES ${organizationTableName}(id) ON DELETE CASCADE ON UPDATE CASCADE,
			UNIQUE(organization_id, slug)
		)`,
	);
}

export async function down(knex: KnexType): Promise<void> {
	await knex.schema.dropTable(projectTableName);
}
