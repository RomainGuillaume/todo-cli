import type { Knex as KnexType } from "knex";

export async function up(knex: KnexType): Promise<void> {
	await knex.schema.raw(
		`CREATE TABLE IF NOT EXISTS migrations (
			id SERIAL PRIMARY KEY,
			name TEXT UNIQUE,
			run_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
		)`,
	);
}

export async function down(knex: KnexType): Promise<void> {
	await knex.schema.dropTable("migrations");
}
