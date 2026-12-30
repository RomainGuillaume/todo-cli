import { execSync } from "node:child_process";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { DbPostgresClient } from "./db-postgres-client.js";
import { DbClientType } from "../../../core/ports/database/db-client-type.enum.js";
import type { ILoggerPort } from "../../../core/ports/logger/logger-port.interface.js";

/**
 * Integration tests against a real PostgreSQL instance, started as a
 * throwaway Docker container. If Docker is unavailable, or the container
 * never becomes reachable (no network to pull the image, no daemon, ...),
 * the whole suite is skipped rather than failed: see docs/planning/reports/phase-20.md.
 */
const CONTAINER_NAME = "teapot-test-postgres";
const HOST_PORT = 55432;
const CONNECTION = {
	host: "127.0.0.1",
	port: HOST_PORT,
	user: "postgres",
	password: "postgres",
	database: "teapot_test",
};

function dockerAvailable(): boolean {
	try {
		execSync("docker info", { stdio: "ignore" });
		return true;
	} catch {
		return false;
	}
}

async function waitForPostgres(timeoutMs: number): Promise<boolean> {
	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
		const client = new Client(CONNECTION);
		try {
			await client.connect();
			await client.query("SELECT 1");
			await client.end();
			return true;
		} catch {
			await client.end().catch(() => undefined);
			await new Promise((resolve) => setTimeout(resolve, 500));
		}
	}
	return false;
}

const mockLogger: ILoggerPort = {
	debug: vi.fn(),
	info: vi.fn(),
	warn: vi.fn(),
	error: vi.fn(),
	critical: vi.fn(),
	withContext: vi.fn().mockReturnThis(),
};

let containerReady = false;

describe("DbPostgresClient (integration, requires Docker)", () => {
	beforeAll(async () => {
		if (!dockerAvailable()) {
			return;
		}

		try {
			execSync(`docker rm -f ${CONTAINER_NAME}`, { stdio: "ignore" });
		} catch {
			// no previous container, ignore
		}

		try {
			execSync(
				`docker run -d --name ${CONTAINER_NAME} ` +
					`-e POSTGRES_USER=${CONNECTION.user} -e POSTGRES_PASSWORD=${CONNECTION.password} ` +
					`-e POSTGRES_DB=${CONNECTION.database} -p ${HOST_PORT}:5432 postgres:16-alpine`,
				{ stdio: "ignore" },
			);
			containerReady = await waitForPostgres(30_000);
		} catch {
			containerReady = false;
		}
	}, 60_000);

	afterAll(() => {
		try {
			execSync(`docker rm -f ${CONTAINER_NAME}`, { stdio: "ignore" });
		} catch {
			// nothing to clean up
		}
	});

	it("applies all migrations on an empty database and allows CRUD through the raw Knex client", async () => {
		if (!containerReady) {
			console.warn("Skipping: no reachable PostgreSQL container (Docker unavailable or offline).");
			return;
		}

		const db = new DbPostgresClient(mockLogger, {
			connection: CONNECTION,
			migrations: { directory: "unused" },
		});

		try {
			expect(db.clientType).toBe(DbClientType.Postgres);
			expect(db.isReady).toBe(false);

			await db.ensureReady();
			expect(db.isReady).toBe(true);

			const knex = db.getClient();

			const [organization] = await knex("organization")
				.insert({ name: "Acme", slug: "acme" })
				.returning("*");
			expect(organization.id).toBeDefined();
			expect(organization.name).toBe("Acme");

			const [ticketType] = await knex("ticket_type")
				.insert({ name: "Bug", color: "red", organization_id: organization.id, slug: "bug" })
				.returning("*");
			expect(ticketType.id).toBeDefined();

			const [ticketField] = await knex("ticket_field")
				.insert({
					type: 1,
					name: "severity",
					label: "Severity",
					required: true,
					ticket_type_id: ticketType.id,
				})
				.returning("*");
			expect(ticketField.required).toBe(true);

			// Re-running ensureReady() must be a cheap, idempotent no-op.
			await db.ensureReady();
			expect(db.isReady).toBe(true);
		} finally {
			await db.destroy();
		}
	}, 30_000);
});
