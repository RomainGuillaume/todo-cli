import {Command} from "commander";
import {select, input, confirm} from "@inquirer/prompts";
import chalk from "chalk";
import {Logger} from "../../../../infrastructure/adapters/logger/logger.js";
import {DbContext} from "../../../../infrastructure/databases/db-context.js";
import {TicketTypeRepository} from "../../../../infrastructure/databases/sqlite/repositories/ticket-type.repository.js";
import {
    TicketFieldRepository
} from "../../../../infrastructure/databases/sqlite/repositories/ticket-field.repository.js";
import {TicketTypeColorEnum} from "../../../../core/entities/ticket-type/ticket-type-color.enum.js";
import type {CreateTicketField} from "../../../../core/entities/ticket-field/create/create-ticket-field.entity.js";
import {TicketFieldTypeEnum} from "../../../../core/entities/ticket-field/ticket-field-type.enum.js";

export const createTicketTypeCommand = new Command()
    .name("add")
    .description("Crée un type de ticket avec ses champs")
    .action(async () => {
        const db = DbContext.get();

        const name = (await input({
            message: "What's the type name?",
            validate: value => value.trim().length > 0 || "A name is required",
        })).trim();

        const colorKeys = Object.keys(TicketTypeColorEnum) as (keyof typeof TicketTypeColorEnum)[];
        const color = await select({
            message: "Select the type's color",
            choices: colorKeys.map((k) => ({name: k, value: TicketTypeColorEnum[k]})),
        });

        const createTicketFields: CreateTicketField[] = [];

        while (true) {
            console.log(chalk.italic.gray("(Add fields to your new type)"));

            const label: string = await input({
                message: "What's the field name? (Return empty to stop here)",
            });

            if (!label || label.trim() === "") {
                break;
            }

            const required: boolean = await confirm({
                message: "Is it required?",
                default: true,
            });

            const typeKeys = Object.keys(TicketFieldTypeEnum)
                .filter((k) => Number.isNaN(Number(k)))
                .map((k) => ({name: k, value: TicketFieldTypeEnum[k as keyof typeof TicketFieldTypeEnum]}));

            const fieldType: number = await select({
                message: "Select the field type",
                choices: typeKeys,
            });

            createTicketFields.push({
                type: fieldType,
                label,
                required,
                content: {_value: null},
                ticketTypeId: null,
            });
        }

        await db.getClient().transaction(async trx => {
            const transactionDb = {getClient: () => trx};
            const logger = new Logger("repository");
            const types = new TicketTypeRepository(logger, transactionDb);
            const fields = new TicketFieldRepository(logger, transactionDb);
            const parent = await types.create({name, color});
            for (const value of createTicketFields) {
                await fields.create({...value, ticketTypeId: parent.id});
            }
        });
        console.log(chalk.cyan(`✔ - Ticket type "${name}" saved`));
    });

export const ticketTypeCommand = new Command()
    .name("type")
    .description("Gère les types de tickets")
    .arguments("[name:string]")
    .action(async () => {
        const db = DbContext.get();

        const ticketTypeRepository = new TicketTypeRepository(new Logger("repository"), db);

        const response = await ticketTypeRepository.find();

        console.log(response.data);
    })
    .addCommand(createTicketTypeCommand);
