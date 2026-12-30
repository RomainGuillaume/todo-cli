import {Command, Help} from "commander";
import chalk from "chalk";

const sectionTitle = (text: string): string => chalk.bold.cyan(text);
const commandName = (text: string): string => chalk.green(text);
const optionFlags = (text: string): string => chalk.yellow(text);
const argumentName = (text: string): string => chalk.yellow(text);
const itemDescription = (text: string): string => chalk.white(text);

const ITEM_INDENT_WIDTH = 2;
const ITEM_SEPARATOR_WIDTH = 2;

/**
 * Formats a single term/description pair (an option, an argument, or a
 * subcommand), coloring the term and wrapping the description the same
 * way Commander's default help does, but with the term and description
 * colored differently (Phase 33).
 * @param term - The term to display (e.g. `--format <format>`, `<id>`, `cat|show`).
 * @param description - The term's description, or an empty string.
 * @param termWidth - The padding width shared by every term in the list, from `helper.padWidth`.
 * @param helpWidth - The overall help width to wrap long descriptions to.
 * @param helper - Commander's help helper, used to wrap long descriptions.
 * @param colorTerm - The color to apply to the term.
 * @returns The formatted, colored line(s) for this item.
 */
function formatItem(
    term: string,
    description: string,
    termWidth: number,
    helpWidth: number,
    helper: Help,
    colorTerm: (text: string) => string,
): string {
    if (!description) {
        return colorTerm(term);
    }

    const fullText = `${term.padEnd(termWidth + ITEM_SEPARATOR_WIDTH)}${description}`;
    const wrapped = helper.wrap(fullText, helpWidth - ITEM_INDENT_WIDTH, termWidth + ITEM_SEPARATOR_WIDTH);
    const lines = wrapped.split("\n");

    lines[0] = colorTerm(term) + itemDescription(lines[0].slice(term.length));
    for (let index = 1; index < lines.length; index += 1) {
        lines[index] = itemDescription(lines[index]);
    }

    return lines.join("\n");
}

/**
 * Indents a list of already-formatted items for display under a section
 * title, same indentation as Commander's default help.
 * @param items - The formatted items to indent.
 * @returns The indented block, ready to print under a section title.
 */
function formatList(items: string[]): string {
    return items.join("\n").replace(/^/gm, " ".repeat(ITEM_INDENT_WIDTH));
}

/**
 * Styled replacement for Commander's default `Help.formatHelp`: colored
 * section titles (`Usage:`, `Arguments:`, `Options:`, `Commands:`) and
 * colored term names, with a blank line between sections (Phase 33).
 * Structurally the same sections, in the same order, as Commander's
 * default — only the styling changes, so arguments/options are always
 * shown exactly as before.
 * @param cmd - The command whose help is being rendered.
 * @param helper - Commander's help helper for that command.
 * @returns The full, styled help text.
 */
function formatHelp(cmd: Command, helper: Help): string {
    const termWidth = helper.padWidth(cmd, helper);
    const helpWidth = helper.helpWidth ?? 80;

    let output = [`${sectionTitle("Usage:")} ${helper.commandUsage(cmd)}`, ""];

    const description = helper.commandDescription(cmd);
    if (description.length > 0) {
        output = output.concat([helper.wrap(description, helpWidth, 0), ""]);
    }

    const argumentList = helper.visibleArguments(cmd).map(argument => formatItem(
        helper.argumentTerm(argument),
        helper.argumentDescription(argument),
        termWidth,
        helpWidth,
        helper,
        argumentName,
    ));
    if (argumentList.length > 0) {
        output = output.concat([sectionTitle("Arguments:"), formatList(argumentList), ""]);
    }

    const optionList = helper.visibleOptions(cmd).map(option => formatItem(
        helper.optionTerm(option),
        helper.optionDescription(option),
        termWidth,
        helpWidth,
        helper,
        optionFlags,
    ));
    if (optionList.length > 0) {
        output = output.concat([sectionTitle("Options:"), formatList(optionList), ""]);
    }

    const commandList = helper.visibleCommands(cmd).map(subcommand => formatItem(
        helper.subcommandTerm(subcommand),
        helper.subcommandDescription(subcommand),
        termWidth,
        helpWidth,
        helper,
        commandName,
    ));
    if (commandList.length > 0) {
        output = output.concat([sectionTitle("Commands:"), formatList(commandList), ""]);
    }

    return output.join("\n");
}

/**
 * Creates a Commander command pre-configured with the CLI's shared, styled
 * help (Phase 33). Every command in this CLI — the root program, every
 * command group, and every leaf command — must be created through this
 * factory instead of `new Command()`, so the styling applies uniformly
 * everywhere without being configured command by command.
 * @param name - The command's name, same as `new Command(name)`.
 * @returns A new `Command`, with the shared help styling already configured.
 */
export function createCommand(name?: string): Command {
    return new Command(name).configureHelp({formatHelp});
}
