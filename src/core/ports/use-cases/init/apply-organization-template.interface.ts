import type {
	ApplyOrganizationTemplate,
	ApplyOrganizationTemplateResult,
} from "../../../entities/init/apply-organization-template.entity.js";

export interface IApplyOrganizationTemplateUseCase {
	execute(value: ApplyOrganizationTemplate): Promise<ApplyOrganizationTemplateResult>;
}
