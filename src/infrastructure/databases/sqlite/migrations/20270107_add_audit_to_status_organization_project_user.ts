import type { Knex as KnexType } from "knex";
import { statusTableName } from "../models/status/status.model";
import { organizationTableName } from "../models/organization/organization.model";
import { projectTableName } from "../models/project/project.model";
import { userTableName } from "../models/user/user.model";

const AUDIT_COLUMNS = ["created_by_user_id", "updated_by_user_id"];
const TABLES = [statusTableName, organizationTableName, projectTableName, userTableName];

async function columnExists(knex: KnexType, table: string, column: string): Promise<boolean> {
	const columns = await knex.raw(`PRAGMA table_info(${table})`);
	return (columns as Array<{ name: string }>).some((candidate) => candidate.name === column);
}

export async function up(knex: KnexType): Promise<void> {
	for (const table of TABLES) {
		for (const column of AUDIT_COLUMNS) {
			if (!(await columnExists(knex, table, column))) {
				await knex.schema.raw(
					`ALTER TABLE ${table} ADD COLUMN ${column} INTEGER DEFAULT NULL REFERENCES ${userTableName}(id) ON DELETE SET NULL ON UPDATE CASCADE`,
				);
			}
		}
	}
}

export async function down(knex: KnexType): Promise<void> {
	for (const table of TABLES) {
		for (const column of AUDIT_COLUMNS) {
			if (await columnExists(knex, table, column)) {
				await knex.schema.raw(`ALTER TABLE ${table} DROP COLUMN ${column}`);
			}
		}
	}
}
