import readline from "node:readline/promises";
import dotenv from "dotenv";
import OpenAI from "openai";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { runTool, toolDefinitions } from "./tools/registry";
import { loadConfig } from "./config";
import { proxyFetch } from "./proxyFetch";

dotenv.config({ quiet: true });

const MAX_TOOL_ROUNDS = 10;

const { token, proxyBaseUrl, model } = loadConfig();

const client = new OpenAI({
    apiKey: token || undefined,
    baseURL: proxyBaseUrl || undefined,
    fetch: proxyFetch,
});

const SYSTEM_PROMPT =
    "You are a helpful banking assistant. " +
    "You can load bank statement CSV files, categorize transactions and get monthly summaries using your tools. " +
    "The default sample statement lives at data/sample_transactions.csv. " +
    "For any question about totals, use the monthly summary tool instead of adding numbers yourself. " +
    "Answer in the same language the user writes in, and be concise.";

async function answer(question: string): Promise<string> {
    const messages: ChatCompletionMessageParam[] = [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: question },
    ];

    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
        const response = await client.chat.completions.create({
            model,
            messages,
            tools: toolDefinitions,
        });

        const message = response.choices[0].message;
        const toolCalls = message.tool_calls;

        if (!toolCalls) {
            return message.content ?? "(no response)";
        }

        messages.push(message);

        for (const call of toolCalls) {
            if (call.type !== "function") continue;

            console.log(`[tool] ${call.function.name} ${call.function.arguments}`);

            let content: string;
            try {
                content = await runTool(call.function.name, call.function.arguments);
            } catch (err) {
                content = err instanceof Error ? err.message : String(err);
            }

            messages.push({
                role: "tool",
                tool_call_id: call.id,
                content,
            });
        }
    }

    return `Reached the maximum of ${MAX_TOOL_ROUNDS} tool-calling rounds.`;
}

async function main(): Promise<void> {
    const args = process.argv.slice(2);

    // One-shot mode: tsx src/cli.ts "how much did I spend on groceries?"
    if (args.length > 0) {
        console.log(await answer(args.join(" ")));
        return;
    }

    // Interactive REPL mode
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

    console.log("Banking agent ready. Type a question (or 'exit' to quit).");
    try {
        while (true) {
            const input = (await rl.question("> ")).trim();
            if (input === "") continue;
            if (input.toLowerCase() === "exit" || input.toLowerCase() === "quit") break;

            try {
                console.log(await answer(input));
            } catch (err) {
                console.error("Error:", err instanceof Error ? err.message : err);
            }
        }
    } finally {
        rl.close();
    }
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});