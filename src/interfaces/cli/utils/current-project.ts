import {select} from "@inquirer/prompts";
import chalk from "chalk";
import {grayHint} from "./prompt-style.js";
import type {Id} from "../../../core/data/id.type.js";
import type {Project} from "../../../core/entities/project/project.entity.js";
import type {ProjectRepository} from "../../../infrastructure/databases/sqlite/repositories/project.repository.js";

/**
 * Resolves the project a ticket command operates on (exactly one project, or a failure).
 *
 * Resolution order (ADR-0002 addendum, Lot 6.1):
 * 1. an explicit `--project <slug>` always wins, and never rewrites the persisted preference;
 * 2. otherwise the persisted `currentProjectSlug` preference, if any;
 * 3. otherwise, if exactly one project exists in the database, it is used as the
 *    implicit "current project" (the common single-project/standalone case, ADR-0004);
 * 4. otherwise the caller must disambiguate explicitly (an error is printed).
 * @param projectRepository - Repository used to list the projects.
 * @param projectSlug - An optional `--project` slug.
 * @param preferredProjectSlug - The persisted `currentProjectSlug` preference, if any.
 * @returns The resolved project, or `null` if it could not be resolved (an error is printed).
 */
export async function resolveCurrentProject(
    projectRepository: ProjectRepository,
    projectSlug?: string,
    preferredProjectSlug?: string,
): Promise<Project | null> {
    const {data: projects} = await projectRepository.find();

    if (projectSlug) {
        const project = projects.find(candidate => candidate.slug === projectSlug);

        if (!project) {
            console.error(chalk.red(`Error: no project found with slug "${projectSlug}"`));
            process.exitCode = 1;
            return null;
        }

        return project;
    }

    if (preferredProjectSlug) {
        const project = projects.find(candidate => candidate.slug === preferredProjectSlug);

        if (!project) {
            console.error(chalk.red(
                `Error: the current project "${preferredProjectSlug}" no longer exists. `
                + 'Pick another one with "tea config use --project <slug>" (or "none"), or pass --project <slug>.',
            ));
            process.exitCode = 1;
            return null;
        }

        return project;
    }

    if (projects.length === 1) {
        return projects[0];
    }

    if (projects.length === 0) {
        console.error(chalk.red('Error: no project found. Create one first with "tea project add".'));
        process.exitCode = 1;
        return null;
    }

    console.error(chalk.red("Error: several projects exist, use --project <slug> to pick one."));
    process.exitCode = 1;
    return null;
}

/**
 * Interactive variant of {@link resolveCurrentProject}, for the interactive `tea add` only.
 *
 * Same resolution (`--project` → preference → single project), except that the one case
 * which would otherwise fail as ambiguous (several projects, no `--project`, no preference)
 * prompts the user to pick a project. Every other case, including errors, is delegated
 * unchanged to {@link resolveCurrentProject}. A project that comes from the persisted
 * preference is announced on the standard output (Phase 53), so that the user knows where
 * the ticket is going before the next prompts; no other case is announced.
 * @param projectRepository - Repository used to list the projects.
 * @param projectSlug - An optional `--project` slug.
 * @param preferredProjectSlug - The persisted `currentProjectSlug` preference, if any.
 * @returns The resolved or chosen project, or `null` if it could not be resolved (an error is printed).
 */
export async function resolveCurrentProjectOrPrompt(
    projectRepository: ProjectRepository,
    projectSlug?: string,
    preferredProjectSlug?: string,
): Promise<Project | null> {
    if (!projectSlug && !preferredProjectSlug) {
        const {data: projects} = await projectRepository.find();

        if (projects.length > 1) {
            return select({
                message: "Which project?",
                choices: projects.map(project => ({name: `${project.name} ${grayHint(`(${project.slug})`)}`, value: project})),
            });
        }
    }

    const project = await resolveCurrentProject(projectRepository, projectSlug, preferredProjectSlug);

    if (project && !projectSlug && preferredProjectSlug) {
        console.log(chalk.gray(`Using project "${project.slug}" (current preference)`));
    }

    return project;
}

export type TicketListScopeInput = {
    projectSlug?: string;
    preferredProjectSlug?: string;
    preferredOrganizationSlug?: string;
};

export type TicketListScope =
    | {ok: true; projectIds: Set<Id> | null; warnings: string[]}
    | {ok: false; error: string};

/**
 * Resolves which projects `tea ls` lists tickets from. Unlike {@link resolveCurrentProject}
 * this is an optional filter: the absence of any selection never is an error.
 *
 * Cascade (ADR-0002 addendum, Lot 6.1):
 * 1. an explicit `--project <slug>` filters strictly on that project (unknown slug is an error);
 * 2. otherwise the persisted `currentProjectSlug` filters on that project;
 * 3. otherwise the persisted `currentOrganizationSlug` filters on all the projects of that organization;
 * 4. otherwise no filter at all (`projectIds` is `null`).
 *
 * A persisted preference pointing to something that no longer exists is skipped with a
 * warning (listing must not fail because of a stale preference); the cascade then continues.
 * @param input - The explicit `--project` slug and the persisted preferences.
 * @param projects - The existing projects.
 * @param organizations - The existing organizations.
 * @returns The ids of the projects to keep (`null` = no filter), with warnings, or an error.
 */
export function resolveTicketListScope(
    input: TicketListScopeInput,
    projects: readonly Pick<Project, "id" | "slug" | "organizationId">[],
    organizations: readonly {id: Id; slug: string}[],
): TicketListScope {
    if (input.projectSlug) {
        const project = projects.find(candidate => candidate.slug === input.projectSlug);

        if (!project) {
            return {ok: false, error: `no project found with slug "${input.projectSlug}"`};
        }

        return {ok: true, projectIds: new Set([project.id]), warnings: []};
    }

    const warnings: string[] = [];

    if (input.preferredProjectSlug) {
        const project = projects.find(candidate => candidate.slug === input.preferredProjectSlug);

        if (project) {
            return {ok: true, projectIds: new Set([project.id]), warnings};
        }

        warnings.push(`the current project "${input.preferredProjectSlug}" no longer exists, ignoring it`);
    }

    if (input.preferredOrganizationSlug) {
        const organization = organizations.find(candidate => candidate.slug === input.preferredOrganizationSlug);

        if (organization) {
            const ids = projects.filter(project => project.organizationId === organization.id).map(project => project.id);

            return {ok: true, projectIds: new Set(ids), warnings};
        }

        warnings.push(`the current organization "${input.preferredOrganizationSlug}" no longer exists, ignoring it`);
    }

    return {ok: true, projectIds: null, warnings};
}
