import type { Knex as KnexType } from "knex";
import { ticketTypeTableName } from "../../sqlite/models/ticket-type/ticket-type.model.js";

export async function up(knex: KnexType): Promise<void> {
	await knex.schema.raw(
		`CREATE TABLE IF NOT EXISTS ${ticketTypeTableName} (
			id SERIAL PRIMARY KEY,
			name TEXT,
			color TEXT,
			created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
			updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
		)`,
	);
}

export async function down(knex: KnexType): Promise<void> {
	await knex.schema.dropTable(ticketTypeTableName);
}
