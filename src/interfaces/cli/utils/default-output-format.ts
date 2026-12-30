import {ConfigService} from "../../../infrastructure/adapters/config/config.service.js";
import type {OutputFormat} from "./output-formatter.js";

/**
 * Reads the persisted `defaultOutputFormat` preference (`tea config use --format`).
 * Meant to be passed to `resolveOutputFormat` by the listing commands (`ls`) only.
 * @returns The preferred format, or `undefined` when none is set.
 */
export function loadDefaultOutputFormat(): OutputFormat | undefined {
    return new ConfigService().load().defaultOutputFormat;
}
