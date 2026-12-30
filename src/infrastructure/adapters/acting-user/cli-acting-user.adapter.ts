import type {Id} from "../../../core/data/id.type.js";
import type {ActingUserPort} from "../../../core/ports/acting-user/acting-user.port.js";
import {ConfigService} from "../config/config.service.js";

/**
 * CLI implementation of {@link ActingUserPort}: the acting user is the
 * `currentUserId` of the configuration. The configuration is read on every call
 * (no cache), like every CLI command reloads its own configuration.
 */
export class CliActingUserAdapter implements ActingUserPort {
    /**
     * @returns The configured `currentUserId`, or `null` when none is set.
     */
    public getCurrentUserId(): Id | null {
        return new ConfigService().load().currentUserId ?? null;
    }
}
