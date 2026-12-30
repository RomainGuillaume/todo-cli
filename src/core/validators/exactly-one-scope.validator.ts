import type { Id } from "../data/id.type.js";
import { InvalidScopeException } from "../errors/validation/invalid-scope.exception.js";

export type ScopedByOrganizationOrProject = {
	organizationId?: Id | null;
	projectId?: Id | null;
};

/**
 * Asserts that a value is attached to exactly one of organization or
 * project, per ADR-0003 (ticket type, status, ...).
 * @param value - The organization/project rattachment to validate.
 * @param resource - Name of the resource, used in the error message.
 * @throws {InvalidScopeException} When none or both are provided.
 */
export function assertExactlyOneScope(value: ScopedByOrganizationOrProject, resource: string): void {
	const hasOrganization = value.organizationId !== undefined && value.organizationId !== null;
	const hasProject = value.projectId !== undefined && value.projectId !== null;

	if (hasOrganization === hasProject) {
		throw new InvalidScopeException(resource);
	}
}
