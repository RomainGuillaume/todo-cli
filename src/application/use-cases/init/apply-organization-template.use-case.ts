import type {
	ApplyOrganizationTemplate,
	ApplyOrganizationTemplateResult,
} from "../../../core/entities/init/apply-organization-template.entity.js";
import type {IApplyOrganizationTemplateUseCase} from "../../../core/ports/use-cases/init/apply-organization-template.interface.js";
import type {OrganizationRepositoryPort} from "../../../core/ports/repositories/organization.repository.port.js";
import type {UserRepositoryPort} from "../../../core/ports/repositories/user.repository.port.js";
import type {ProjectRepositoryPort} from "../../../core/ports/repositories/project.repository.port.js";
import {CreateOrganizationUseCase} from "../organization/create-organization.use-case.js";
import {CreateUserUseCase} from "../user/create-user.use-case.js";
import {CreateProjectUseCase} from "../project/create-project.use-case.js";

/**
 * Creates the organization, user and project(s) resulting from an
 * organization template chosen in the `init` assistant (ADR-0004). The
 * template-to-identity resolution (fixed vs. asked names, single vs.
 * multiple projects) happens in the CLI layer; this use case only persists
 * the resolved values.
 */
export class ApplyOrganizationTemplateUseCase implements IApplyOrganizationTemplateUseCase {
	public constructor(
		private readonly organizationRepository: OrganizationRepositoryPort,
		private readonly userRepository: UserRepositoryPort,
		private readonly projectRepository: ProjectRepositoryPort,
	) {}

	public async execute(value: ApplyOrganizationTemplate): Promise<ApplyOrganizationTemplateResult> {
		const organization = await new CreateOrganizationUseCase(this.organizationRepository).execute({
			name: value.organizationName,
		});

		const user = await new CreateUserUseCase(this.userRepository).execute({
			organizationId: organization.id,
			name: value.userName,
		});

		const projects = [];
		for (const projectName of value.projectNames) {
			projects.push(
				await new CreateProjectUseCase(this.projectRepository).execute({
					organizationId: organization.id,
					name: projectName,
				}),
			);
		}

		return {organization, user, projects};
	}
}
