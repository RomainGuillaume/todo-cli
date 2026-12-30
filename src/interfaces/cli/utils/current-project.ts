import chalk from "chalk";
import type {Project} from "../../../core/entities/project/project.entity.js";
import type {ProjectRepository} from "../../../infrastructure/databases/sqlite/repositories/project.repository.js";

/**
 * Resolves the project a ticket command operates on.
 *
 * No "current project" is persisted yet (no such concept exists in the
 * configuration): an explicit `--project <slug>` always wins; otherwise,
 * if exactly one project exists in the database, it is used as the
 * implicit "current project" (the common single-project/standalone case,
 * ADR-0004). With several projects and no `--project`, the caller must
 * disambiguate explicitly.
 * @param projectRepository - Repository used to list the projects.
 * @param projectSlug - An optional `--project` slug.
 * @returns The resolved project, or `null` if it could not be resolved (an error is printed).
 */
export async function resolveCurrentProject(
    projectRepository: ProjectRepository,
    projectSlug?: string,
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
