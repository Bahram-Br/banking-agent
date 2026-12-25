import path from "node:path";
import dotenv from "dotenv";
import readline from "node:readline";
import { pathToFileURL } from "node:url";
import { runTool, toolDefinitions } from "../tools/registry";

type JsonRpcRequest = {
    jsonrpc?: string;
    id?: string | number | null;
    method?: string;
    params?: Record<string, unknown>;
};

function send(message: unknown): void {
    process.stdout.write(`${JSON.stringify(message)}\n`);
}

function sendResult(id: string | number | null | undefined, value: unknown): void {
    send({ jsonrpc: "2.0", id: id ?? null, result: value });
}

function sendError(id: string | number | null | undefined, code: number, message: string): void {
    send({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });
}

// Handles one JSON-RPC request over stdio using the MCP tool protocol.
export async function handleRequest(request: JsonRpcRequest): Promise<void> {
    const method = request.method ?? "";

    // Notifications do not expect a response.
    if (method === "notifications/initialized" || method === "initialized") {
        return;
    }

    if (method === "initialize") {
        sendResult(request.id, {
            protocolVersion: "2024-11-05",
            capabilities: { tools: {} },
            serverInfo: { name: "banking-agent", version: "1.0.0" },
        });
        return;
    }

    if (method === "tools/list") {
        sendResult(request.id, {
            tools: toolDefinitions.map((tool) => ({
                name: tool.function.name,
                description: tool.function.description,
                inputSchema: tool.function.parameters,
            })),
        });
        return;
    }

    if (method === "tools/call") {
        const name = String(request.params?.name ?? "");
        const args = request.params?.arguments ?? {};
        try {
            const text = await runTool(name, JSON.stringify(args));
            sendResult(request.id, {
                content: [{ type: "text", text }],
                isError: false,
            });
        } catch (err) {
            sendResult(request.id, {
                content: [{ type: "text", text: err instanceof Error ? err.message : String(err) }],
                isError: true,
            });
        }
        return;
    }

    if (method === "ping") {
        sendResult(request.id, {});
        return;
    }

    if (request.id !== undefined) {
        sendError(request.id, -32601, `Method not found: ${method}`);
    }
}

async function main(): Promise<void> {
    dotenv.config({ quiet: true });
    const rl = readline.createInterface({ input: process.stdin });
    for await (const line of rl) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
            await handleRequest(JSON.parse(trimmed) as JsonRpcRequest);
        } catch (err) {
            sendError(null, -32700, err instanceof Error ? err.message : "Parse error");
        }
    }
}

// Run the stdio server only when this file is started directly, not when a test imports it.
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
    main().catch((err) => {
        console.error(err);
        process.exit(1);
    });
}
