import {existsSync} from "node:fs";
import {readFile} from "node:fs/promises";
import {extname, resolve} from "node:path";
import chalk from "chalk";
import type {z} from "zod";
import {markdownTableToObject, MarkdownTableError} from "./markdown-table.js";

/**
 * Raised when an input argument cannot be resolved to a valid payload, with
 * a message detailing every mode that was attempted and why it failed
 * (ADR-0006 point 2).
 */
export class InputResolutionError extends Error {
}

export type ResolveInputMode = "create" | "update";

export type ResolvedInput<T> =
	| {mode: "interactive"}
	| {mode: "json"; data: T}
	| {mode: "file"; data: T; filePath: string};

/**
 * Formats a Zod validation error into a single, detailed, human-readable
 * message listing every field in cause.
 * @param error - The Zod error to format.
 * @returns A semicolon-separated list of `path: message`.
 */
function formatZodError(error: z.ZodError): string {
	return error.issues.map(issue => `${issue.path.join(".") || "(root)"}: ${issue.message}`).join("; ");
}

/**
 * Validates already-parsed data against the model's input schema, enforcing
 * that update payloads provide at least one field (ADR-0006 point 2).
 * @param schema - The Zod input schema to validate against.
 * @param data - The parsed JSON/Markdown payload.
 * @param mode - Whether this is a "create" or "update" payload.
 * @param source - Human-readable description of where the payload came from, for errors.
 * @returns The validated, typed data.
 */
function validate<T>(schema: z.ZodType<T>, data: unknown, mode: ResolveInputMode, source: string): T {
	const result = schema.safeParse(data);

	if (!result.success) {
		throw new InputResolutionError(`Invalid ${source}: ${formatZodError(result.error)}`);
	}

	if (mode === "update" && (typeof result.data !== "object" || result.data === null || Object.keys(result.data as object).length === 0)) {
		throw new InputResolutionError(`Invalid ${source}: at least one field must be provided for an update`);
	}

	return result.data;
}

/**
 * Resolves the generic "format d'input" argument of a mutation command
 * (ADR-0006): interactive (no argument), inline JSON, or a JSON/Markdown
 * file, validated against the model's input schema in every case.
 *
 * Resolution order: no argument → interactive; valid JSON → JSON mode;
 * otherwise an existing file path → file mode (`.json`/`.md`/`.markdown`);
 * otherwise a detailed error explaining why neither JSON parsing nor file
 * lookup succeeded.
 * @param arg - The optional trailing argument passed to the command.
 * @param schema - The model's Zod input schema (create or update) to validate against.
 * @param mode - Whether `arg` is expected to be a "create" or "update" payload.
 * @returns The resolution outcome: interactive (caller must prompt), or validated data.
 */
export async function resolveInput<T>(
	arg: string | undefined,
	schema: z.ZodType<T>,
	mode: ResolveInputMode = "create",
): Promise<ResolvedInput<T>> {
	if (arg === undefined) {
		return {mode: "interactive"};
	}

	let jsonParseError: string;
	try {
		const parsed: unknown = JSON.parse(arg);
		const data = validate(schema, parsed, mode, "JSON argument");
		return {mode: "json", data};
	} catch (error) {
		if (error instanceof InputResolutionError) {
			throw error;
		}
		jsonParseError = error instanceof Error ? error.message : String(error);
	}

	const filePath = resolve(arg);

	if (!existsSync(filePath)) {
		throw new InputResolutionError(
			`"${arg}" is neither valid JSON (${jsonParseError}) nor an existing file (tried "${filePath}")`,
		);
	}

	const extension = extname(filePath).toLowerCase();

	if (extension === ".json") {
		const raw = await readFile(filePath, "utf-8");
		let parsed: unknown;
		try {
			parsed = JSON.parse(raw);
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			throw new InputResolutionError(`File "${filePath}" is not valid JSON: ${message}`);
		}
		const data = validate(schema, parsed, mode, `JSON file "${filePath}"`);
		return {mode: "file", data, filePath};
	}

	if (extension === ".md" || extension === ".markdown") {
		const raw = await readFile(filePath, "utf-8");
		let parsed: unknown;
		try {
			parsed = markdownTableToObject(raw, schema as unknown as z.ZodObject<z.ZodRawShape>);
		} catch (error) {
			const message = error instanceof MarkdownTableError || error instanceof Error ? error.message : String(error);
			throw new InputResolutionError(`File "${filePath}" is not a valid Markdown table: ${message}`);
		}
		const data = validate(schema, parsed, mode, `Markdown file "${filePath}"`);
		return {mode: "file", data, filePath};
	}

	throw new InputResolutionError(
		`File "${filePath}" has an unsupported extension "${extension}" (expected .json, .md or .markdown)`,
	);
}

/**
 * CLI-friendly wrapper around {@link resolveInput}: prints a detailed,
 * red error message and sets `process.exitCode = 1` instead of throwing,
 * so every mutation command can handle resolution failures the same way.
 * @param arg - The optional trailing argument passed to the command.
 * @param schema - The model's Zod input schema (create or update) to validate against.
 * @param mode - Whether `arg` is expected to be a "create" or "update" payload.
 * @returns The resolution outcome, or `null` if it failed (already reported to the user).
 */
export async function resolveInputOrPrintError<T>(
	arg: string | undefined,
	schema: z.ZodType<T>,
	mode: ResolveInputMode = "create",
): Promise<ResolvedInput<T> | null> {
	try {
		return await resolveInput(arg, schema, mode);
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		console.error(chalk.red(`Error: ${message}`));
		process.exitCode = 1;
		return null;
	}
}
