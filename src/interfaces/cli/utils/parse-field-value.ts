import {TicketFieldTypeEnum} from "../../../core/entities/ticket-field/ticket-field-type.enum.js";

const TRUE_VALUES = ["true", "1", "yes"];
const FALSE_VALUES = ["false", "0", "no"];

/**
 * Converts the raw text typed on the command line into the value stored for a
 * ticket field, according to the type declared for that field (Phase 48).
 * NUMBER becomes a number, BOOLEAN a boolean (`true`/`false`, `1`/`0`,
 * `yes`/`no`), every other type (STRING, DATE, CODE) is kept as text.
 * @param raw - The text received from the command line.
 * @param type - The declared type of the field.
 * @returns The converted value, or an `error` message when the text does not fit the type.
 */
export function parseFieldValue(raw: string, type: TicketFieldTypeEnum): {value: unknown} | {error: string} {
    if (type === TicketFieldTypeEnum.NUMBER) {
        const trimmed = raw.trim();
        const value = Number(trimmed);

        if (trimmed === "" || Number.isNaN(value)) {
            return {error: `"${raw}" is not a valid number`};
        }

        return {value};
    }

    if (type === TicketFieldTypeEnum.BOOLEAN) {
        const normalized = raw.trim().toLowerCase();

        if (TRUE_VALUES.includes(normalized)) {
            return {value: true};
        }

        if (FALSE_VALUES.includes(normalized)) {
            return {value: false};
        }

        return {error: `"${raw}" is not a valid boolean (expected true or false)`};
    }

    return {value: raw};
}
