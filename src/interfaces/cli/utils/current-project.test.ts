import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {select} from "@inquirer/prompts";
import chalk from "chalk";
import type {ProjectRepository} from "../../../infrastructure/databases/sqlite/repositories/project.repository";
import {resolveCurrentProject, resolveCurrentProjectOrPrompt, resolveTicketListScope} from "./current-project";

vi.mock("@inquirer/prompts", () => ({select: vi.fn()}));

const core = {id: 1, slug: "core", organizationId: 10};
const web = {id: 2, slug: "web", organizationId: 10};
const other = {id: 3, slug: "other", organizationId: 20};
const organizations = [{id: 10, slug: "acme"}, {id: 20, slug: "globex"}];

const repositoryOf = (...projects: object[]) =>
    ({find: async () => ({data: projects})}) as unknown as ProjectRepository;

let errors: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
    errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    process.exitCode = undefined;
});
afterEach(() => {
    errors.mockRestore();
    process.exitCode = undefined;
});

describe("resolveCurrentProject", () => {
    it("prefers the explicit --project over the preference", async () => {
        expect(await resolveCurrentProject(repositoryOf(core, web), "web", "core")).toEqual(web);
    });

    it("fails on an unknown explicit --project even with a preference", async () => {
        expect(await resolveCurrentProject(repositoryOf(core, web), "ghost", "core")).toBeNull();
        expect(process.exitCode).toBe(1);
    });

    it("uses the preference when several projects exist and --project is absent", async () => {
        expect(await resolveCurrentProject(repositoryOf(core, web), undefined, "web")).toEqual(web);
        expect(errors).not.toHaveBeenCalled();
    });

    it("uses the preference over the single-project fallback", async () => {
        expect(await resolveCurrentProject(repositoryOf(core), undefined, "core")).toEqual(core);
    });

    it("fails with an explicit message when the preferred project no longer exists", async () => {
        expect(await resolveCurrentProject(repositoryOf(core, web), undefined, "gone")).toBeNull();
        expect(process.exitCode).toBe(1);
        expect(String(errors.mock.calls[0][0])).toContain('"gone"');
    });

    it("keeps the single-project fallback without preference", async () => {
        expect(await resolveCurrentProject(repositoryOf(core))).toEqual(core);
    });

    it("keeps the ambiguity error without preference", async () => {
        expect(await resolveCurrentProject(repositoryOf(core, web))).toBeNull();
        expect(String(errors.mock.calls[0][0])).toContain("several projects");
    });

    it("keeps the no-project error", async () => {
        expect(await resolveCurrentProject(repositoryOf())).toBeNull();
        expect(String(errors.mock.calls[0][0])).toContain("no project found");
    });
});

describe("resolveCurrentProjectOrPrompt", () => {
    beforeEach(() => {
        vi.mocked(select).mockReset();
    });

    it("prompts when several projects exist, with no --project and no preference", async () => {
        vi.mocked(select).mockResolvedValue(web);

        expect(await resolveCurrentProjectOrPrompt(repositoryOf(core, web, other))).toEqual(web);
        expect(select).toHaveBeenCalledTimes(1);
        expect(errors).not.toHaveBeenCalled();
    });

    it("does not prompt when a preference is set", async () => {
        expect(await resolveCurrentProjectOrPrompt(repositoryOf(core, web), undefined, "web")).toEqual(web);
        expect(select).not.toHaveBeenCalled();
    });

    it("does not prompt when --project is given", async () => {
        expect(await resolveCurrentProjectOrPrompt(repositoryOf(core, web), "core")).toEqual(core);
        expect(select).not.toHaveBeenCalled();
    });

    it("does not prompt with a single project", async () => {
        expect(await resolveCurrentProjectOrPrompt(repositoryOf(core))).toEqual(core);
        expect(select).not.toHaveBeenCalled();
    });

    it("keeps the errors of resolveCurrentProject without prompting", async () => {
        expect(await resolveCurrentProjectOrPrompt(repositoryOf())).toBeNull();
        expect(await resolveCurrentProjectOrPrompt(repositoryOf(core, web), "ghost")).toBeNull();
        expect(await resolveCurrentProjectOrPrompt(repositoryOf(core, web), undefined, "gone")).toBeNull();
        expect(select).not.toHaveBeenCalled();
        expect(process.exitCode).toBe(1);
    });
});

describe("resolveCurrentProjectOrPrompt announcement (A1)", () => {
    let logs: ReturnType<typeof vi.spyOn>;
    let previousLevel: typeof chalk.level;

    beforeEach(() => {
        vi.mocked(select).mockReset();
        logs = vi.spyOn(console, "log").mockImplementation(() => undefined);
        previousLevel = chalk.level;
        chalk.level = 1;
    });
    afterEach(() => {
        logs.mockRestore();
        chalk.level = previousLevel;
    });

    it("announces, in gray, a project taken from the preference", async () => {
        expect(await resolveCurrentProjectOrPrompt(repositoryOf(core, web), undefined, "web")).toEqual(web);

        expect(logs).toHaveBeenCalledTimes(1);
        expect(logs).toHaveBeenCalledWith(chalk.gray('Using project "web" (current preference)'));
        expect(String(logs.mock.calls[0][0])).toContain("\u001B[90mUsing project \"web\" (current preference)");
    });

    it("announces nothing for an explicit --project, even when a preference is set", async () => {
        await resolveCurrentProjectOrPrompt(repositoryOf(core, web), "core", "web");

        expect(logs).not.toHaveBeenCalled();
    });

    it("announces nothing when the project is chosen by prompt", async () => {
        vi.mocked(select).mockResolvedValue(web);

        await resolveCurrentProjectOrPrompt(repositoryOf(core, web, other));

        expect(logs).not.toHaveBeenCalled();
    });

    it("announces nothing for the implicit single project", async () => {
        await resolveCurrentProjectOrPrompt(repositoryOf(core));

        expect(logs).not.toHaveBeenCalled();
    });

    it("announces nothing when the preferred project no longer exists", async () => {
        expect(await resolveCurrentProjectOrPrompt(repositoryOf(core, web), undefined, "gone")).toBeNull();

        expect(logs).not.toHaveBeenCalled();
    });
});

describe("resolveTicketListScope", () => {
    const projects = [core, web, other];
    const scope = (input: Parameters<typeof resolveTicketListScope>[0]) =>
        resolveTicketListScope(input, projects, organizations);

    it("filters strictly on the explicit --project, ignoring preferences", () => {
        expect(scope({projectSlug: "other", preferredProjectSlug: "core", preferredOrganizationSlug: "acme"}))
            .toEqual({ok: true, projectIds: new Set([3]), warnings: []});
    });

    it("fails on an unknown explicit --project", () => {
        expect(scope({projectSlug: "ghost"})).toEqual({ok: false, error: expect.stringContaining('"ghost"')});
    });

    it("filters on the preferred project before the preferred organization", () => {
        expect(scope({preferredProjectSlug: "web", preferredOrganizationSlug: "globex"}))
            .toEqual({ok: true, projectIds: new Set([2]), warnings: []});
    });

    it("filters on all the projects of the preferred organization", () => {
        expect(scope({preferredOrganizationSlug: "acme"}))
            .toEqual({ok: true, projectIds: new Set([1, 2]), warnings: []});
    });

    it("keeps an empty scope for an organization without project", () => {
        expect(resolveTicketListScope({preferredOrganizationSlug: "empty"}, projects, [...organizations, {id: 30, slug: "empty"}]))
            .toEqual({ok: true, projectIds: new Set(), warnings: []});
    });

    it("applies no filter without any selection, and never fails", () => {
        expect(scope({})).toEqual({ok: true, projectIds: null, warnings: []});
        expect(resolveTicketListScope({}, [], [])).toEqual({ok: true, projectIds: null, warnings: []});
    });

    it("skips a stale preferred project with a warning and falls back to the organization", () => {
        const result = scope({preferredProjectSlug: "gone", preferredOrganizationSlug: "globex"});

        expect(result).toEqual({ok: true, projectIds: new Set([3]), warnings: [expect.stringContaining('"gone"')]});
    });

    it("skips a stale preferred organization with a warning and applies no filter", () => {
        const result = scope({preferredOrganizationSlug: "gone"});

        expect(result).toEqual({ok: true, projectIds: null, warnings: [expect.stringContaining('"gone"')]});
    });
});
