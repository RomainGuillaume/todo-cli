import type { Knex as KnexType } from "knex";
import { ticketTypeTableName } from "../models/ticket-type/ticket-type.model";

async function columnExists(knex: KnexType, table: string, column: string): Promise<boolean> {
	const columns = await knex.raw(`PRAGMA table_info(${table})`);
	return (columns as Array<{ name: string }>).some((candidate) => candidate.name === column);
}

export async function up(knex: KnexType): Promise<void> {
	if (!(await columnExists(knex, ticketTypeTableName, "slug"))) {
		await knex.schema.raw(`ALTER TABLE ${ticketTypeTableName} ADD COLUMN slug TEXT`);
	}

	await knex.schema.raw(
		`UPDATE ${ticketTypeTableName} SET slug = lower(name) WHERE slug IS NULL AND name IS NOT NULL`,
	);

	await knex.schema.raw(
		`CREATE UNIQUE INDEX IF NOT EXISTS idx_ticket_type_organization_slug ON ${ticketTypeTableName}(organization_id, slug) WHERE organization_id IS NOT NULL`,
	);
	await knex.schema.raw(
		`CREATE UNIQUE INDEX IF NOT EXISTS idx_ticket_type_project_slug ON ${ticketTypeTableName}(project_id, slug) WHERE project_id IS NOT NULL`,
	);
}

export async function down(knex: KnexType): Promise<void> {
	await knex.schema.raw("DROP INDEX IF EXISTS idx_ticket_type_organization_slug");
	await knex.schema.raw("DROP INDEX IF EXISTS idx_ticket_type_project_slug");

	if (await columnExists(knex, ticketTypeTableName, "slug")) {
		await knex.schema.raw(`ALTER TABLE ${ticketTypeTableName} DROP COLUMN slug`);
	}
}
