import type { Knex as KnexType } from "knex";
import { ticketFieldTableName } from "../../sqlite/models/ticket-field/ticket-field.model.js";
import { ticketTypeTableName } from "../../sqlite/models/ticket-type/ticket-type.model.js";

export async function up(knex: KnexType): Promise<void> {
	await knex.schema.raw(
		`CREATE TABLE IF NOT EXISTS ${ticketFieldTableName} (
			id SERIAL PRIMARY KEY,
			type INTEGER,
			name TEXT UNIQUE,
			label TEXT DEFAULT '',
			content TEXT DEFAULT '{}',
			required BOOLEAN DEFAULT false,
			ticket_type_id INTEGER DEFAULT NULL,
			created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
			updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
			FOREIGN KEY (ticket_type_id) REFERENCES ${ticketTypeTableName}(id) ON DELETE CASCADE ON UPDATE CASCADE
		)`,
	);
}

export async function down(knex: KnexType): Promise<void> {
	await knex.schema.dropTable(ticketFieldTableName);
}
