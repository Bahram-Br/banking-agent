import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export type AgentConfig = {
    token: string;
    proxyBaseUrl: string;
    model: string;
};

// Defaults to ~/.config/banking-agent/config.json. Override with CONFIG_PATH if the file lives elsewhere.
const DEFAULT_CONFIG_PATH = path.join(os.homedir(), ".banking-agent", "config.json");

function readConfigFile(): Partial<AgentConfig> {
    const configPath = process.env.CONFIG_PATH || DEFAULT_CONFIG_PATH;
    try {
        return JSON.parse(fs.readFileSync(configPath, "utf-8")) as Partial<AgentConfig>;
    } catch {
        // Config file may be missing or malformed; env vars or defaults take over.
        return {};
    }
}

// Environment variables take precedence over the config file.
export function loadConfig(): AgentConfig {
    const file = readConfigFile();
    return {
        token: process.env.OPENAI_API_KEY || file.token || "",
        proxyBaseUrl: process.env.OPENAI_BASE_URL || file.proxyBaseUrl || "",
        model: process.env.OPENAI_MODEL || file.model || "gpt-4o",
    };
}