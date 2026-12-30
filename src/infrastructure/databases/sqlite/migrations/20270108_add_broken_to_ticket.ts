import type { Knex as KnexType } from "knex";
import { ticketTableName } from "../models/ticket/ticket.model";

async function columnExists(knex: KnexType, table: string, column: string): Promise<boolean> {
	const columns = await knex.raw(`PRAGMA table_info(${table})`);
	return (columns as Array<{ name: string }>).some((candidate) => candidate.name === column);
}

/**
 * Adds the persisted `broken` indicator to tickets (ADR-0008, Phase 47):
 * never null, `0` (false) by default.
 */
export async function up(knex: KnexType): Promise<void> {
	if (!(await columnExists(knex, ticketTableName, "broken"))) {
		await knex.schema.raw(`ALTER TABLE ${ticketTableName} ADD COLUMN broken INTEGER NOT NULL DEFAULT 0`);
	}
}

export async function down(knex: KnexType): Promise<void> {
	if (await columnExists(knex, ticketTableName, "broken")) {
		await knex.schema.raw(`ALTER TABLE ${ticketTableName} DROP COLUMN broken`);
	}
}
