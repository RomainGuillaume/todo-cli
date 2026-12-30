import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Knex, { type Knex as KnexType } from "knex";
import type { ILoggerPort } from "../../../core/ports/logger/logger-port.interface.js";
import type { IDbPort } from "../../../core/ports/database/db-port.interface.js";
import { DbClientType } from "../../../core/ports/database/db-client-type.enum.js";
import {
	DbInitFailureException,
} from "../../../core/errors/system/database/db-init-failure.exception.js";
import {
	DbInitMigrationException,
} from "../../../core/errors/system/database/db-init-migration.exception.js";
import * as migrationsTable from "./migrations/migrations-table";
import * as createTicketType from "./migrations/20251103_create_ticket_type";
import * as createTicketField from "./migrations/20251104_create_ticket_field";
import * as createOrganization from "./migrations/20251105_create_organization";
import * as createUser from "./migrations/20251106_create_user";
import * as createProject from "./migrations/20251107_create_project";
import * as createProjectUser from "./migrations/20251108_create_project_user";
import * as addOrgProjectToTicketType from "./migrations/20261230_add_org_project_to_ticket_type";
import * as addSlugToTicketType from "./migrations/20261231_add_slug_to_ticket_type";
import * as createStatus from "./migrations/20270101_create_status";
import * as createTicket from "./migrations/20270104_create_ticket";
import * as createTicketRelation from "./migrations/20270105_create_ticket_relation";
import * as addAuditToTicketAndTicketType from "./migrations/20270106_add_audit_to_ticket_and_ticket_type";
import * as addAuditToStatusOrganizationProjectUser from "./migrations/20270107_add_audit_to_status_organization_project_user";
import * as addBrokenToTicket from "./migrations/20270108_add_broken_to_ticket";

export interface DbSqliteClientOptions {
	connection: {
		filename: string;
	};
	migrations: {
		directory: string;
	};
}

type MigrationFn = (knex: KnexType) => Promise<void>;

interface MigrationEntry {
	name: string;
	up: MigrationFn;
	down: MigrationFn;
}

const MIGRATIONS: MigrationEntry[] = [
	{
		name: "20251103_create_ticket_type",
		up: createTicketType.up,
		down: createTicketType.down,
	},
	{
		name: "20251104_create_ticket_field",
		up: createTicketField.up,
		down: createTicketField.down,
	},
	{
		name: "20251105_create_organization",
		up: createOrganization.up,
		down: createOrganization.down,
	},
	{
		name: "20251106_create_user",
		up: createUser.up,
		down: createUser.down,
	},
	{
		name: "20251107_create_project",
		up: createProject.up,
		down: createProject.down,
	},
	{
		name: "20251108_create_project_user",
		up: createProjectUser.up,
		down: createProjectUser.down,
	},
	{
		name: "20261230_add_org_project_to_ticket_type",
		up: addOrgProjectToTicketType.up,
		down: addOrgProjectToTicketType.down,
	},
	{
		name: "20261231_add_slug_to_ticket_type",
		up: addSlugToTicketType.up,
		down: addSlugToTicketType.down,
	},
	{
		name: "20270101_create_status",
		up: createStatus.up,
		down: createStatus.down,
	},
	{
		name: "20270104_create_ticket",
		up: createTicket.up,
		down: createTicket.down,
	},
	{
		name: "20270105_create_ticket_relation",
		up: createTicketRelation.up,
		down: createTicketRelation.down,
	},
	{
		name: "20270106_add_audit_to_ticket_and_ticket_type",
		up: addAuditToTicketAndTicketType.up,
		down: addAuditToTicketAndTicketType.down,
	},
	{
		name: "20270107_add_audit_to_status_organization_project_user",
		up: addAuditToStatusOrganizationProjectUser.up,
		down: addAuditToStatusOrganizationProjectUser.down,
	},
	{
		name: "20270108_add_broken_to_ticket",
		up: addBrokenToTicket.up,
		down: addBrokenToTicket.down,
	},
];

/**
 * SQLite client (better-sqlite3 via Knex) implementing the IDbPort interface.
 *
 * Connection is near-instant (file-based). ensureReady() only checks that the
 * migrations table exists and applies missing migrations: if the database is
 * already up to date, the step is limited to two lightweight queries.
 */
export class DbSqliteClient implements IDbPort {
	public readonly clientType = DbClientType.Sqlite;
	public readonly options: DbSqliteClientOptions;

	private _knex?: KnexType;
	private _isReady = false;

	/**
	 * @param logger - Logger port instance.
	 * @param options - SQLite client options (partial, defaults applied).
	 */
	public constructor(
		private readonly logger: ILoggerPort,
		options: Partial<DbSqliteClientOptions>,
	) {
		this.options = {
			connection: { filename: "" },
			migrations: { directory: "./db/migrations" },
			...options,
		};

		if (this.options.connection.filename) {
			mkdirSync(dirname(this.options.connection.filename), { recursive: true });
		}

		try {
			this._knex = this._buildKnex(this.options);
		} catch (e: unknown) {
			throw new DbInitFailureException(
				e && typeof e.toString === "function" ? e.toString() : String(e),
			);
		}
	}

	/**
	 * Indicates whether the database is ready.
	 */
	public get isReady(): boolean {
		return this._isReady;
	}

	/**
	 * Returns the raw Knex client for repositories.
	 * @throws {DbInitFailureException} If the Knex client is not initialized.
	 */
	public getClient(): KnexType {
		if (!this._knex) {
			throw new DbInitFailureException("Knex client not initialized");
		}
		return this._knex;
	}

	/**
	 * Connects to the database and ensures it is up to date (migrations).
	 * Blocks until the database is operational.
	 *
	 * Fast path (database already up to date):
	 *   1. PRAGMA busy_timeout (waits if the database is locked)
	 *   2. CREATE TABLE IF NOT EXISTS migrations
	 *   3. SELECT name FROM migrations (comparison with known list)
	 * If no pending migration, nothing else is executed.
	 */
	public async ensureReady(): Promise<void> {
		const knex = this.getClient();

		try {
			await knex.raw("PRAGMA busy_timeout = 5000");

			await migrationsTable.up(knex);

			const applied = await this._getAppliedMigrations(knex);

			let pending = 0;
			for (const migration of MIGRATIONS) {
				if (applied.has(migration.name)) {
					continue;
				}

				pending += 1;
				this.logger.info(`Running migration: ${migration.name}`);

				await migration.up(knex);
				await this._recordMigration(knex, migration.name);
				this.logger.info(`Migration ${migration.name} recorded`);
			}

			if (pending === 0) {
				this.logger.debug("Database already up to date (no pending migration)");
			}

			this._isReady = true;
		} catch (e: unknown) {
			this._isReady = false;
			throw new DbInitMigrationException(e);
		}
	}

	/**
	 * Closes the database connection.
	 */
	public async destroy(): Promise<void> {
		if (this._knex) {
			await this._knex.destroy();
			this._knex = undefined;
		}
		this._isReady = false;
	}

	private async _getAppliedMigrations(knex: KnexType): Promise<Set<string>> {
		try {
			const rows = await knex("migrations").select("name");
			return new Set(rows.map((r) => r.name as string));
		} catch {
			return new Set();
		}
	}

	private async _recordMigration(knex: KnexType, name: string): Promise<void> {
		await knex("migrations").insert({ name });
	}

	private _buildKnex(options: DbSqliteClientOptions): KnexType {
		const knex = Knex({
			client: "better-sqlite3",
			connection: {
				filename: options.connection.filename,
			},
			useNullAsDefault: true,
			pool: {
				min: 1,
				max: 5,
				// Defensive: better-sqlite3 already enforces FOREIGN KEY constraints by default
				// (compiled with SQLITE_DEFAULT_FOREIGN_KEYS=1), this guards against that changing.
				afterCreate: (connection: { pragma: (value: string) => void }, done: (err: Error | null, connection: unknown) => void) => {
					connection.pragma("foreign_keys = ON");
					done(null, connection);
				},
			},
		} as KnexType.Config);

		return knex;
	}
}
