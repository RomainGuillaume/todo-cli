import {describe, it, expect, beforeAll, afterAll} from "vitest";
import {Command} from "commander";
import chalk from "chalk";
import {createCommand} from "./command-factory.js";

function buildSample(factory: (name?: string) => Command): Command {
    const sub = factory("cat")
        .description("Shows a thing's details")
        .argument("<id>", "Identifier of the thing")
        .option("--format <format>", "Output format");

    return factory("thing")
        .description("Manages things")
        .addCommand(sub);
}

describe("createCommand", () => {
    const originalLevel = chalk.level;

    beforeAll(() => {
        chalk.level = 3;
    });

    afterAll(() => {
        chalk.level = originalLevel;
    });

    it("behaves like a regular Commander command (name, description, arguments, options)", () => {
        const program = buildSample(createCommand);
        const sub = program.commands[0];

        expect(program.name()).toBe("thing");
        expect(sub.name()).toBe("cat");
        expect(sub.description()).toBe("Shows a thing's details");
    });

    it("renders help differently from a plain, unconfigured Command", () => {
        const styled = buildSample(createCommand).commands[0].helpInformation();
        const plain = buildSample((name) => new Command(name)).commands[0].helpInformation();

        expect(styled).not.toBe(plain);
    });

    it("colors section titles and terms with ANSI escape codes", () => {
        // eslint-disable-next-line no-control-regex
        const ansiEscape = /\u001b\[\d+m/;
        const help = buildSample(createCommand).commands[0].helpInformation();

        expect(help).toMatch(ansiEscape);
    });

    it("still shows the usage, arguments, options and their descriptions", () => {
        const help = buildSample(createCommand).commands[0].helpInformation();

        expect(help).toContain("Usage:");
        expect(help).toContain("<id>");
        expect(help).toContain("Identifier of the thing");
        expect(help).toContain("--format");
        expect(help).toContain("Output format");
    });

    it("lists subcommands with their description in the parent's help", () => {
        const help = buildSample(createCommand).helpInformation();

        expect(help).toContain("Commands:");
        expect(help).toContain("cat");
        expect(help).toContain("Shows a thing's details");
    });

    it("keeps a blank line between sections", () => {
        const help = buildSample(createCommand).commands[0].helpInformation();

        expect(help).toContain("\n\n");
    });
});
