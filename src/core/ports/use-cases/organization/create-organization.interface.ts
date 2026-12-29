import type { CreateOrganization } from "../../../entities/organization/create/create-organization.entity.js";
import type { Organization } from "../../../entities/organization/organization.entity.js";

export interface ICreateOrganizationUseCase {
	execute(organization: CreateOrganization): Promise<Organization>;
}
