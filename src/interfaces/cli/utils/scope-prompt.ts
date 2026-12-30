import {select} from "@inquirer/prompts";
import chalk from "chalk";
import {grayHint} from "./prompt-style.js";
import type {Id} from "../../../core/data/id.type.js";
import type {OrganizationRepository} from "../../../infrastructure/databases/sqlite/repositories/organization.repository.js";
import type {ProjectRepository} from "../../../infrastructure/databases/sqlite/repositories/project.repository.js";

export type Scope = {organizationId: Id; projectId: null} | {organizationId: null; projectId: Id};

/**
 * Prompts the user to attach a resource to exactly one organization or
 * project, per ADR-0003.
 * @param organizationRepository - Repository used to list the organizations.
 * @param projectRepository - Repository used to list the projects.
 * @param resourceLabel - Human-readable name of the resource being attached, used in prompts.
 * @returns The chosen scope, or `null` if no organization exists yet (an error is printed).
 */
export async function promptForScope(
    organizationRepository: OrganizationRepository,
    projectRepository: ProjectRepository,
    resourceLabel: string,
): Promise<Scope | null> {
    const {data: organizations} = await organizationRepository.find();

    if (organizations.length === 0) {
        console.error(chalk.red('Error: no organization found. Create one first with "tea org add".'));
        process.exitCode = 1;
        return null;
    }

    const scopeKind = await select({
        message: `Attach ${resourceLabel} to an organization or a project?`,
        choices: [
            {name: `Organization ${grayHint("(usable by every project)")}`, value: "organization"},
            {name: `Project ${grayHint("(usable by that project only)")}`, value: "project"},
        ],
    });

    if (scopeKind === "organization") {
        const organization = organizations.length === 1
            ? organizations[0]
            : await select({
                message: "Which organization?",
                choices: organizations.map(candidate => ({
                    name: `${candidate.name} ${grayHint(`(${candidate.slug})`)}`,
                    value: candidate,
                })),
            });

        return {organizationId: organization.id, projectId: null};
    }

    const {data: projects} = await projectRepository.find();

    if (projects.length === 0) {
        console.error(chalk.red('Error: no project found. Create one first with "tea project add".'));
        process.exitCode = 1;
        return null;
    }

    const project = projects.length === 1
        ? projects[0]
        : await select({
            message: "Which project?",
            choices: projects.map(candidate => ({
                name: `${candidate.name} ${grayHint(`(${candidate.slug})`)}`,
                value: candidate,
            })),
        });

    return {organizationId: null, projectId: project.id};
}
