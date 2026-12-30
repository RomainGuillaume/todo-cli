import type { Knex as KnexType } from "knex";
import { ticketTableName } from "../../sqlite/models/ticket/ticket.model.js";
import { projectTableName } from "../../sqlite/models/project/project.model.js";
import { ticketTypeTableName } from "../../sqlite/models/ticket-type/ticket-type.model.js";
import { statusTableName } from "../../sqlite/models/status/status.model.js";

export async function up(knex: KnexType): Promise<void> {
	await knex.schema.raw(
		`CREATE TABLE IF NOT EXISTS ${ticketTableName} (
			id SERIAL PRIMARY KEY,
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
