import type { CreateOrganization } from "../../../core/entities/organization/create/create-organization.entity.js";
import type { Organization } from "../../../core/entities/organization/organization.entity.js";
import type { ICreateOrganizationUseCase } from "../../../core/ports/use-cases/organization/create-organization.interface.js";
import type { OrganizationRepositoryPort } from "../../../core/ports/repositories/organization.repository.port.js";

export class CreateOrganizationUseCase implements ICreateOrganizationUseCase {
	public constructor(private readonly organizationRepository: OrganizationRepositoryPort) {}

	public async execute(organization: CreateOrganization): Promise<Organization> {
		return await this.organizationRepository.create(organization);
	}
}
