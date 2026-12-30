import type { Knex as KnexType } from "knex";
import { ticketTableName } from "../../sqlite/models/ticket/ticket.model.js";
import { ticketTypeTableName } from "../../sqlite/models/ticket-type/ticket-type.model.js";
import { userTableName } from "../../sqlite/models/user/user.model.js";
import { columnExists } from "../column-exists.js";

const AUDIT_COLUMNS = ["created_by_user_id", "updated_by_user_id"];

export async function up(knex: KnexType): Promise<void> {
	for (const table of [ticketTableName, ticketTypeTableName]) {
		for (const column of AUDIT_COLUMNS) {
			if (!(await columnExists(knex, table, column))) {
				await knex.schema.raw(
					`ALTER TABLE ${table} ADD COLUMN ${column} INTEGER DEFAULT NULL REFERENCES "${userTableName}"(id) ON DELETE SET NULL ON UPDATE CASCADE`,
				);
			}
		}
	}
}

export async function down(knex: KnexType): Promise<void> {
	for (const table of [ticketTableName, ticketTypeTableName]) {
		for (const column of AUDIT_COLUMNS) {
			if (await columnExists(knex, table, column)) {
				await knex.schema.raw(`ALTER TABLE ${table} DROP COLUMN ${column}`);
			}
		}
	}
}
