import chalk from "chalk";
import {createCommand} from "../../utils/command-factory.js";
import {Logger} from "../../../../infrastructure/adapters/logger/logger.js";
import {CliActingUserAdapter} from "../../../../infrastructure/adapters/acting-user/cli-acting-user.adapter.js";
import {DbContext} from "../../../../infrastructure/databases/db-context.js";
import {TicketRepository} from "../../../../infrastructure/databases/sqlite/repositories/ticket.repository.js";

type Ends = {
    ticketRepository: TicketRepository;
    parentId: number;
    relatedId: number;
};

/**
 * Checks that both ids are numeric and designate existing tickets, printing
 * an error (and setting the exit code) otherwise.
 * @param ticketId - Identifier of the ticket carrying the relation.
 * @param relatedTicketId - Identifier of the related ticket.
 * @returns The repository and parsed ids, or `null` on error.
 */
async function resolveEnds(ticketId: string, relatedTicketId: string): Promise<Ends | null> {
    for (const id of [ticketId, relatedTicketId]) {
        if (!/^\d+$/.test(id.trim())) {
            console.error(chalk.red(`Error: "${id}" is not a valid ticket id`));
            process.exitCode = 1;
            return null;
        }
    }

    const ticketRepository = new TicketRepository(new Logger("repository"), DbContext.get(), new CliActingUserAdapter());

    for (const id of [ticketId, relatedTicketId]) {
        if (!await ticketRepository.findOne(Number(id))) {
            console.error(chalk.red(`Error: no ticket found with id "${id}"`));
            process.exitCode = 1;
            return null;
        }
    }

    return {ticketRepository, parentId: Number(ticketId), relatedId: Number(relatedTicketId)};
}

const addTicketRelationCommand = createCommand()
    .name("add")
    .description("Links a ticket to another one under a relation name (for example \"blocks\")")
    .argument("<ticketId>", "Identifier of the ticket carrying the relation")
    .argument("<relationName>", "Name of the relation")
    .argument("<relatedTicketId>", "Identifier of the related ticket")
    .action(async (ticketId: string, relationName: string, relatedTicketId: string) => {
        const ends = await resolveEnds(ticketId, relatedTicketId);

        if (!ends) {
            return;
        }

        const existing = await ends.ticketRepository.listRelations(ends.parentId);

        if (existing.some(relation => relation.relationName === relationName && relation.ticket.id === ends.relatedId)) {
            console.error(chalk.red(`Error: ticket #${ends.parentId} already has relation "${relationName}" with ticket #${ends.relatedId}`));
            process.exitCode = 1;
            return;
        }

        await ends.ticketRepository.addRelation(ends.parentId, ends.relatedId, relationName);

        console.log(chalk.cyan(`✔ - Relation "${relationName}" added from ticket #${ends.parentId} to ticket #${ends.relatedId}`));
    });

const removeTicketRelationCommand = createCommand()
    .name("rm")
    .aliases(["delete", "erase"])
    .description("Removes a relation between two tickets")
    .argument("<ticketId>", "Identifier of the ticket carrying the relation")
    .argument("<relationName>", "Name of the relation")
    .argument("<relatedTicketId>", "Identifier of the related ticket")
    .action(async (ticketId: string, relationName: string, relatedTicketId: string) => {
        const ends = await resolveEnds(ticketId, relatedTicketId);

        if (!ends) {
            return;
        }

        const existing = await ends.ticketRepository.listRelations(ends.parentId);

        if (!existing.some(relation => relation.relationName === relationName && relation.ticket.id === ends.relatedId)) {
            console.error(chalk.red(`Error: ticket #${ends.parentId} has no relation "${relationName}" with ticket #${ends.relatedId}`));
            process.exitCode = 1;
            return;
        }

        await ends.ticketRepository.removeRelation(ends.parentId, ends.relatedId, relationName);

        console.log(chalk.cyan(`✔ - Relation "${relationName}" removed from ticket #${ends.parentId} to ticket #${ends.relatedId}`));
    });

export const ticketRelationCommand = createCommand()
    .name("relation")
    .description("Adds or removes a relation between two existing tickets")
    .addCommand(addTicketRelationCommand)
    .addCommand(removeTicketRelationCommand);
