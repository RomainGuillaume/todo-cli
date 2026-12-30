import {describe, expect, it, vi} from "vitest";
import {UpdateTicketUseCase} from "./update-ticket.use-case";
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
};

function makeRepository(): TicketRepositoryPort {
	return {
		get: vi.fn(),
		find: vi.fn(),
		create: vi.fn(),
		update: vi.fn().mockResolvedValue(baseTicket),
		delete: vi.fn(),
		addChild: vi.fn().mockResolvedValue(undefined),
		removeChild: vi.fn(),
		listChildren: vi.fn(),
	};
}

describe("UpdateTicketUseCase", () => {
	it("updates a ticket without attaching any child when none is given", async () => {
		const repository = makeRepository();
		const useCase = new UpdateTicketUseCase(repository);

		const result = await useCase.execute(1, {title: "New title"});

		expect(result).toBe(baseTicket);
		expect(repository.addChild).not.toHaveBeenCalled();
	});

	it("additively attaches every declared child after the update", async () => {
		const repository = makeRepository();
		const useCase = new UpdateTicketUseCase(repository);

		await useCase.execute(1, {children: [{relationName: "blocks", childTicketId: 2}]});

		expect(repository.addChild).toHaveBeenCalledWith(baseTicket.id, 2, "blocks");
	});
});
