import type { Knex as KnexType } from "knex";
import { projectUserTableName } from "../models/project/project-user.model";
import { projectTableName } from "../models/project/project.model";
import { userTableName } from "../models/user/user.model";

export async function up(knex: KnexType): Promise<void> {
	await knex.schema.raw(
		`CREATE TABLE IF NOT EXISTS ${projectUserTableName} (
			project_id INTEGER NOT NULL,
			user_id INTEGER NOT NULL,
			created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
			PRIMARY KEY (project_id, user_id),
			FOREIGN KEY (project_id) REFERENCES ${projectTableName}(id) ON DELETE CASCADE ON UPDATE CASCADE,
			FOREIGN KEY (user_id) REFERENCES ${userTableName}(id) ON DELETE CASCADE ON UPDATE CASCADE
		)`,
	);
}

export async function down(knex: KnexType): Promise<void> {
	await knex.schema.dropTable(projectUserTableName);
}
