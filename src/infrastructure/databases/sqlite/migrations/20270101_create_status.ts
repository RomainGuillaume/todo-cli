import type { Knex as KnexType } from "knex";
import { statusTableName } from "../models/status/status.model";
import { organizationTableName } from "../models/organization/organization.model";
import { projectTableName } from "../models/project/project.model";

export async function up(knex: KnexType): Promise<void> {
	await knex.schema.raw(
		`CREATE TABLE IF NOT EXISTS ${statusTableName} (
			id INTEGER PRIMARY KEY AUTOINCREMENT UNIQUE,
			icon TEXT,
			slug TEXT,
			name TEXT,
			organization_id INTEGER REFERENCES ${organizationTableName}(id) ON DELETE CASCADE ON UPDATE CASCADE,
			project_id INTEGER REFERENCES ${projectTableName}(id) ON DELETE CASCADE ON UPDATE CASCADE,
			created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
			updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
		)`,
	);

	await knex.schema.raw(
		`CREATE UNIQUE INDEX IF NOT EXISTS idx_status_organization_slug ON ${statusTableName}(organization_id, slug) WHERE organization_id IS NOT NULL`,
	);
	await knex.schema.raw(
		`CREATE UNIQUE INDEX IF NOT EXISTS idx_status_project_slug ON ${statusTableName}(project_id, slug) WHERE project_id IS NOT NULL`,
	);
}

export async function down(knex: KnexType): Promise<void> {
	await knex.schema.dropTable(statusTableName);
}
