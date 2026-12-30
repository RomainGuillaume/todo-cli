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
			// ESC[90m = bright black (gray), ESC[39m = default foreground color.
			expect(grayHint("(optional)")).toBe("\u001B[90m(optional)\u001B[39m");
		} finally {
			chalk.level = previous;
		}
	});
});
