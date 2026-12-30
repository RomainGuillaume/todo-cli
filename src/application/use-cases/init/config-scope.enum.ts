/**
 * Where a template persists the configuration it produces.
 */
export enum ConfigScopeEnum {
	/** Written to the project-level config file (e.g. ./teapot.json). */
	PROJECT = "project",
	/** Written to the general, machine-wide config file (~/.config/tea/config.json). */
	GENERAL = "general",
}
