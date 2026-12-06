import { beforeEach, afterEach, describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadConfig } from "../src/config";

const ENV_KEYS = ["OPENAI_API_KEY", "OPENAI_BASE_URL", "OPENAI_MODEL", "CONFIG_PATH"] as const;

let tempDir: string;
let configPath: string;

function writeTempConfig(contents: object): void {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "banking-agent-config-"));
    configPath = path.join(tempDir, "config.json");
    fs.writeFileSync(configPath, JSON.stringify(contents));
}

describe("loadConfig", () => {
    beforeEach(() => {
        for (const key of ENV_KEYS) delete process.env[key];
        writeTempConfig({
            token: "test-token",
            proxyBaseUrl: "http://test-proxy/v1",
            model: "test-model",
        });
        process.env.CONFIG_PATH = configPath;
    });

    afterEach(() => {
        for (const key of ENV_KEYS) delete process.env[key];
        fs.rmSync(tempDir, { recursive: true, force: true });
    });

    it("reads token, proxyBaseUrl and model from the config file", () => {
        const config = loadConfig();

        expect(config.token).toBe("test-token");
        expect(config.proxyBaseUrl).toBe("http://test-proxy/v1");
        expect(config.model).toBe("test-model");
    });

    it("lets environment variables override the config file", () => {
        process.env.OPENAI_API_KEY = "env-token";
        process.env.OPENAI_BASE_URL = "http://env.example";
        process.env.OPENAI_MODEL = "env-model";

        const config = loadConfig();

        expect(config.token).toBe("env-token");
        expect(config.proxyBaseUrl).toBe("http://env.example");
        expect(config.model).toBe("env-model");
    });
});