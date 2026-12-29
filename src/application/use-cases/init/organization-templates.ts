import {DbClientType} from "../../../core/ports/database/db-client-type.enum.js";
import {OrganizationTemplateEnum} from "./organization-template.enum.js";
import {ConfigScopeEnum} from "./config-scope.enum.js";

/**
 * Static definition of an organization template (ADR-0004): which identities
 * are fixed versus asked, whether several projects can be declared, where the
 * resulting configuration is persisted, and the suggested database client.
 */
export type OrganizationTemplateDefinition = {
	readonly organizationName?: string;
	readonly userName?: string;
	readonly multipleProjects: boolean;
	readonly configScope: ConfigScopeEnum;
	readonly defaultDbClient: DbClientType;
};

/**
 * Hardcoded catalogue of organization templates proposed by `tea init` (ADR-0004).
 */
export const ORGANIZATION_TEMPLATES: Readonly<Record<OrganizationTemplateEnum, OrganizationTemplateDefinition>> = {
	[OrganizationTemplateEnum.SOLO]: {
		organizationName: "local",
		userName: "you",
		multipleProjects: false,
		configScope: ConfigScopeEnum.PROJECT,
		defaultDbClient: DbClientType.Sqlite,
	},
	[OrganizationTemplateEnum.SOLO_MULTI]: {
		organizationName: "local",
		userName: "you",
		multipleProjects: true,
		configScope: ConfigScopeEnum.GENERAL,
		defaultDbClient: DbClientType.Sqlite,
	},
	[OrganizationTemplateEnum.SOLO_REMOTE]: {
		multipleProjects: true,
		configScope: ConfigScopeEnum.GENERAL,
		defaultDbClient: DbClientType.Postgres,
	},
};
