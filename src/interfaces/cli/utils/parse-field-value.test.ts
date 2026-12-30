import {describe, expect, it} from "vitest";
import {parseFieldValue} from "./parse-field-value";
import {TicketFieldTypeEnum} from "../../../core/entities/ticket-field/ticket-field-type.enum";

describe("parseFieldValue", () => {
    it("keeps the text for STRING, DATE and CODE fields", () => {
        expect(parseFieldValue("hello", TicketFieldTypeEnum.STRING)).toEqual({value: "hello"});
        expect(parseFieldValue("2026-01-02", TicketFieldTypeEnum.DATE)).toEqual({value: "2026-01-02"});
        expect(parseFieldValue("let a = 1", TicketFieldTypeEnum.CODE)).toEqual({value: "let a = 1"});
    });

    it("converts NUMBER fields and rejects anything else", () => {
        expect(parseFieldValue("42", TicketFieldTypeEnum.NUMBER)).toEqual({value: 42});
        expect(parseFieldValue("-1.5", TicketFieldTypeEnum.NUMBER)).toEqual({value: -1.5});
        expect(parseFieldValue("0", TicketFieldTypeEnum.NUMBER)).toEqual({value: 0});
        expect(parseFieldValue("abc", TicketFieldTypeEnum.NUMBER)).toHaveProperty("error");
        expect(parseFieldValue("  ", TicketFieldTypeEnum.NUMBER)).toHaveProperty("error");
    });

    it("converts BOOLEAN fields and rejects anything else", () => {
        expect(parseFieldValue("true", TicketFieldTypeEnum.BOOLEAN)).toEqual({value: true});
        expect(parseFieldValue("YES", TicketFieldTypeEnum.BOOLEAN)).toEqual({value: true});
        expect(parseFieldValue("0", TicketFieldTypeEnum.BOOLEAN)).toEqual({value: false});
        expect(parseFieldValue("false", TicketFieldTypeEnum.BOOLEAN)).toEqual({value: false});
        expect(parseFieldValue("maybe", TicketFieldTypeEnum.BOOLEAN)).toHaveProperty("error");
    });
});
