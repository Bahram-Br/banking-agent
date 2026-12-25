import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export type AgentConfig = {
    token: string;
    proxyBaseUrl: string;
    model: string;
};

// A JSON config file is read only when CONFIG_PATH is set.
function resolveConfigPath(configPath: string): string {
    if (configPath === "~") return os.homedir();
    if (configPath.startsWith("~/") || configPath.startsWith("~\\")) {
        return path.join(os.homedir(), configPath.slice(2));
    }
    return configPath;
}

function readConfigFile(): Partial<AgentConfig> {
    const configured = process.env.CONFIG_PATH?.trim();
    if (!configured) return {};
    try {
        return JSON.parse(fs.readFileSync(resolveConfigPath(configured), "utf-8")) as Partial<AgentConfig>;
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