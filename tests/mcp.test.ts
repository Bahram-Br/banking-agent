import { describe, it, expect } from "vitest";
import { spawn } from "node:child_process";
import path from "node:path";

type JsonRpcResponse = {
    id?: number;
    result?: {
        protocolVersion?: string;
        tools?: Array<{ name: string }>;
        content?: Array<{ type: string; text: string }>;
        isError?: boolean;
        serverInfo?: { name: string };
    };
    error?: { message: string };
};

function startServer() {
    const tsxCli = path.resolve("node_modules/tsx/dist/cli.mjs");
    const child = spawn(process.execPath, [tsxCli, "src/mcp/server.ts"], {
        cwd: path.resolve("."),
        stdio: ["pipe", "pipe", "pipe"],
    });

    let buffer = "";
    const pending: Array<(value: JsonRpcResponse) => void> = [];

    child.stdout.setEncoding("utf-8");
    child.stdout.on("data", (chunk: string) => {
        buffer += chunk;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
            if (!line.trim()) continue;
            const next = pending.shift();
            if (next) next(JSON.parse(line) as JsonRpcResponse);
        }
    });

    function request(message: unknown): Promise<JsonRpcResponse> {
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error("MCP server timed out")), 15000);
            pending.push((value) => {
                clearTimeout(timer);
                resolve(value);
            });
            child.stdin.write(`${JSON.stringify(message)}\n`);
        });
    }

    function notify(message: unknown): void {
        child.stdin.write(`${JSON.stringify(message)}\n`);
    }

    async function close(): Promise<void> {
        child.stdin.end();
        child.kill();
    }

    return { request, notify, close };
}

describe("MCP integration", () => {
    it("lists the banking tools and runs load_statement", async () => {
        const server = startServer();
        try {
            const initialized = await server.request({
                jsonrpc: "2.0",
                id: 1,
                method: "initialize",
                params: {
                    protocolVersion: "2024-11-05",
                    capabilities: {},
                    clientInfo: { name: "vitest", version: "1.0.0" },
                },
            });
            expect(initialized.result?.serverInfo?.name).toBe("banking-agent");

            server.notify({ jsonrpc: "2.0", method: "notifications/initialized" });

            const listed = await server.request({ jsonrpc: "2.0", id: 2, method: "tools/list" });
            expect(listed.result?.tools?.map((tool) => tool.name)).toEqual([
                "load_statement",
                "categorize",
                "monthly_summary",
            ]);

            const loaded = await server.request({
                jsonrpc: "2.0",
                id: 3,
                method: "tools/call",
                params: {
                    name: "load_statement",
                    arguments: { filePath: "data/sample_transactions.csv" },
                },
            });
            expect(loaded.result?.isError).toBe(false);
            const transactions = JSON.parse(loaded.result?.content?.[0].text ?? "[]") as unknown[];
            expect(transactions).toHaveLength(45);
        } finally {
            await server.close();
        }
    }, 20000);

    it("returns an MCP error payload for an unknown tool", async () => {
        const server = startServer();
        try {
            await server.request({
                jsonrpc: "2.0",
                id: 1,
                method: "initialize",
                params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "vitest", version: "1" } },
            });

            const failed = await server.request({
                jsonrpc: "2.0",
                id: 2,
                method: "tools/call",
                params: { name: "no_such_tool", arguments: {} },
            });
            expect(failed.result?.isError).toBe(true);
            expect(failed.result?.content?.[0].text).toMatch(/Unknown tool/);
        } finally {
            await server.close();
        }
    }, 20000);
});
