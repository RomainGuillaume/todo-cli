import type { Knex as KnexType } from "knex";
import { ticketTableName } from "../models/ticket/ticket.model";
import { projectTableName } from "../models/project/project.model";
import { ticketTypeTableName } from "../models/ticket-type/ticket-type.model";
import { statusTableName } from "../models/status/status.model";

export async function up(knex: KnexType): Promise<void> {
	await knex.schema.raw(
		`CREATE TABLE IF NOT EXISTS ${ticketTableName} (
			id INTEGER PRIMARY KEY AUTOINCREMENT UNIQUE,
			project_id INTEGER NOT NULL,
			ticket_type_id INTEGER NOT NULL,
			status_id INTEGER NOT NULL,
			title TEXT,
			content TEXT DEFAULT '',
			fields TEXT DEFAULT '{}',
			created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
			updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
			FOREIGN KEY (project_id) REFERENCES ${projectTableName}(id) ON DELETE CASCADE ON UPDATE CASCADE,
			FOREIGN KEY (ticket_type_id) REFERENCES ${ticketTypeTableName}(id) ON DELETE CASCADE ON UPDATE CASCADE,
			FOREIGN KEY (status_id) REFERENCES ${statusTableName}(id) ON DELETE CASCADE ON UPDATE CASCADE
		)`,
	);
}

export async function down(knex: KnexType): Promise<void> {
	await knex.schema.dropTable(ticketTableName);
}
