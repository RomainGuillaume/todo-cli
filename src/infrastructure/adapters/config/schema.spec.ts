import {describe, expect, it} from "vitest";
import {configSchema} from "./schema";

const base = {
    logger: {},
    database: {
        client: "sqlite",
        connection: {filename: ":memory:"},
        migrations: {},
    },
};

describe("configSchema CLI preferences", () => {
    it("treats the three preferences as optional", () => {
        const result = configSchema.safeParse(base);

        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.currentProjectSlug).toBeUndefined();
            expect(result.data.currentOrganizationSlug).toBeUndefined();
            expect(result.data.defaultOutputFormat).toBeUndefined();
        }
    });

    it("accepts valid preferences", () => {
        const result = configSchema.safeParse({
            ...base,
            currentProjectSlug: "core",
            currentOrganizationSlug: "acme",
            defaultOutputFormat: "md",
        });

        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.currentProjectSlug).toBe("core");
            expect(result.data.currentOrganizationSlug).toBe("acme");
            expect(result.data.defaultOutputFormat).toBe("md");
        }
    });

    it("rejects an unknown output format", () => {
        expect(configSchema.safeParse({...base, defaultOutputFormat: "xml"}).success).toBe(false);
    });

    it("rejects an empty slug", () => {
        expect(configSchema.safeParse({...base, currentProjectSlug: ""}).success).toBe(false);
        expect(configSchema.safeParse({...base, currentOrganizationSlug: ""}).success).toBe(false);
    });
});
