import {input} from "@inquirer/prompts";
import chalk from "chalk";
import type {IDbPort} from "../../../core/ports/database/db-port.interface.js";
import type {User} from "../../../core/entities/user/user.entity.js";
import {Logger} from "../../../infrastructure/adapters/logger/logger.js";
import {ConfigService} from "../../../infrastructure/adapters/config/config.service.js";
import {OrganizationRepository} from "../../../infrastructure/databases/sqlite/repositories/organization.repository.js";
import {UserRepository} from "../../../infrastructure/databases/sqlite/repositories/user.repository.js";
import {CreateOrganizationUseCase} from "../../../application/use-cases/organization/create-organization.use-case.js";
import {CreateUserUseCase} from "../../../application/use-cases/user/create-user.use-case.js";

const DEFAULT_ORGANIZATION_NAME = "Local";

/**
 * Resolves the organization the current identity should belong to, creating
 * a default one ("Local") when none exists yet, which is the simplest
 * option consistent with the single-dev local mode described in the
 * exemples/README.md (Point 3 and Point 6).
 * @param organizationRepository - Repository used to find or create the organization.
 * @returns An existing or newly created organization.
 */
async function resolveDefaultOrganization(organizationRepository: OrganizationRepository) {
    const {data: organizations} = await organizationRepository.find();

    if (organizations.length > 0) {
        return organizations[0];
    }

    const createOrganization = new CreateOrganizationUseCase(organizationRepository);
    return await createOrganization.execute({name: DEFAULT_ORGANIZATION_NAME});
}

/**
 * Resolves the current identity for the local, single-dev CLI mode
 * (exemples/README.md Point 6: "Who are you ?").
 *
 * The identity is read from the general configuration (`currentUserId`). If
 * it is missing, the user is asked for their name once, a user is created
 * (reusing or creating a default organization when needed), and the
 * resulting id is persisted so it is never asked again.
 * @param db - Database port used to read and create the current user.
 * @param configService - Optional ConfigService override.
 * @returns The current user.
 */
export async function getCurrentUser(db: Pick<IDbPort, "getClient">, configService: ConfigService = new ConfigService()): Promise<User> {
    const userRepository = new UserRepository(new Logger("repository"), db);
    const config = configService.load();

    if (config.currentUserId !== undefined) {
        const existing = await userRepository.findOne(config.currentUserId);

        if (existing) {
            return existing;
        }
    }

    const organizationRepository = new OrganizationRepository(new Logger("repository"), db);
    const organization = await resolveDefaultOrganization(organizationRepository);

    const name = (await input({
        message: "Who are you ?",
        validate: value => value.trim().length > 0 || "A name is required",
    })).trim();

    const createUser = new CreateUserUseCase(userRepository);
    const user = await createUser.execute({organizationId: organization.id, name});

    await configService.save({currentUserId: user.id});

    console.log(chalk.cyan(`Greetings ${user.name} !`));

    return user;
}
