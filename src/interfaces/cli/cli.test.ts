import {execFileSync} from "node:child_process";
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {afterEach, beforeEach, describe, expect, it} from "vitest";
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

/**
 * Upper bound for one CLI process. A command boots tsx, opens SQLite and runs the migrations, which takes
 * 0.5 to 2 s here and several times more on a slow CI runner; 15 s keeps a wide margin without letting a
 * hung command block the suite. The synchronous tests of this file chain up to a dozen commands and vitest
 * cannot interrupt them, so only this per-command bound protects them.
 */
const COMMAND_TIMEOUT_MS = 15_000;

function run(...args: string[]) {
    return execFileSync(process.execPath, ["--import", "tsx", "src/index.ts", ...args], {
        encoding: "utf8",
        timeout: COMMAND_TIMEOUT_MS,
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

type SeedField = {label: string; type: TicketFieldTypeEnum; required?: boolean};

/**
 * Creates a ticket type of the organization `organizationId` with its fields, directly in the SQLite
 * file of the isolated CLI home (a type can only be created through an interactive prompt otherwise).
 * The CLI must have opened the database once (e.g. `org add`) so that the schema exists.
 */
async function seedTicketType(name: string, organizationId: number, fields: SeedField[]): Promise<void> {
    const logger = new Logger("test");
    const db = new DbSqliteClient(logger, {connection: {filename: join(home, "tea/tea.db")}});

    try {
        await db.ensureReady();
        const type = await new TicketTypeRepository(logger, db, actingUser).create({name, color: TicketTypeColorEnum.RED, organizationId});

        for (const field of fields) {
            await new TicketFieldRepository(logger, db).create({...field, ticketTypeId: type.id});
        }
    } finally {
        await db.destroy();
    }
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

it("ls filters the tickets by the current organization and project, and reports unknown --project (T3)", async () => {
    run("config", "init");
    run("org", "add", JSON.stringify({name: "Acme"}));
    run("org", "add", JSON.stringify({name: "Globex"}));
    run("project", "add", JSON.stringify({name: "Core", organizationSlug: "acme"}));
    run("project", "add", JSON.stringify({name: "Side", organizationSlug: "acme"}));
    run("project", "add", JSON.stringify({name: "Other", organizationSlug: "globex"}));
    run("status", "add", JSON.stringify({icon: "x", name: "Todo", organizationSlug: "acme"}));
    run("status", "add", JSON.stringify({icon: "o", name: "Open", organizationSlug: "globex"}));
    await seedTicketType("Bug", 1, []);
    await seedTicketType("Task", 2, []);
    run("add", JSON.stringify({project: "core", type: "bug", status: "todo", title: "Alpha"}));
    run("add", JSON.stringify({project: "side", type: "bug", status: "todo", title: "Gamma"}));
    run("add", JSON.stringify({project: "other", type: "task", status: "open", title: "Beta"}));
    const listed = (...args: string[]) =>
        (JSON.parse(run("ls", "--json", ...args)) as {title: string}[]).map(ticket => ticket.title).sort();

    // Before Phase 39 this failed with "several projects exist"; with no selection nothing filters.
    expect(listed()).toEqual(["Alpha", "Beta", "Gamma"]);

    run("config", "use", "--organization", "acme");
    expect(listed()).toEqual(["Alpha", "Gamma"]);
    run("config", "use", "--organization", "globex");
    expect(listed()).toEqual(["Beta"]);

    // A current project narrows the organization's tickets down to that project.
    run("config", "use", "--project", "core");
    expect(listed()).toEqual(["Alpha"]);
    run("config", "use", "--project", "other");
    expect(listed()).toEqual(["Beta"]);

    // An explicit --project wins over the preference, without rewriting it.
    expect(listed("--project", "side")).toEqual(["Gamma"]);
    run("config", "use", "--project", "core");
    expect(listed("--project", "other")).toEqual(["Beta"]);

    const unknown = runFailing("ls", "--project", "ghost");
    expect(unknown.status).not.toBe(0);
    expect(unknown.stderr).toContain('no project found with slug "ghost"');
    // An explicit --project never rewrites the persisted preference.
    expect(JSON.parse(readFileSync(join(home, "tea/config.json"), "utf8")).currentProjectSlug).toBe("core");
}, 60_000);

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

it("user rm refuses the active user, then removes it once another user is active (B1)", () => {
    run("config", "init");
    run("org", "add", JSON.stringify({name: "Acme"}));
    run("user", "add", JSON.stringify({name: "Alice"}));
    run("user", "add", JSON.stringify({name: "Bob"}));
    run("user", "add", JSON.stringify({name: "Carol"}));
    const userNames = () => (JSON.parse(run("user", "ls", "--json")) as {name: string}[]).map(user => user.name).sort();

    run("user", "use", "Alice");
    const refused = runFailing("user", "rm", "Alice");
    expect(refused.status).toBe(1);
    expect(refused.stderr).toContain("active user");
    expect(refused.stderr).toContain("tea user use");
    expect(userNames()).toEqual(["Alice", "Bob", "Carol"]);

    // A non-active user is removed normally, and the refusal left no side effect on later writes.
    expect(run("user", "rm", "Bob")).toContain('User "Bob" removed');
    run("org", "add", JSON.stringify({name: "Globex"}));
    expect(userNames()).toEqual(["Alice", "Carol"]);

    run("user", "use", "Carol");
    expect(run("user", "rm", "Alice")).toContain('User "Alice" removed');
    expect(userNames()).toEqual(["Carol"]);
});

it("type without a subcommand prints the help and does not open the database (B2)", () => {
    const result = runFailing("type");
    expect(result.status).not.toBe(0);
    // Commander writes the help of a command that only groups subcommands to stderr.
    expect(result.stderr).toContain("Usage: tea type");
    for (const subcommand of ["add", "ls", "cat", "rm", "field"]) {
        expect(result.stderr).toMatch(new RegExp(`^\\s+${subcommand}\\b`, "m"));
    }
    expect(existsSync(join(home, "tea/tea.db"))).toBe(false);
});

it("lists the fields of a type in declaration order in ls, cat and type cat (B3)", async () => {
    run("config", "init");
    run("org", "add", JSON.stringify({name: "Acme"}));
    run("project", "add", JSON.stringify({name: "Core", organizationSlug: "acme"}));
    run("status", "add", JSON.stringify({icon: "x", name: "Todo", organizationSlug: "acme"}));
    await seedTicketType("Bug", 1, [
        {label: "Points", type: TicketFieldTypeEnum.NUMBER},
        {label: "Flag", type: TicketFieldTypeEnum.BOOLEAN},
        {label: "Note", type: TicketFieldTypeEnum.STRING},
    ]);
    run("add", JSON.stringify({
        project: "core", type: "bug", status: "todo", title: "T1", fields: {points: 5, flag: true, note: "hi"},
    }));

    const [listed] = JSON.parse(run("ls", "--json")) as {fields: string}[];
    expect(listed.fields).toBe("Points: 5; Flag: true; Note: hi;");

    const [shown] = JSON.parse(run("cat", "1", "--json")) as {fields: string}[];
    expect(shown.fields).toBe("Points: 5; Flag: true; Note: hi;");

    const [type] = JSON.parse(run("type", "cat", "bug", "--json")) as {fields: string}[];
    expect(type.fields.split("\n").map(line => line.split(" ")[1])).toEqual(["points", "flag", "note"]);
}, 30_000);

it("round-trips a name holding a pipe through org export --md and org apply (B4)", () => {
    run("config", "init");
    run("org", "add", JSON.stringify({name: "A | B"}));
    const file = join(home, "org.md");

    run("org", "export", "a-b", "--md", "--output", file);
    expect(readFileSync(file, "utf8")).toContain("A \\| B");

    expect(run("org", "apply", file)).toContain("change=0");
    expect((JSON.parse(run("org", "cat", "a-b", "--json")) as {name: string}[])[0].name).toBe("A | B");

    // The same escaping keeps the columns of a listing aligned.
    const listing = join(home, "orgs.md");
    run("org", "ls", "--md", "--output", listing);
    const [, , row] = readFileSync(listing, "utf8").split("\n");
    expect(row).toContain("A \\| B");
});

it("round-trips a ticket title holding a pipe through export --md and apply, with no change (B4)", async () => {
    run("config", "init");
    run("org", "add", JSON.stringify({name: "Acme"}));
    run("project", "add", JSON.stringify({name: "Core", organizationSlug: "acme"}));
    run("status", "add", JSON.stringify({icon: "x", name: "Todo", organizationSlug: "acme"}));
    await seedTicketType("Bug", 1, [{label: "Note", type: TicketFieldTypeEnum.STRING}]);
    run("add", JSON.stringify({
        project: "core", type: "bug", status: "todo", title: "left | right \\ end", fields: {note: "a | b"},
    }));
    const file = join(home, "ticket.md");

    run("export", "1", "--md", "--output", file);
    expect(readFileSync(file, "utf8")).toContain("| **Title** | left \\| right \\\\ end |");

    expect(run("apply", file)).toContain("change=0");
    const [ticket] = JSON.parse(run("cat", "1", "--json")) as {title: string; fields: string}[];
    expect(ticket.title).toBe("left | right \\ end");
    expect(ticket.fields).toBe("Note: a | b;");
}, 30_000);

describe("user use (T1)", () => {
    const projectFile = () => join(home, "teapot.json");
    const userFile = () => join(home, "tea/config.json");
    const readConfig = (file: string) => JSON.parse(readFileSync(file, "utf8")) as {currentUserId?: number};
    const idOf = (name: string) => (JSON.parse(run("user", "ls", "--json")) as {id: number; name: string}[])
        .find(user => user.name === name)!.id;

    beforeEach(() => {
        run("config", "init");
        run("org", "add", JSON.stringify({name: "Acme"}));
        run("user", "add", JSON.stringify({name: "Alice"}));
        run("user", "add", JSON.stringify({name: "Bob"}));
    });

    it("writes the active user in the user file when no project file defines it", () => {
        expect(run("user", "use", "Bob")).toContain('Active user set to "Bob"');

        expect(readConfig(userFile()).currentUserId).toBe(idOf("Bob"));
        expect(existsSync(projectFile())).toBe(false);

        run("user", "use", String(idOf("Alice")));
        expect(readConfig(userFile()).currentUserId).toBe(idOf("Alice"));
    });

    it("writes the active user in the project file when it already defines currentUserId", () => {
        writeFileSync(projectFile(), JSON.stringify({currentUserId: 9999}));
        const userFileBefore = readFileSync(userFile(), "utf8");

        run("user", "use", "Bob");

        expect(readConfig(projectFile()).currentUserId).toBe(idOf("Bob"));
        expect(readFileSync(userFile(), "utf8")).toBe(userFileBefore);
    });

    it("fails on an unknown or ambiguous name without persisting anything", () => {
        run("user", "add", JSON.stringify({name: "Twin"}));
        run("user", "add", JSON.stringify({name: "Twin"}));
        const userFileBefore = readFileSync(userFile(), "utf8");

        const unknown = runFailing("user", "use", "Nobody");
        expect(unknown.status).toBe(1);
        expect(unknown.stderr).toContain('no user found with id or name "Nobody"');

        const ambiguous = runFailing("user", "use", "Twin");
        expect(ambiguous.status).toBe(1);
        expect(ambiguous.stderr).toContain('"Twin" is ambiguous, 2 users found');

        expect(readFileSync(userFile(), "utf8")).toBe(userFileBefore);
        expect(readConfig(userFile())).not.toHaveProperty("currentUserId");
        expect(existsSync(projectFile())).toBe(false);
    });
});

describe("field and relation on an existing ticket (T2)", () => {
    const ticket = (id: number) => (JSON.parse(run("export", String(id), "--json")) as {
        fields: Record<string, unknown>;
        relations: {relationName: string; childTicketId: number}[];
    });
    const relationsColumn = (id: number) => (JSON.parse(run("ls", "--json")) as {id: number; relations: string}[])
        .find(row => row.id === id)!.relations;
    const isBroken = (id: number) => (JSON.parse(run("cat", String(id), "--json")) as {broken: boolean}[])[0].broken;

    beforeEach(async () => {
        run("config", "init");
        run("org", "add", JSON.stringify({name: "Acme"}));
        run("project", "add", JSON.stringify({name: "Core", organizationSlug: "acme"}));
        run("status", "add", JSON.stringify({icon: "x", name: "Todo", organizationSlug: "acme"}));
        await seedTicketType("Bug", 1, [
            {label: "Points", type: TicketFieldTypeEnum.NUMBER},
            {label: "Flag", type: TicketFieldTypeEnum.BOOLEAN},
            {label: "Severity", type: TicketFieldTypeEnum.STRING, required: true},
        ]);
        run("add", JSON.stringify({project: "core", type: "bug", status: "todo", title: "First", fields: {points: 1, flag: true, severity: "low"}}));
        run("add", JSON.stringify({project: "core", type: "bug", status: "todo", title: "Second", fields: {severity: "high"}}));
    }, 30_000);

    it("converts the value of field add to the declared NUMBER and BOOLEAN types", () => {
        run("field", "add", "1", "points", "12.5");
        run("field", "set", "1", "flag", "no");
        run("field", "add", "2", "flag", "yes");

        expect(ticket(1).fields).toEqual({points: 12.5, flag: false, severity: "low"});
        expect(ticket(2).fields).toEqual({severity: "high", flag: true});
    }, 30_000);

    it("refuses an unknown field and an invalid value without changing the ticket", () => {
        const before = ticket(1);

        const unknown = runFailing("field", "add", "1", "ghost", "1");
        expect(unknown.status).toBe(1);
        expect(unknown.stderr).toContain('ticket #1 has no field "ghost" (declared fields: points, flag, severity)');

        const notANumber = runFailing("field", "add", "1", "points", "abc");
        expect(notANumber.status).toBe(1);
        expect(notANumber.stderr).toContain('"abc" is not a valid number');

        const notABoolean = runFailing("field", "add", "1", "flag", "maybe");
        expect(notABoolean.status).toBe(1);
        expect(notABoolean.stderr).toContain("is not a valid boolean");

        expect(runFailing("field", "add", "99", "points", "1").stderr).toContain('no ticket found with id "99"');
        expect(ticket(1)).toEqual(before);
    }, 30_000);

    it("flags the ticket broken when a required field is removed, and repairs it when it is set again", () => {
        expect(isBroken(1)).toBe(false);

        expect(run("field", "rm", "1", "severity")).toContain("(ticket is broken)");
        expect(isBroken(1)).toBe(true);
        expect(ticket(1).fields).toEqual({points: 1, flag: true});
        expect(run("cat", "1", "--json")).toContain('"broken": true');
        expect(JSON.parse(run("ls", "--json", "--filter", "broken=true")).map((row: {id: number}) => row.id)).toEqual([1]);

        expect(run("field", "add", "1", "severity", "medium")).not.toContain("broken");
        expect(isBroken(1)).toBe(false);
        expect(ticket(1).fields).toMatchObject({severity: "medium"});

        // An optional field can be removed without breaking the ticket.
        run("field", "rm", "1", "points");
        expect(isBroken(1)).toBe(false);
        expect(runFailing("field", "rm", "1", "points").stderr).toContain('field "points" has no value on ticket #1');
    }, 40_000);

    it("adds and removes a relation, and refuses a duplicate or a missing one", () => {
        run("relation", "add", "1", "blocks", "2");
        expect(ticket(1).relations).toEqual([{relationName: "blocks", childTicketId: 2}]);
        expect(ticket(2).relations).toEqual([]);
        expect(relationsColumn(1)).toBe("1 blocks;");

        const duplicate = runFailing("relation", "add", "1", "blocks", "2");
        expect(duplicate.status).toBe(1);
        expect(duplicate.stderr).toContain('ticket #1 already has relation "blocks" with ticket #2');
        expect(ticket(1).relations).toHaveLength(1);

        // The same two tickets can be linked under another relation name.
        run("relation", "add", "1", "relates to", "2");
        expect(ticket(1).relations).toHaveLength(2);
        expect(relationsColumn(1)).toBe("1 blocks; 1 relates to;");

        const missing = runFailing("relation", "rm", "1", "depends-on", "2");
        expect(missing.status).toBe(1);
        expect(missing.stderr).toContain('ticket #1 has no relation "depends-on" with ticket #2');

        expect(runFailing("relation", "add", "1", "blocks", "99").stderr).toContain('no ticket found with id "99"');

        run("relation", "rm", "1", "blocks", "2");
        expect(ticket(1).relations).toEqual([{relationName: "relates to", childTicketId: 2}]);
    }, 40_000);
});
