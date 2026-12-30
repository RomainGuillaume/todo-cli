import chalk from "chalk";
import {createCommand} from "../../utils/command-factory.js";
import {Logger} from "../../../../infrastructure/adapters/logger/logger.js";
import {CliActingUserAdapter} from "../../../../infrastructure/adapters/acting-user/cli-acting-user.adapter.js";
import {DbContext} from "../../../../infrastructure/databases/db-context.js";
import {TicketRepository} from "../../../../infrastructure/databases/sqlite/repositories/ticket.repository.js";
import {TicketFieldRepository} from "../../../../infrastructure/databases/sqlite/repositories/ticket-field.repository.js";
import {UpdateTicketUseCase} from "../../../../application/use-cases/ticket/update-ticket.use-case.js";
import type {Ticket} from "../../../../core/entities/ticket/ticket.entity.js";
import type {TicketField} from "../../../../core/entities/ticket-field/ticket-field.entity.js";
import {parseFieldValue} from "../../utils/parse-field-value.js";

type Target = {
    ticket: Ticket;
    declaredFields: TicketField[];
    updateTicket: UpdateTicketUseCase;
};

/**
 * Loads the ticket targeted by `tea field ...` along with the fields declared
 * for its type, printing an error (and setting the exit code) when the id is
 * not a ticket.
 * @param id - The ticket identifier received on the command line.
 * @returns The ticket, its type's declared fields and the update use-case, or `null` on error.
 */
async function resolveTarget(id: string): Promise<Target | null> {
    if (!/^\d+$/.test(id.trim())) {
        console.error(chalk.red(`Error: "${id}" is not a valid ticket id`));
        process.exitCode = 1;
        return null;
    }

    const db = DbContext.get();
    const ticketRepository = new TicketRepository(new Logger("repository"), db, new CliActingUserAdapter());
    const ticketFieldRepository = new TicketFieldRepository(new Logger("repository"), db);
    const ticket = await ticketRepository.findOne(Number(id));

    if (!ticket) {
        console.error(chalk.red(`Error: no ticket found with id "${id}"`));
        process.exitCode = 1;
        return null;
    }

    const {data: allFields} = await ticketFieldRepository.find();

    return {
        ticket,
        declaredFields: allFields.filter(field => field.ticketTypeId === ticket.ticketTypeId),
        updateTicket: new UpdateTicketUseCase(ticketRepository, ticketFieldRepository),
    };
}

/**
 * Builds the message listing the fields a ticket's type declares, used to
 * help the user when a field name is unknown.
 * @param declaredFields - The fields declared for the ticket's type.
 * @returns A short sentence listing the available names.
 */
function describeDeclaredFields(declaredFields: TicketField[]): string {
    return declaredFields.length > 0
        ? `declared fields: ${declaredFields.map(field => field.name).join(", ")}`
        : "this type declares no field";
}

const addTicketFieldValueCommand = createCommand()
    .name("add")
    .aliases(["set"])
    .description("Sets the value of one field of an existing ticket (converted according to the field's type)")
    .argument("<ticketId>", "Identifier of the ticket")
    .argument("<fieldName>", "Name (stored key) of a field declared on the ticket's type")
    .argument("<value>", "Value of the field")
    .action(async (ticketId: string, fieldName: string, value: string) => {
        const target = await resolveTarget(ticketId);

        if (!target) {
            return;
        }

        const {ticket, declaredFields, updateTicket} = target;
        const field = declaredFields.find(candidate => candidate.name === fieldName);

        if (!field) {
            console.error(chalk.red(`Error: ticket #${ticket.id} has no field "${fieldName}" (${describeDeclaredFields(declaredFields)})`));
            process.exitCode = 1;
            return;
        }

        const parsed = parseFieldValue(value, field.type);

        if ("error" in parsed) {
            console.error(chalk.red(`Error: field "${field.name}": ${parsed.error}`));
            process.exitCode = 1;
            return;
        }

        const updated = await updateTicket.execute(ticket.id, {fields: {...ticket.fields, [field.name]: parsed.value}});

        console.log(chalk.cyan(`✔ - Field "${field.name}" set on ticket #${updated.id}${updated.broken ? chalk.yellow(" (ticket is broken)") : ""}`));
    });

const removeTicketFieldValueCommand = createCommand()
    .name("rm")
    .aliases(["delete", "erase"])
    .description("Removes the value of one field of an existing ticket (may leave it broken if the field is required)")
    .argument("<ticketId>", "Identifier of the ticket")
    .argument("<fieldName>", "Name (stored key) of the field")
    .action(async (ticketId: string, fieldName: string) => {
        const target = await resolveTarget(ticketId);

        if (!target) {
            return;
        }

        const {ticket, declaredFields, updateTicket} = target;
        const declared = declaredFields.some(candidate => candidate.name === fieldName);
        const hasValue = Object.prototype.hasOwnProperty.call(ticket.fields, fieldName);

        if (!declared && !hasValue) {
            console.error(chalk.red(`Error: ticket #${ticket.id} has no field "${fieldName}" (${describeDeclaredFields(declaredFields)})`));
            process.exitCode = 1;
            return;
        }

        if (!hasValue) {
            console.error(chalk.red(`Error: field "${fieldName}" has no value on ticket #${ticket.id}`));
            process.exitCode = 1;
            return;
        }

        const {[fieldName]: _removed, ...remaining} = ticket.fields;
        const updated = await updateTicket.execute(ticket.id, {fields: remaining});

        console.log(chalk.cyan(`✔ - Field "${fieldName}" removed from ticket #${updated.id}${updated.broken ? chalk.yellow(" (ticket is broken)") : ""}`));
    });

export const ticketFieldValueCommand = createCommand()
    .name("field")
    .description("Sets or removes one field of an existing ticket")
    .addCommand(addTicketFieldValueCommand)
    .addCommand(removeTicketFieldValueCommand);
