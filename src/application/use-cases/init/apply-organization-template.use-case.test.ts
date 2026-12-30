import {describe, expect, it, vi} from "vitest";
import {ApplyOrganizationTemplateUseCase} from "./apply-organization-template.use-case";
import type {Organization} from "../../../core/entities/organization/organization.entity";
import type {User} from "../../../core/entities/user/user.entity";
import type {Project} from "../../../core/entities/project/project.entity";

const now = new Date("2026-01-01T00:00:00.000Z");

const organization: Organization = {id: 1, name: "local", slug: "local", createdAt: now, updatedAt: now, createdByUserId: null, updatedByUserId: null};

function makeRepositories(projectNames: string[]) {
	const organizationRepository = {create: vi.fn().mockResolvedValue(organization)};
	const user: User = {id: 1, organizationId: organization.id, name: "you", createdAt: now, updatedAt: now, createdByUserId: null, updatedByUserId: null};
	const userRepository = {create: vi.fn().mockResolvedValue(user)};
	const projectRepository = {
		create: vi.fn().mockImplementation(async (value: {name: string}) => {
			const project: Project = {
				id: projectNames.indexOf(value.name) + 1,
				organizationId: organization.id,
				name: value.name,
				slug: value.name,
				createdAt: now,
				updatedAt: now,
				createdByUserId: null,
				updatedByUserId: null,
			};
			return project;
		}),
	};

	return {organizationRepository, userRepository, projectRepository, user};
}

describe("ApplyOrganizationTemplateUseCase", () => {
	it("creates the organization, the user and no project when none is requested", async () => {
		const {organizationRepository, userRepository, projectRepository} = makeRepositories([]);
		const useCase = new ApplyOrganizationTemplateUseCase(
			organizationRepository as any,
			userRepository as any,
			projectRepository as any,
		);

		const result = await useCase.execute({organizationName: "local", userName: "you", projectNames: []});

		expect(organizationRepository.create).toHaveBeenCalledWith({name: "local"});
		expect(userRepository.create).toHaveBeenCalledWith({organizationId: organization.id, name: "you"});
		expect(projectRepository.create).not.toHaveBeenCalled();
		expect(result.organization).toBe(organization);
		expect(result.projects).toEqual([]);
	});

	it("creates every requested project, linked to the created organization", async () => {
		const projectNames = ["website", "mobile"];
		const {organizationRepository, userRepository, projectRepository} = makeRepositories(projectNames);
		const useCase = new ApplyOrganizationTemplateUseCase(
			organizationRepository as any,
			userRepository as any,
			projectRepository as any,
		);

		const result = await useCase.execute({organizationName: "local", userName: "you", projectNames});

		expect(projectRepository.create).toHaveBeenCalledTimes(2);
		expect(projectRepository.create).toHaveBeenNthCalledWith(1, {organizationId: organization.id, name: "website"});
		expect(projectRepository.create).toHaveBeenNthCalledWith(2, {organizationId: organization.id, name: "mobile"});
		expect(result.projects.map((project) => project.name)).toEqual(projectNames);
	});
});
