import type { Id } from "../../data/id.type.js";
import type { PaginatedResponse } from "../../data/paginated-response.type.js";
import type { OrganizationQuery } from "../../entities/organization/organization.query.js";
import type { CreateOrganization } from "../../entities/organization/create/create-organization.entity.js";
import type { Organization } from "../../entities/organization/organization.entity.js";
import type { UpdateOrganization } from "../../entities/organization/update/update-organization.entity.js";

export interface OrganizationRepositoryPort {
	get(id: Id): Promise<Organization | null>;
	find(queries?: OrganizationQuery): Promise<PaginatedResponse<Organization>>;
	create(value: CreateOrganization): Promise<Organization>;
	update(id: Id, value: UpdateOrganization): Promise<Organization>;
	delete(id: Id): Promise<Organization>;
}
