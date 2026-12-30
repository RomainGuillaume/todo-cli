import type {Id} from "../../data/id.type.js";

/**
 * Port resolving "who is acting" at the time of a mutation (ADR-0007).
 * The only authorized source of the acting user for auditing: repositories and
 * use cases must not read the configuration themselves.
 */
export interface ActingUserPort {
	/**
	 * @returns The identifier of the acting user, or `null` when no user is identified.
	 */
	getCurrentUserId(): Id | null;
}
