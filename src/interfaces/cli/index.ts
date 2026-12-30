import type {Command} from "commander";
import pkg from "../../../package.json" with {type: "json"};
import {createCommand} from "./utils/command-factory.js";
import {versionCommand} from "./commands/version/version.command";
import {ticketTypeCommand} from "./commands/ticket-type/ticket-type.command";
import {organizationCommand} from "./commands/organization/organization.command";
import {projectCommand} from "./commands/project/project.command";
import {userCommand} from "./commands/user/user.command";
import {statusCommand} from "./commands/status/status.command";
import {
    createTicketCommand,
    listTicketCommand,
    showTicketCommand,
    updateTicketCommand,
    exportTicketCommand,
    applyTicketCommand,
} from "./commands/ticket/ticket.command";
import {ticketFieldValueCommand} from "./commands/ticket-field-value/ticket-field-value.command";
import {ticketRelationCommand} from "./commands/ticket-relation/ticket-relation.command";
import {configCommand} from "./commands/config/config.command";
import {initCommand} from "./commands/init/init.command.js";
import {installDbReadyHook} from "./hooks/db-ready.hook.js";
import {withoutDatabase} from "./utils/database-aware.js";
import {DbContext} from "../../infrastructure/databases/db-context.js";

/**
 * Builds, configures, and parses the CLI program.
 * @returns The parsed Commander program.
 */
export const initializeCli = async (): Promise<Command> => {
    const program = createCommand()
        .name("tea")
        .version(pkg.version)
        .description(pkg.description)
        .addCommand(ticketTypeCommand)
        .addCommand(organizationCommand)
        .addCommand(projectCommand)
        .addCommand(userCommand)
        .addCommand(statusCommand)
        .addCommand(createTicketCommand)
        .addCommand(listTicketCommand)
        .addCommand(showTicketCommand)
        .addCommand(updateTicketCommand)
        .addCommand(exportTicketCommand)
        .addCommand(applyTicketCommand)
        .addCommand(ticketFieldValueCommand)
        .addCommand(ticketRelationCommand)
        .addCommand(withoutDatabase(versionCommand))
        .addCommand(configCommand)
        .addCommand(initCommand);

    installDbReadyHook(program);
    try {
        await program.parseAsync(process.argv);
    } finally {
        await DbContext.clear();
    }

    return program;
};
