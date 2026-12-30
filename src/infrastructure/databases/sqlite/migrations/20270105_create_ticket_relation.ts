import type { Knex as KnexType } from "knex";
import { ticketRelationTableName } from "../models/ticket/ticket-relation.model";
import { ticketTableName } from "../models/ticket/ticket.model";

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
