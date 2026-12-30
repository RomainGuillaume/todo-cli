import {describe, expect, it} from "vitest";
import {planConfigUse} from "./config-use";

const organizations = [{id: 1, slug: "acme"}, {id: 2, slug: "globex"}];
const projects = [
    {slug: "core", organizationId: 1},
    {slug: "web", organizationId: 2},
];

const plan = (
    options: Parameters<typeof planConfigUse>[0],
    current: Parameters<typeof planConfigUse>[1] = {},
) => planConfigUse(options, current, organizations, projects);

describe("planConfigUse", () => {
    it("requires at least one option", () => {
        expect(plan({})).toEqual({ok: false, error: expect.stringContaining("at least one")});
    });

    it("selects a project and aligns the organization on it", () => {
        expect(plan({project: "core"}, {currentOrganizationSlug: "globex"})).toEqual({
            ok: true,
            patch: {currentProjectSlug: "core", currentOrganizationSlug: "acme"},
        });
    });

    it("rejects an unknown project", () => {
        expect(plan({project: "nope"})).toEqual({ok: false, error: expect.stringContaining('"nope"')});
    });

    it("selects an organization and keeps a project that belongs to it", () => {
        expect(plan({organization: "acme"}, {currentProjectSlug: "core"})).toEqual({
            ok: true,
            patch: {currentOrganizationSlug: "acme"},
        });
    });

    it("clears the selected project when it does not belong to the new organization", () => {
        const result = plan({organization: "globex"}, {currentProjectSlug: "core"});

        expect(result).toEqual({ok: true, patch: {currentOrganizationSlug: "globex", currentProjectSlug: undefined}});
        expect(result.ok && "currentProjectSlug" in result.patch).toBe(true);
    });

    it("clears a stale selected project that no longer exists", () => {
        const result = plan({organization: "acme"}, {currentProjectSlug: "gone"});

        expect(result.ok && "currentProjectSlug" in result.patch).toBe(true);
    });

    it("rejects an unknown organization", () => {
        expect(plan({organization: "nope"})).toEqual({ok: false, error: expect.stringContaining('"nope"')});
    });

    it("accepts a project and an organization that match", () => {
        expect(plan({project: "core", organization: "acme"})).toEqual({
            ok: true,
            patch: {currentProjectSlug: "core", currentOrganizationSlug: "acme"},
        });
    });

    it("rejects a project and an organization that do not match", () => {
        expect(plan({project: "core", organization: "globex"})).toEqual({
            ok: false,
            error: expect.stringContaining("belongs to organization"),
        });
        expect(plan({project: "core", organization: "none"}).ok).toBe(false);
    });

    it("clears the project with none, keeping the organization", () => {
        const result = plan({project: "none"}, {currentProjectSlug: "core", currentOrganizationSlug: "acme"});

        expect(result).toEqual({ok: true, patch: {currentProjectSlug: undefined}});
        expect(result.ok && "currentProjectSlug" in result.patch).toBe(true);
    });

    it("clears the organization with none", () => {
        const result = plan({organization: "none"});

        expect(result.ok && "currentOrganizationSlug" in result.patch).toBe(true);
    });

    it("clears the project and selects an organization in one call", () => {
        const result = plan({project: "none", organization: "globex"}, {currentProjectSlug: "core"});

        expect(result).toEqual({ok: true, patch: {currentProjectSlug: undefined, currentOrganizationSlug: "globex"}});
    });

    it("persists a valid format and rejects an invalid one", () => {
        expect(plan({format: "json"})).toEqual({ok: true, patch: {defaultOutputFormat: "json"}});
        expect(plan({format: "xml"})).toEqual({ok: false, error: expect.stringContaining('"xml"')});
    });

    it("clears the default format with none", () => {
        const result = plan({format: "none"});

        expect(result).toEqual({ok: true, patch: {defaultOutputFormat: undefined}});
        expect(result.ok && "defaultOutputFormat" in result.patch).toBe(true);
    });

    it("persists nothing when one of several options is invalid", () => {
        expect(plan({format: "json", project: "nope"}).ok).toBe(false);
    });
});
