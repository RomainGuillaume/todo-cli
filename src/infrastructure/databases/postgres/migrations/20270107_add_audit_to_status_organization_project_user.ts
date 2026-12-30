import type { Knex as KnexType } from "knex";
import { statusTableName } from "../../sqlite/models/status/status.model.js";
import { organizationTableName } from "../../sqlite/models/organization/organization.model.js";
import { projectTableName } from "../../sqlite/models/project/project.model.js";
import { userTableName } from "../../sqlite/models/user/user.model.js";
import { columnExists } from "../column-exists.js";

const AUDIT_COLUMNS = ["created_by_user_id", "updated_by_user_id"];
const TABLES = [statusTableName, organizationTableName, projectTableName, userTableName];

export async function up(knex: KnexType): Promise<void> {
	for (const table of TABLES) {
		for (const column of AUDIT_COLUMNS) {
			if (!(await columnExists(knex, table, column))) {
				await knex.schema.raw(
					`ALTER TABLE "${table}" ADD COLUMN ${column} INTEGER DEFAULT NULL REFERENCES "${userTableName}"(id) ON DELETE SET NULL ON UPDATE CASCADE`,
				);
			}
		}
	}
}

export async function down(knex: KnexType): Promise<void> {
	for (const table of TABLES) {
		for (const column of AUDIT_COLUMNS) {
			if (await columnExists(knex, table, column)) {
				await knex.schema.raw(`ALTER TABLE "${table}" DROP COLUMN ${column}`);
			}
		}
	}
}
