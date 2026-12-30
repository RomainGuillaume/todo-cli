import type { Knex as KnexType } from "knex";
import { ticketRelationTableName } from "../../sqlite/models/ticket/ticket-relation.model.js";
import { ticketTableName } from "../../sqlite/models/ticket/ticket.model.js";

export async function up(knex: KnexType): Promise<void> {
	await knex.schema.raw(
		`CREATE TABLE IF NOT EXISTS ${ticketRelationTableName} (
			parent_ticket_id INTEGER NOT NULL,
			child_ticket_id INTEGER NOT NULL,
			relation_name TEXT NOT NULL,
			PRIMARY KEY (parent_ticket_id, child_ticket_id, relation_name),
			FOREIGN KEY (parent_ticket_id) REFERENCES ${ticketTableName}(id) ON DELETE CASCADE ON UPDATE CASCADE,
			FOREIGN KEY (child_ticket_id) REFERENCES ${ticketTableName}(id) ON DELETE CASCADE ON UPDATE CASCADE
		)`,
	);
}

export async function down(knex: KnexType): Promise<void> {
	await knex.schema.dropTable(ticketRelationTableName);
}
