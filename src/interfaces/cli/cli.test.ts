import {execFileSync} from "node:child_process";
import {existsSync, mkdtempSync, readFileSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {afterEach, beforeEach, expect, it} from "vitest";
import {DbSqliteClient} from "../../infrastructure/databases/sqlite/db-sqlite-client";
import {Logger} from "../../infrastructure/adapters/logger/logger";
import {TicketFieldRepository} from "../../infrastructure/databases/sqlite/repositories/ticket-field.repository";
import {TicketTypeRepository} from "../../infrastructure/databases/sqlite/repositories/ticket-type.repository";
import {OrganizationRepository} from "../../infrastructure/databases/sqlite/repositories/organization.repository";
import {TicketTypeColorEnum} from "../../core/entities/ticket-type/ticket-type-color.enum";
import {TicketFieldTypeEnum} from "../../core/entities/ticket-field/ticket-field-type.enum";
import type {ActingUserPort} from "../../core/ports/acting-user/acting-user.port.js";

const actingUser: ActingUserPort = {getCurrentUserId: () => null};

let home: string;
beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), "tea-"));
});
afterEach(() => rmSync(home, {recursive: true, force: true}));

function run(...args: string[]) {
    return execFileSync(process.execPath, ["--import", "tsx", "src/index.ts", ...args], {
        encoding: "utf8",
        timeout: 5000,
        env: {
            PATH: process.env.PATH,
            XDG_CONFIG_HOME: home,
            XDG_DATA_HOME: home,
            // Isolates the test from this repo's own project-level teapot.json
            // (cf. getProjectConfigPath(), which otherwise defaults to ./teapot.json
            // relative to the CLI's cwd, i.e. this repository).
            TEA_FILE: join(home, "teapot.json"),
            TEA_DATABASE_CONNECTION_PASSWORD: "test-secret",
        },
    }).trim();
}

it("runs version and config without opening SQLite or exposing credentials", () => {
    expect(run("version")).toMatch(/^teapot \d/);
    run("config", "init");
    const file = readFileSync(join(home, "tea/config.json"), "utf8");
    expect(file).not.toContain("test-secret");
    expect(JSON.parse(run("config", "show")).database.connection.password).toBe("********");
    expect(existsSync(join(home, "tea/tea.db"))).toBe(false);
});

it("initializes and reopens SQLite for type", () => {
    run("config", "init");
    // `tea type` alone now prints the help (Phase 36) and no longer opens the database,
    // so the SQLite open/reopen is exercised through `type ls`.
    expect(run("type", "ls")).toContain("slug");
    expect(existsSync(join(home, "tea/tea.db"))).toBe(true);
    expect(run("type", "ls")).toContain("slug");
});

it("registers the init command", () => {
    expect(run("init", "--help")).toContain("init");
});

it("persists fields with their parent type in SQLite", async () => {
    const logger = new Logger("test");
    const db = new DbSqliteClient(logger, {connection: {filename: ":memory:"}});
    try {
        await db.ensureReady();
        const organization = await new OrganizationRepository(logger, db, actingUser).create({name: "Acme"});
        const parent = await new TicketTypeRepository(logger, db, {getCurrentUserId: () => null}).create({
            name: "Bug", color: TicketTypeColorEnum.RED, organizationId: organization.id,
        });
        const field = await new TicketFieldRepository(logger, db).create({
            label: "Title", ticketTypeId: parent.id, required: true,
            type: TicketFieldTypeEnum.STRING,
            content: {_value: null},
        });
        expect(field.ticketTypeId).toBe(parent.id);
        expect(field.required).toBe(true);
    } finally {
        await db.destroy();
    }
});

function runFailing(...args: string[]): {status: number | null; stderr: string} {
    try {
        run(...args);
    } catch (error) {
        const {status, stderr} = error as {status: number | null; stderr: Buffer | string};
        return {status, stderr: String(stderr)};
    }
    throw new Error(`expected "tea ${args.join(" ")}" to fail`);
}

it("persists CLI preferences with config use and shows them with config show", () => {
    run("config", "init");
    run("org", "add", JSON.stringify({name: "Acme"}));
    run("org", "add", JSON.stringify({name: "Globex"}));
    run("project", "add", JSON.stringify({name: "Core", organizationSlug: "acme"}));
    const prefs = () => JSON.parse(readFileSync(join(home, "tea/config.json"), "utf8"));
    const shown = () => JSON.parse(run("config", "show"));

    run("config", "use", "--project", "core");
    expect(prefs()).toMatchObject({currentProjectSlug: "core", currentOrganizationSlug: "acme"});
    expect(shown()).toMatchObject({currentProjectSlug: "core", currentOrganizationSlug: "acme"});

    run("config", "use", "--format", "json");
    expect(shown().defaultOutputFormat).toBe("json");
    expect(prefs().currentProjectSlug).toBe("core");

    // Selecting an organization that does not contain the current project drops the project.
    run("config", "use", "--organization", "globex");
    expect(prefs().currentOrganizationSlug).toBe("globex");
    expect(prefs()).not.toHaveProperty("currentProjectSlug");

    run("config", "use", "--organization", "none");
    expect(prefs()).not.toHaveProperty("currentOrganizationSlug");
    expect(prefs().defaultOutputFormat).toBe("json");
});

it("config use rejects unknown slugs and missing options without persisting", () => {
    run("config", "init");
    const before = readFileSync(join(home, "tea/config.json"), "utf8");

    const unknown = runFailing("config", "use", "--project", "ghost");
    expect(unknown.status).not.toBe(0);
    expect(unknown.stderr).toContain('no project found with slug "ghost"');
    expect(runFailing("config", "use", "--organization", "ghost").status).not.toBe(0);
    expect(runFailing("config", "use").stderr).toContain("at least one");

    expect(readFileSync(join(home, "tea/config.json"), "utf8")).toBe(before);
});

it("ls no longer fails with several projects and no selection, and reports unknown --project", () => {
    run("config", "init");
    run("org", "add", JSON.stringify({name: "Acme"}));
    run("org", "add", JSON.stringify({name: "Globex"}));
    run("project", "add", JSON.stringify({name: "Core", organizationSlug: "acme"}));
    run("project", "add", JSON.stringify({name: "Other", organizationSlug: "globex"}));

    // Before Phase 39 this failed with "several projects exist".
    expect(() => run("ls")).not.toThrow();
    run("config", "use", "--organization", "acme");
    expect(() => run("ls")).not.toThrow();
    run("config", "use", "--project", "core");
    expect(() => run("ls")).not.toThrow();

    const unknown = runFailing("ls", "--project", "ghost");
    expect(unknown.status).not.toBe(0);
    expect(unknown.stderr).toContain('no project found with slug "ghost"');
    // An explicit --project never rewrites the persisted preference.
    expect(JSON.parse(readFileSync(join(home, "tea/config.json"), "utf8")).currentProjectSlug).toBe("core");
});

it("applies the default output format to every ls command, but not to explicit formats nor cat", () => {
    run("config", "init");
    run("org", "add", JSON.stringify({name: "Acme"}));
    run("project", "add", JSON.stringify({name: "Core", organizationSlug: "acme"}));
    const isJson = (output: string) => Array.isArray(JSON.parse(output));
    const lists = [["ls"], ["type", "ls"], ["status", "ls"], ["org", "ls"], ["project", "ls"], ["user", "ls"]];

    for (const command of lists) {
        expect(() => JSON.parse(run(...command)), `${command.join(" ")} defaults to table`).toThrow();
    }

    run("config", "use", "--format", "json");

    for (const command of lists) {
        expect(isJson(run(...command)), `${command.join(" ")} follows the preference`).toBe(true);
    }

    // An explicit format wins over the preference.
    expect(() => JSON.parse(run("org", "ls", "--format", "table"))).toThrow();
    // (--md is rendered as a styled table on the standard output, cf. renderForDisplay.)
    expect(() => JSON.parse(run("org", "ls", "--md"))).toThrow();
    // cat is not a listing: it keeps its own default (table).
    expect(() => JSON.parse(run("org", "cat", "acme"))).toThrow();
    expect(() => JSON.parse(run("project", "cat", "core"))).toThrow();

    run("config", "use", "--format", "none");
    expect(JSON.parse(readFileSync(join(home, "tea/config.json"), "utf8"))).not.toHaveProperty("defaultOutputFormat");
    expect(() => JSON.parse(run("org", "ls"))).toThrow();
});
