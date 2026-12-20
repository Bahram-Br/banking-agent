import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { loadConfig } from "./config";
import { createClient } from "./llm";
import { runTool, toolDefinitions } from "./tools/registry";
import {
    toolsCalledFromRounds,
    type AgentRoundTrace,
    type AgentTrace,
    type ToolCallTrace,
} from "./trace";

export const MAX_TOOL_ROUNDS = 10;

export const SYSTEM_PROMPT =
    "You are a helpful banking assistant. " +
    "You can load bank statement CSV files, categorize transactions and get monthly summaries using your tools. " +
    "The default sample statement lives at data/sample_transactions.csv. " +
    "For any question about totals, use the monthly summary tool instead of adding numbers yourself. " +
    "Answer in the same language the user writes in, and be concise.";

export type ChatClient = {
    chat: {
        completions: {
            create: (body: {
                model: string;
                messages: ChatCompletionMessageParam[];
                tools: typeof toolDefinitions;
            }) => Promise<{
                choices: Array<{
                    message: {
                        content?: string | null;
                        tool_calls?: Array<{
                            id: string;
                            type: string;
                            function?: { name: string; arguments: string };
                        }>;
                    };
                }>;
            }>;
        };
    };
};

export type RunAgentOptions = {
    client?: ChatClient;
    model?: string;
    logTools?: boolean;
};

export async function runAgent(question: string, options: RunAgentOptions = {}): Promise<AgentTrace> {
    const started = Date.now();
    const startedAt = new Date(started).toISOString();
    const model = options.model ?? loadConfig().model;
    const client = options.client ?? (createClient() as unknown as ChatClient);
    const logTools = options.logTools ?? false;

    const messages: ChatCompletionMessageParam[] = [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: question },
    ];

    const rounds: AgentRoundTrace[] = [];
    let finalAnswer = "";
    let error: string | undefined;

    try {
        for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
            const response = await client.chat.completions.create({
                model,
                messages,
                tools: toolDefinitions,
            });

            const message = response.choices[0].message;
            const toolCalls = message.tool_calls;

            if (!toolCalls || toolCalls.length === 0) {
                finalAnswer = message.content ?? "(no response)";
                rounds.push({
                    round,
                    assistantContent: message.content ?? null,
                    toolCalls: [],
                });
                break;
            }

            messages.push({
                role: "assistant",
                content: message.content ?? null,
                tool_calls: toolCalls.filter((call) => call.type === "function" && call.function).map((call) => ({
                    id: call.id,
                    type: "function" as const,
                    function: {
                        name: call.function!.name,
                        arguments: call.function!.arguments,
                    },
                })),
            });

            const tracedCalls: ToolCallTrace[] = [];

            for (const call of toolCalls) {
                if (call.type !== "function" || !call.function) continue;

                if (logTools) {
                    console.log(`[tool] ${call.function.name} ${call.function.arguments}`);
                }

                const callStarted = Date.now();
                let content: string;
                let callError: string | undefined;
                try {
                    content = await runTool(call.function.name, call.function.arguments);
                } catch (err) {
                    callError = err instanceof Error ? err.message : String(err);
                    content = callError;
                }

                tracedCalls.push({
                    id: call.id,
                    name: call.function.name,
                    arguments: call.function.arguments,
                    result: content,
                    error: callError,
                    durationMs: Date.now() - callStarted,
                });

                messages.push({
                    role: "tool",
                    tool_call_id: call.id,
                    content,
                });
            }

            rounds.push({
                round,
                assistantContent: message.content ?? null,
                toolCalls: tracedCalls,
            });
        }

        if (!finalAnswer) {
            finalAnswer = `Reached the maximum of ${MAX_TOOL_ROUNDS} tool-calling rounds.`;
        }
    } catch (err) {
        error = err instanceof Error ? err.message : String(err);
        finalAnswer = error;
    }

    const ended = Date.now();
    return {
        question,
        model,
        startedAt,
        endedAt: new Date(ended).toISOString(),
        durationMs: ended - started,
        rounds,
        toolsCalled: toolsCalledFromRounds(rounds),
        finalAnswer,
        error,
    };
}
