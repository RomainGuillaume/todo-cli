import type { Knex as KnexType } from "knex";
import { ticketTableName } from "../../sqlite/models/ticket/ticket.model.js";
import { columnExists } from "../column-exists.js";

/**
 * Adds the persisted `broken` indicator to tickets (ADR-0008, Phase 47):
 * never null, `false` by default.
 */
export async function up(knex: KnexType): Promise<void> {
	if (!(await columnExists(knex, ticketTableName, "broken"))) {
		await knex.schema.raw(`ALTER TABLE ${ticketTableName} ADD COLUMN broken BOOLEAN NOT NULL DEFAULT FALSE`);
	}
}

export async function down(knex: KnexType): Promise<void> {
	if (await columnExists(knex, ticketTableName, "broken")) {
		await knex.schema.raw(`ALTER TABLE ${ticketTableName} DROP COLUMN broken`);
	}
}
