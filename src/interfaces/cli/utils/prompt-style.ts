import chalk from "chalk";

/**
 * Styles the parenthesized hint of an interactive prompt message in gray, to
 * tell it apart from the main text of the question (Phase 52).
 * @param text - The hint, parentheses included, e.g. `(optional)`.
 * @returns The hint colored in gray.
 */
export function grayHint(text: string): string {
	return chalk.gray(text);
}
