import type { Knex as KnexType } from "knex";
import { ticketTypeTableName } from "../models/ticket-type/ticket-type.model";
import { organizationTableName } from "../models/organization/organization.model";
import { projectTableName } from "../models/project/project.model";

async function columnExists(knex: KnexType, table: string, column: string): Promise<boolean> {
	const columns = await knex.raw(`PRAGMA table_info(${table})`);
	return (columns as Array<{ name: string }>).some((candidate) => candidate.name === column);
}

export async function up(knex: KnexType): Promise<void> {
	if (!(await columnExists(knex, ticketTypeTableName, "organization_id"))) {
		await knex.schema.raw(
			`ALTER TABLE ${ticketTypeTableName} ADD COLUMN organization_id INTEGER REFERENCES ${organizationTableName}(id) ON DELETE CASCADE ON UPDATE CASCADE`,
		);
	}

	if (!(await columnExists(knex, ticketTypeTableName, "project_id"))) {
		await knex.schema.raw(
			`ALTER TABLE ${ticketTypeTableName} ADD COLUMN project_id INTEGER REFERENCES ${projectTableName}(id) ON DELETE CASCADE ON UPDATE CASCADE`,
		);
	}
}

export async function down(knex: KnexType): Promise<void> {
	if (await columnExists(knex, ticketTypeTableName, "organization_id")) {
		await knex.schema.raw(`ALTER TABLE ${ticketTypeTableName} DROP COLUMN organization_id`);
	}

	if (await columnExists(knex, ticketTypeTableName, "project_id")) {
		await knex.schema.raw(`ALTER TABLE ${ticketTypeTableName} DROP COLUMN project_id`);
	}
}
