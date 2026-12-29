import {describe, expect, it, vi} from "vitest";
import * as fs from "node:fs";
import {hasExistingConfiguration} from "./config-detection";
import type {ConfigService} from "../../../infrastructure/adapters/config/config.service";

vi.mock("node:fs", () => ({existsSync: vi.fn()}));

function makeConfigService(configPath: string, projectConfigPath: string): ConfigService {
    return {
        getConfigPath: () => configPath,
        getProjectConfigPath: () => projectConfigPath,
    } as unknown as ConfigService;
}

describe("hasExistingConfiguration", () => {
    it("returns false when neither the general nor the project config file exists", () => {
        vi.mocked(fs.existsSync).mockReturnValue(false);

        expect(hasExistingConfiguration(makeConfigService("/general.json", "/project.json"))).toBe(false);
    });

    it("returns true when the general config file exists", () => {
        vi.mocked(fs.existsSync).mockImplementation((p) => p === "/general.json");

        expect(hasExistingConfiguration(makeConfigService("/general.json", "/project.json"))).toBe(true);
    });

    it("returns true when the project config file exists", () => {
        vi.mocked(fs.existsSync).mockImplementation((p) => p === "/project.json");

        expect(hasExistingConfiguration(makeConfigService("/general.json", "/project.json"))).toBe(true);
    });
});
