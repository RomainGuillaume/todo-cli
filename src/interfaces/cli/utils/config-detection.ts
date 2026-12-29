import {existsSync} from "node:fs";
import type {ConfigService} from "../../../infrastructure/adapters/config/config.service.js";

/**
 * Checks whether a configuration file (general or project-level) already
 * exists for the given config service, without loading or validating it.
 * @param configService - The config service used to resolve the file paths.
 * @returns True if the general or the project config file exists.
 */
export function hasExistingConfiguration(configService: ConfigService): boolean {
    return existsSync(configService.getConfigPath()) || existsSync(configService.getProjectConfigPath());
}
