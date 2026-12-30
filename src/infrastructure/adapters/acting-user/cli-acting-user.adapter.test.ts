import {beforeEach, describe, expect, it, vi} from "vitest";

const load = vi.fn();

vi.mock("../config/config.service", () => ({
    ConfigService: class {
        public load = load;
    },
}));

import {CliActingUserAdapter} from "./cli-acting-user.adapter";

describe("CliActingUserAdapter", () => {
    beforeEach(() => {
        load.mockReset();
    });

    it("returns the configured currentUserId", () => {
        load.mockReturnValue({currentUserId: 7});

        expect(new CliActingUserAdapter().getCurrentUserId()).toBe(7);
    });

    it("returns null when no currentUserId is configured", () => {
        load.mockReturnValue({});

        expect(new CliActingUserAdapter().getCurrentUserId()).toBeNull();
    });

    it("reads the configuration on every call", () => {
        const adapter = new CliActingUserAdapter();
        load.mockReturnValueOnce({currentUserId: 1}).mockReturnValueOnce({currentUserId: 2});

        expect(adapter.getCurrentUserId()).toBe(1);
        expect(adapter.getCurrentUserId()).toBe(2);
        expect(load).toHaveBeenCalledTimes(2);
    });
});
