import type {Organization} from "../organization/organization.entity.js";
import type {Project} from "../project/project.entity.js";
import type {User} from "../user/user.entity.js";

export type ApplyOrganizationTemplate = {
	organizationName: string;
	userName: string;
	projectNames: string[];
};

export type ApplyOrganizationTemplateResult = {
	organization: Organization;
	user: User;
	projects: Project[];
};
