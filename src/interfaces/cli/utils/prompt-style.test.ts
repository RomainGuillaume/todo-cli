import {describe, expect, it} from "vitest";
import chalk from "chalk";
import {grayHint} from "./prompt-style.js";

describe("grayHint", () => {
	it("keeps the hint text unchanged once ANSI codes are stripped", () => {
		// eslint-disable-next-line no-control-regex
		expect(grayHint("(optional)").replace(/\u001B\[[0-9;]*m/g, "")).toBe("(optional)");
	});

	it("colors the hint in gray when colors are enabled", () => {
		const previous = chalk.level;
		chalk.level = 1;

		try {
			expect(grayHint("(optional)")).toBe(chalk.gray("(optional)"));
			expect(grayHint("(optional)")).not.toBe("(optional)");
		} finally {
			chalk.level = previous;
		}
	});
});
