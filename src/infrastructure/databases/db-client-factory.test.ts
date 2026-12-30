import { describe, it, expect, vi, beforeEach } from "vitest";
import { buildDbClient } from "./db-client-factory.js";
import { DbClientType } from "../../core/ports/database/db-client-type.enum.js";
import { ConfigurationFailureException } from "../../core/errors/system/configuration/configuration-failure.exception.js";
import { UnknownException } from "../../core/errors/system/unknown.exception.js";
import type { ILoggerPort } from "../../core/ports/logger/logger-port.interface.js";
import type { IDbPort } from "../../core/ports/database/db-port.interface.js";

const mockLogger: ILoggerPort = {
	debug: vi.fn(),
	info: vi.fn(),
	warn: vi.fn(),
	error: vi.fn(),
	critical: vi.fn(),
	withContext: vi.fn().mockReturnThis(),
};

describe("buildDbClient", () => {
	beforeEach(() => {
		vi.restoreAllMocks();
	});

	it("builds a SQLite client with a configured file", () => {
		const db = buildDbClient(mockLogger, {
			client: DbClientType.Sqlite,
			connection: { filename: "/tmp/test.db" },
			migrations: { directory: "/tmp/migrations" },
		});

		expect(db.clientType).toBe(DbClientType.Sqlite);
		expect(db.isReady).toBe(false);
	});

	it("throws ConfigurationFailureException if filename is missing for SQLite", () => {
		expect(() =>
			buildDbClient(mockLogger, {
				client: DbClientType.Sqlite,
				connection: {},
				migrations: { directory: "/tmp/migrations" },
			}),
		).toThrow(ConfigurationFailureException);
	});

	it("builds a Postgres client with a valid connection", () => {
		const db = buildDbClient(mockLogger, {
			client: DbClientType.Postgres,
			connection: {
				host: "localhost",
				port: 5432,
				user: "user",
				password: "pass",
				database: "db",
			},
			migrations: { directory: "/tmp/migrations" },
		});

		expect(db.clientType).toBe(DbClientType.Postgres);
		expect(db.isReady).toBe(false);
	});

	it("throws ConfigurationFailureException if connection fields are missing for Postgres", () => {
		expect(() =>
			buildDbClient(mockLogger, {
				client: DbClientType.Postgres,
				connection: { host: "localhost" },
				migrations: { directory: "/tmp/migrations" },
			}),
		).toThrow(ConfigurationFailureException);
	});

	it("throws UnknownException for an unknown client", () => {
		expect(() =>
			buildDbClient(mockLogger, {
				client: "unknown" as DbClientType,
				connection: {},
				migrations: { directory: "/tmp/migrations" },
			}),
		).toThrow(UnknownException);
	});

	it("returns an object implementing IDbPort (getClient, destroy, ensureReady)", async () => {
		const db = buildDbClient(mockLogger, {
			client: DbClientType.Sqlite,
			connection: { filename: "/tmp/test.db" },
			migrations: { directory: "/tmp/migrations" },
		}) as IDbPort;

		expect(typeof db.ensureReady).toBe("function");
		expect(typeof db.getClient).toBe("function");
		expect(typeof db.destroy).toBe("function");
	});
});
