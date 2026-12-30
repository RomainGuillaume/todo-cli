import {describe, expect, it} from "vitest";
import {computeBroken} from "./ticket-broken";

const required = {name: "severity", required: true};
const optional = {name: "owner", required: false};

describe("computeBroken", () => {
	it("is false when the type declares no field", () => {
		expect(computeBroken([], {})).toBe(false);
	});

	it("is false when every required field has a value", () => {
		expect(computeBroken([required, optional], {severity: "high"})).toBe(false);
	});

	it("is true when a required field is missing", () => {
		expect(computeBroken([required, optional], {owner: "bob"})).toBe(true);
	});

	it("ignores missing optional fields", () => {
		expect(computeBroken([optional], {})).toBe(false);
	});

	it("does not count an explicitly empty value as missing", () => {
		expect(computeBroken([required], {severity: ""})).toBe(false);
		expect(computeBroken([required], {severity: 0})).toBe(false);
		expect(computeBroken([required], {severity: false})).toBe(false);
		expect(computeBroken([required], {severity: null})).toBe(false);
	});
});
