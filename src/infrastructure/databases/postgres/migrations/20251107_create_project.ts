import type { Knex as KnexType } from "knex";
import { projectTableName } from "../../sqlite/models/project/project.model.js";
import { organizationTableName } from "../../sqlite/models/organization/organization.model.js";

export async function up(knex: KnexType): Promise<void> {
	await knex.schema.raw(
		`CREATE TABLE IF NOT EXISTS ${projectTableName} (
			id SERIAL PRIMARY KEY,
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
