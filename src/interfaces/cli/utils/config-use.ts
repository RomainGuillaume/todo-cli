import type {Config} from "../../../infrastructure/adapters/config/type.js";

export const CLEAR_PREFERENCE_VALUE = "none";

const OUTPUT_FORMATS = ["table", "json", "md"] as const;

export type ConfigUseOptions = {
    project?: string;
    organization?: string;
    format?: string;
};

export type ConfigUsePatch = Pick<Config, "currentProjectSlug" | "currentOrganizationSlug" | "defaultOutputFormat">;

type KnownOrganization = {id: number; slug: string};
type KnownProject = {slug: string; organizationId: number};

export type ConfigUsePlan =
    | {ok: true; patch: Partial<ConfigUsePatch>}
    | {ok: false; error: string};

const fail = (error: string): ConfigUsePlan => ({ok: false, error});

/**
 * Computes the preferences to persist for `tea config use` (ADR-0002 addendum, Lot 6.1).
 *
 * Pure: validates the requested values against the known organizations/projects and
 * applies the consistency rules, without any I/O. A key present in the returned patch
 * with an `undefined` value means "clear this preference".
 * - `--project <slug>` also aligns `currentOrganizationSlug` on the project's organization.
 * - `--organization <slug>` clears `currentProjectSlug` when the selected project does not
 *   belong to that organization.
 * - The value `none` clears the matching preference (project, organization and format).
 * @param options - The `--project`, `--organization` and `--format` values.
 * @param current - The preferences currently persisted.
 * @param organizations - The existing organizations.
 * @param projects - The existing projects.
 * @returns The patch to persist, or an explicit error (nothing must be persisted then).
 */
export function planConfigUse(
    options: ConfigUseOptions,
    current: Pick<Config, "currentProjectSlug" | "currentOrganizationSlug">,
    organizations: readonly KnownOrganization[],
    projects: readonly KnownProject[],
): ConfigUsePlan {
    if (options.project === undefined && options.organization === undefined && options.format === undefined) {
        return fail("at least one of --project, --organization or --format is required");
    }

    const patch: Partial<ConfigUsePatch> = {};

    if (options.format === CLEAR_PREFERENCE_VALUE) {
        patch.defaultOutputFormat = undefined;
    } else if (options.format !== undefined) {
        if (!(OUTPUT_FORMATS as readonly string[]).includes(options.format)) {
            return fail(`invalid format "${options.format}" (expected: ${OUTPUT_FORMATS.join(", ")}, or none)`);
        }
        patch.defaultOutputFormat = options.format as ConfigUsePatch["defaultOutputFormat"];
    }

    let organization: KnownOrganization | undefined;
    if (options.organization !== undefined && options.organization !== CLEAR_PREFERENCE_VALUE) {
        organization = organizations.find(candidate => candidate.slug === options.organization);
        if (!organization) {
            return fail(`no organization found with slug "${options.organization}"`);
        }
    }

    let project: KnownProject | undefined;
    if (options.project !== undefined && options.project !== CLEAR_PREFERENCE_VALUE) {
        project = projects.find(candidate => candidate.slug === options.project);
        if (!project) {
            return fail(`no project found with slug "${options.project}"`);
        }
    }

    if (project) {
        const projectOrganization = organizations.find(candidate => candidate.id === project.organizationId);
        if (!projectOrganization) {
            return fail(`the organization of project "${project.slug}" was not found`);
        }
        if (options.organization !== undefined && options.organization !== projectOrganization.slug) {
            return fail(`project "${project.slug}" belongs to organization "${projectOrganization.slug}", `
                + `not "${options.organization}"`);
        }
        patch.currentProjectSlug = project.slug;
        patch.currentOrganizationSlug = projectOrganization.slug;
        return {ok: true, patch};
    }

    if (options.project === CLEAR_PREFERENCE_VALUE) {
        patch.currentProjectSlug = undefined;
    }

    if (options.organization === CLEAR_PREFERENCE_VALUE) {
        patch.currentOrganizationSlug = undefined;
    } else if (organization) {
        patch.currentOrganizationSlug = organization.slug;

        if (options.project === undefined && current.currentProjectSlug !== undefined) {
            const selected = projects.find(candidate => candidate.slug === current.currentProjectSlug);
            if (!selected || selected.organizationId !== organization.id) {
                patch.currentProjectSlug = undefined;
            }
        }
    }

    return {ok: true, patch};
}
