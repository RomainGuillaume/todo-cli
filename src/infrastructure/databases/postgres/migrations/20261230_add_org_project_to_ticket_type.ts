import type { Knex as KnexType } from "knex";
import { ticketTypeTableName } from "../../sqlite/models/ticket-type/ticket-type.model.js";
import { organizationTableName } from "../../sqlite/models/organization/organization.model.js";
import { projectTableName } from "../../sqlite/models/project/project.model.js";
import { columnExists } from "../column-exists.js";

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
