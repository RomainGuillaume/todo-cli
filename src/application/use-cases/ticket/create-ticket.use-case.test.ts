import {describe, expect, it, vi} from "vitest";
import {CreateTicketUseCase} from "./create-ticket.use-case";
import type {TicketRepositoryPort} from "../../../core/ports/repositories/ticket.repository.port";
import type {Ticket} from "../../../core/entities/ticket/ticket.entity";

const baseTicket: Ticket = {
	id: 1,
	projectId: 1,
	ticketTypeId: 1,
	statusId: 1,
	title: "Fix it",
	content: "",
	fields: {},
	createdAt: new Date(),
	updatedAt: new Date(),
	createdByUserId: null,
	updatedByUserId: null,
};

function makeRepository(): TicketRepositoryPort {
	return {
		get: vi.fn(),
		find: vi.fn(),
		create: vi.fn().mockResolvedValue(baseTicket),
		update: vi.fn(),
		delete: vi.fn(),
		addRelation: vi.fn().mockResolvedValue(undefined),
		removeRelation: vi.fn(),
		listRelations: vi.fn(),
	};
}

describe("CreateTicketUseCase", () => {
	it("creates a ticket without attaching any relation when none is given", async () => {
		const repository = makeRepository();
		const useCase = new CreateTicketUseCase(repository);

		const result = await useCase.execute({projectId: 1, ticketTypeId: 1, statusId: 1, title: "Fix it"});

		expect(result).toBe(baseTicket);
		expect(repository.addRelation).not.toHaveBeenCalled();
	});

	it("attaches every declared relation after creation", async () => {
		const repository = makeRepository();
		const useCase = new CreateTicketUseCase(repository);

		await useCase.execute({
			projectId: 1, ticketTypeId: 1, statusId: 1, title: "Fix it",
			relations: [{relationName: "blocks", childTicketId: 2}, {relationName: "blocks", childTicketId: 3}],
		});

		expect(repository.addRelation).toHaveBeenNthCalledWith(1, baseTicket.id, 2, "blocks");
		expect(repository.addRelation).toHaveBeenNthCalledWith(2, baseTicket.id, 3, "blocks");
	});
});
