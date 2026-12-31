import {existsSync} from "node:fs";
import {readFile} from "node:fs/promises";
import {extname, resolve as resolvePath} from "node:path";
import {createCommand} from "../../utils/command-factory.js";
import {input} from "@inquirer/prompts";
import chalk from "chalk";
import {Logger} from "../../../../infrastructure/adapters/logger/logger.js";
import {DbContext} from "../../../../infrastructure/databases/db-context.js";
import {OrganizationRepository} from "../../../../infrastructure/databases/sqlite/repositories/organization.repository.js";
import {ProjectRepository} from "../../../../infrastructure/databases/sqlite/repositories/project.repository.js";
import {CreateOrganizationUseCase} from "../../../../application/use-cases/organization/create-organization.use-case.js";
import type {Organization} from "../../../../core/entities/organization/organization.entity.js";
import {formatRows, writeOutput, renderForDisplay, resolveOutputFormat, type OutputFormat} from "../../utils/output-formatter.js";
import {parseFilterOption} from "../../utils/filter-parser.js";
import {applyFilters} from "../../utils/apply-filters.js";
import {resolveInputOrPrintError} from "../../utils/resolve-input.js";
import {loadDefaultOutputFormat} from "../../utils/default-output-format.js";
import {markdownTableToObject, MarkdownTableError} from "../../utils/markdown-table.js";
import {createOrganizationInputSchema, updateOrganizationInputSchema} from "../../../../core/entities/organization/organization.input-schema.js";
import {resolveAuditNames, toAuditCells, toAuditJson, AUDIT_DETAIL_COLUMNS, type AuditNames} from "../../utils/audit.js";
import {resolveColumns} from "../../utils/columns.js";
import {UserRepository} from "../../../../infrastructure/databases/sqlite/repositories/user.repository.js";
import {printMutationResult, countFilledFields, countChangedFields} from "../../utils/mutation-result.js";
import {CliActingUserAdapter} from "../../../../infrastructure/adapters/acting-user/cli-acting-user.adapter.js";

const ORGANIZATION_COLUMNS = ["id", "slug", "name", "createdAt", ...AUDIT_DETAIL_COLUMNS];

type ListOptions = {
    format?: OutputFormat;
    json?: boolean;
    md?: boolean;
    output?: string;
    filter?: string;
    columns?: string;
};

/**
 * Projects an organization entity into a flat, displayable row.
 * @param organization - The organization to project.
 * @param audit - Names of the creator and of the last modifier (ADR-0007), empty when unknown.
 * @returns The displayable row.
 */
function toDisplayRow(organization: Organization, audit: AuditNames): Record<string, unknown> {
    return {
        id: organization.id,
        slug: organization.slug,
        name: organization.name,
        createdAt: organization.createdAt.toISOString().slice(0, 10),
        ...toAuditCells(organization, audit),
    };
}

/**
 * Filters, formats and renders a list of organizations, either to the
 * standard output or to a file.
 * @param organizations - The organizations to render.
 * @param auditByOrganization - Creator/last modifier names of each organization, in the same order (ADR-0007).
 * @param options - Rendering options (format, output file, filter).
 * @param columns - The columns to display, in order.
 * @param defaultFormat - Persisted default format, only passed by the listing commands.
 */
async function renderOrganizations(organizations: Organization[], auditByOrganization: AuditNames[], options: ListOptions, columns: string[], defaultFormat?: OutputFormat): Promise<void> {
    const resolved = resolveOutputFormat(options, defaultFormat);

    if (!resolved.ok) {
        console.error(chalk.red(`Error: ${resolved.error}`));
        process.exitCode = 1;
        return;
    }

    let rows = organizations.map((organization, index) => toDisplayRow(organization, auditByOrganization[index]));

    if (options.filter) {
        const parsed = parseFilterOption(options.filter);

        if (!parsed.ok) {
            console.error(chalk.red(`Error: ${parsed.error}`));
            process.exitCode = 1;
            return;
        }

        rows = applyFilters(rows, parsed.filters);
    }

    const content = formatRows(rows, columns, {format: resolved.format});

    if (options.output) {
        await writeOutput(content, options.output);
        console.log(chalk.cyan(`✔ - Output written to ${options.output}`));
        return;
    }

    console.log(renderForDisplay(content, resolved.format));
}

/**
 * Prints an organization's detail, the way `cat` does (Phase 51).
 * @param organization - The organization to display.
 * @param options - Rendering options; none after an `add`/`update`.
 */
async function showOrganizationDetail(organization: Organization, options: Omit<ListOptions, "filter">): Promise<void> {
    const userRepository = new UserRepository(new Logger("repository"), DbContext.get(), new CliActingUserAdapter());

    await renderOrganizations([organization], [await resolveAuditNames(userRepository, organization)], options, ORGANIZATION_COLUMNS);
}

const createOrganizationCommand = createCommand()
    .name("add")
    .description("Creates an organization")
    .argument("[input]", "Inline JSON, or a path to a JSON/Markdown file, used instead of the interactive prompts")
    .action(async (input_: string | undefined) => {
        const db = DbContext.get();
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const createOrganization = new CreateOrganizationUseCase(organizationRepository);

        const resolved = await resolveInputOrPrintError(input_, createOrganizationInputSchema, "create");

        if (resolved === null) {
            return;
        }

        const name = resolved.mode === "interactive"
            ? (await input({
                message: "What's the organization name?",
                validate: value => value.trim().length > 0 || "A name is required",
            })).trim()
            : resolved.data.name;

        const organization = await createOrganization.execute({name});

        await printMutationResult("add", countFilledFields({name}), () => showOrganizationDetail(organization, {}));
    });

const listOrganizationCommand = createCommand()
    .name("ls")
    .aliases(["all", "list"])
    .description("Lists organizations")
    .option("--format <format>", "Output format: table, json, markdown or md")
    .option("--json", "Shorthand for --format json")
    .option("--md", "Shorthand for --format md")
    .option("--output <file>", "Writes the output to a file instead of the standard output")
    .option("--filter <expression>", "Filters rows, e.g. \"name=Acme\"")
    .option("--columns <columns>", "Comma-separated list of columns to display, e.g. \"id,name\"")
    .action(async (options: ListOptions) => {
        const columns = resolveColumns(ORGANIZATION_COLUMNS, options);

        if (!columns.ok) {
            console.error(chalk.red(`Error: ${columns.error}`));
            process.exitCode = 1;
            return;
        }

        const db = DbContext.get();
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const userRepository = new UserRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const {data} = await organizationRepository.find();
        const auditByOrganization = await Promise.all(data.map(organization => resolveAuditNames(userRepository, organization)));

        await renderOrganizations(data, auditByOrganization, options, columns.columns, loadDefaultOutputFormat());
    });

const showOrganizationCommand = createCommand()
    .name("cat")
    .aliases(["show", "detail"])
    .description("Shows an organization's details")
    .argument("<slug>", "Slug of the organization")
    .option("--format <format>", "Output format: table, json, markdown or md")
    .option("--json", "Shorthand for --format json")
    .option("--md", "Shorthand for --format md")
    .option("--output <file>", "Writes the output to a file instead of the standard output")
    .action(async (slug: string, options: Omit<ListOptions, "filter">) => {
        const db = DbContext.get();
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const {data} = await organizationRepository.find();
        const organization = data.find(candidate => candidate.slug === slug);

        if (!organization) {
            console.error(chalk.red(`Error: no organization found with slug "${slug}"`));
            process.exitCode = 1;
            return;
        }

        await showOrganizationDetail(organization, options);
    });

const removeOrganizationCommand = createCommand()
    .name("rm")
    .aliases(["delete", "erase"])
    .description("Removes an organization")
    .argument("<slug>", "Slug of the organization")
    .option("-f, --force", "Removes the organization even if projects are linked to it", false)
    .action(async (slug: string, options: {force: boolean}) => {
        const db = DbContext.get();
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());
        const projectRepository = new ProjectRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const {data: organizations} = await organizationRepository.find();
        const organization = organizations.find(candidate => candidate.slug === slug);

        if (!organization) {
            console.error(chalk.red(`Error: no organization found with slug "${slug}"`));
            process.exitCode = 1;
            return;
        }

        if (!options.force) {
            const {data: projects} = await projectRepository.find();
            const linkedProjects = projects.filter(project => project.organizationId === organization.id);

            if (linkedProjects.length > 0) {
                console.error(
                    chalk.red(
                        `Error: organization "${organization.slug}" has ${linkedProjects.length} linked project(s). Use --force to remove it anyway.`,
                    ),
                );
                process.exitCode = 1;
                return;
            }
        }

        await organizationRepository.delete(organization.id);

        console.log(chalk.cyan(`✔ - Organization "${organization.slug}" removed`));
    });

const ORGANIZATION_INPUT_COLUMNS = Object.keys(updateOrganizationInputSchema.shape);

/**
 * Projects an organization entity into the row shape of
 * `updateOrganizationInputSchema`, for `export`/`apply` round-trips
 * (ADR-0006 point 4): distinct from {@link toDisplayRow}, which is
 * tailored for display, not re-ingestion.
 * @param organization - The organization to project.
 * @returns The displayable row, keyed by the input schema's fields.
 */
function toInputRow(organization: Organization): Record<string, unknown> {
    return {
        slug: organization.slug,
        name: organization.name,
    };
}

const exportOrganizationCommand = createCommand()
    .name("export")
    .description("Exports an organization to JSON or Markdown, to the standard output or a file")
    .argument("<slug>", "Slug of the organization")
    .option("--format <format>", "Output format: json or md (default: md)")
    .option("--json", "Shorthand for --format json")
    .option("--md", "Shorthand for --format md")
    .option("--output <file>", "Writes the output to a file instead of the standard output")
    .action(async (slug: string, options: Omit<ListOptions, "filter">) => {
        const resolved = resolveOutputFormat(options);

        if (!resolved.ok) {
            console.error(chalk.red(`Error: ${resolved.error}`));
            process.exitCode = 1;
            return;
        }

        if (resolved.format !== undefined && resolved.format !== "json" && resolved.format !== "md" && resolved.format !== "markdown") {
            console.error(chalk.red(`Error: export only supports "json" or "md" formats, got "${resolved.format}"`));
            process.exitCode = 1;
            return;
        }

        const format = resolved.format === "json" ? "json" : "md";

        const db = DbContext.get();
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const {data: organizations} = await organizationRepository.find();
        const organization = organizations.find(candidate => candidate.slug === slug);

        if (!organization) {
            console.error(chalk.red(`Error: no organization found with slug "${slug}"`));
            process.exitCode = 1;
            return;
        }

        const row = toInputRow(organization);
        const audit = await resolveAuditNames(new UserRepository(new Logger("repository"), db, new CliActingUserAdapter()), organization);

        const content = format === "json"
            ? JSON.stringify({...row, ...toAuditJson(organization, audit)}, null, 2)
            : formatRows([row], ORGANIZATION_INPUT_COLUMNS, {format: "md"});

        if (options.output) {
            await writeOutput(content, options.output);
            console.log(chalk.cyan(`✔ - Output written to ${options.output}`));
            return;
        }

        console.log(format === "json" ? content : renderForDisplay(content, "md"));
    });

const applyOrganizationCommand = createCommand()
    .name("apply")
    .description("Applies a JSON or Markdown file to an existing organization (never creates one)")
    .argument("<file>", "Path to a JSON or Markdown file")
    .action(async (file: string) => {
        const filePath = resolvePath(file);

        if (!existsSync(filePath)) {
            console.error(chalk.red(`Error: no file found at "${filePath}"`));
            process.exitCode = 1;
            return;
        }

        const extension = extname(filePath).toLowerCase();
        const raw = await readFile(filePath, "utf-8");

        let parsed: unknown;

        if (extension === ".json") {
            try {
                parsed = JSON.parse(raw);
            } catch (error) {
                console.error(chalk.red(`Error: file "${filePath}" is not valid JSON: ${error instanceof Error ? error.message : String(error)}`));
                process.exitCode = 1;
                return;
            }
        } else if (extension === ".md" || extension === ".markdown") {
            try {
                parsed = markdownTableToObject(raw, updateOrganizationInputSchema);
            } catch (error) {
                const message = error instanceof MarkdownTableError || error instanceof Error ? error.message : String(error);
                console.error(chalk.red(`Error: file "${filePath}" is not a valid Markdown table: ${message}`));
                process.exitCode = 1;
                return;
            }
        } else {
            console.error(chalk.red(`Error: file "${filePath}" has an unsupported extension "${extension}" (expected .json, .md or .markdown)`));
            process.exitCode = 1;
            return;
        }

        const result = updateOrganizationInputSchema.safeParse(parsed);

        if (!result.success) {
            console.error(chalk.red(`Error: invalid file "${filePath}": ${result.error.issues.map(issue => `${issue.path.join(".") || "(root)"}: ${issue.message}`).join("; ")}`));
            process.exitCode = 1;
            return;
        }

        if (result.data.slug === undefined) {
            console.error(chalk.red(`Error: file "${filePath}" must include a "slug" field to target an organization`));
            process.exitCode = 1;
            return;
        }

        const db = DbContext.get();
        const organizationRepository = new OrganizationRepository(new Logger("repository"), db, new CliActingUserAdapter());

        const {data: organizations} = await organizationRepository.find();
        const organization = organizations.find(candidate => candidate.slug === result.data.slug);

        if (!organization) {
            console.error(chalk.red(`Error: no organization found with slug "${result.data.slug}"`));
            process.exitCode = 1;
            return;
        }

        const name = result.data.name ?? organization.name;

        const updated = await organizationRepository.update(organization.id, {name});

        await printMutationResult("update", countChangedFields(organization, {name}), () => showOrganizationDetail(updated, {}));
    });

export const organizationCommand = createCommand()
    .name("org")
    .description("Manages organizations")
    .addCommand(createOrganizationCommand)
    .addCommand(listOrganizationCommand)
    .addCommand(showOrganizationCommand)
    .addCommand(removeOrganizationCommand)
    .addCommand(exportOrganizationCommand)
    .addCommand(applyOrganizationCommand);
