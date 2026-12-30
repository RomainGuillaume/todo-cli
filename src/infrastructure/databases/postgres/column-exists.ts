import type { Knex as KnexType } from "knex";

/**
 * Checks whether a column exists on a table, used by migrations that alter
 * an existing table (PRAGMA table_info has no Postgres equivalent, hence
 * information_schema).
 */
export async function columnExists(knex: KnexType, table: string, column: string): Promise<boolean> {
	const result = await knex("information_schema.columns")
		.where({ table_name: table, column_name: column })
		.first();
	return !!result;
}
