import {describe, expect, it, afterEach, vi} from "vitest";
import {mkdtempSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {z} from "zod";
import {resolveInput, resolveInputOrPrintError, InputResolutionError} from "./resolve-input";

const schema = z.object({
	name: z.string().min(1),
	organizationSlug: z.string().optional(),
});

const updateSchema = z.object({
	name: z.string().min(1).optional(),
	organizationSlug: z.string().optional(),
});

let dir: string;
afterEach(() => {
	if (dir) {
		rmSync(dir, {recursive: true, force: true});
	}
});

describe("resolveInput", () => {
	it("returns interactive mode when no argument is given", async () => {
		await expect(resolveInput(undefined, schema)).resolves.toEqual({mode: "interactive"});
	});

	it("validates an inline JSON argument", async () => {
		const result = await resolveInput('{"name":"Acme"}', schema);

		expect(result).toEqual({mode: "json", data: {name: "Acme"}});
	});

	it("rejects valid JSON that does not match the schema, detailing the fields", async () => {
		await expect(resolveInput("{}", schema)).rejects.toThrow(/name/);
	});

	it("rejects an update payload with no field at all", async () => {
		await expect(resolveInput("{}", updateSchema, "update")).rejects.toThrow(/at least one field/);
	});

	it("accepts a partial update payload with at least one field", async () => {
		const result = await resolveInput('{"name":"Acme"}', updateSchema, "update");

		expect(result).toEqual({mode: "json", data: {name: "Acme"}});
	});

	it("reads and validates an existing JSON file", async () => {
		dir = mkdtempSync(join(tmpdir(), "resolve-input-"));
		const filePath = join(dir, "input.json");
		writeFileSync(filePath, JSON.stringify({name: "Acme"}), "utf-8");

		const result = await resolveInput(filePath, schema);

		expect(result).toEqual({mode: "file", data: {name: "Acme"}, filePath});
	});

	it("reads and validates an existing Markdown file", async () => {
		dir = mkdtempSync(join(tmpdir(), "resolve-input-"));
		const filePath = join(dir, "input.md");
		writeFileSync(filePath, "| name | organizationSlug |\n|---|---|\n| Acme | acme |", "utf-8");

		const result = await resolveInput(filePath, schema);

		expect(result).toEqual({mode: "file", data: {name: "Acme", organizationSlug: "acme"}, filePath});
	});

	it("rejects a file with an unsupported extension", async () => {
		dir = mkdtempSync(join(tmpdir(), "resolve-input-"));
		const filePath = join(dir, "input.txt");
		writeFileSync(filePath, "name: Acme", "utf-8");

		await expect(resolveInput(filePath, schema)).rejects.toThrow(/unsupported extension/);
	});

	it("rejects an argument that is neither valid JSON nor an existing file, mentioning both attempts", async () => {
		await expect(resolveInput("not-json-and-not-a-file.json", schema)).rejects.toThrow(InputResolutionError);
		await expect(resolveInput("not-json-and-not-a-file.json", schema)).rejects.toThrow(/neither valid JSON/);
		await expect(resolveInput("not-json-and-not-a-file.json", schema)).rejects.toThrow(/existing file/);
	});
});

describe("resolveInputOrPrintError", () => {
	it("returns the resolution outcome on success", async () => {
		const result = await resolveInputOrPrintError('{"name":"Acme"}', schema);

		expect(result).toEqual({mode: "json", data: {name: "Acme"}});
	});

	it("prints a detailed error and returns null on failure, without throwing", async () => {
		const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		const previousExitCode = process.exitCode;

		const result = await resolveInputOrPrintError("{}", schema);

		expect(result).toBeNull();
		expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining("name"));
		expect(process.exitCode).toBe(1);

		errorSpy.mockRestore();
		process.exitCode = previousExitCode;
	});
});
