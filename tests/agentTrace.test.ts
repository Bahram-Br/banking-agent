import { describe, it, expect, vi } from "vitest";
import { runAgent, type ChatClient } from "../src/agent";

// Replace the real LLM guesser with a fake one, so these tests never use the network.
vi.mock("../src/tools/llmFallback", async (importOriginal) => {
    const actual = await importOriginal<typeof import("../src/tools/llmFallback")>();
    return {
        ...actual,
        guessWithLlm: async (descriptions: string[]) => descriptions.map(() => "Other"),
    };
});

// Small helper that replays a scripted sequence of model responses.
function fakeClient(script: Array<{ content?: string | null; tool?: { name: string; args: string } }>): ChatClient {
    let index = 0;
    return {
        chat: {
            completions: {
                create: async () => {
                    const step = script[index++];
                    if (step.tool) {
                        return {
                            choices: [
                                {
                                    message: {
                                        content: null,
                                        tool_calls: [
                                            {
                                                id: `call_${index}`,
                                                type: "function",
                                                function: { name: step.tool.name, arguments: step.tool.args },
                                            },
                                        ],
                                    },
                                },
                            ],
                        };
                    }
                    return {
                        choices: [{ message: { content: step.content ?? "", tool_calls: undefined } }],
                    };
                },
            },
        },
    };
}

describe("runAgent execution trace", () => {
    it("records the tool call, arguments, result and final answer", async () => {
        const client = fakeClient([
            {
                tool: {
                    name: "load_statement",
                    args: JSON.stringify({ filePath: "data/sample_transactions.csv" }),
                },
            },
            { content: "The sample statement has 45 transactions." },
        ]);

        const trace = await runAgent("How many transactions are in the sample file?", {
            client,
            model: "test-model",
        });

        expect(trace.model).toBe("test-model");
        expect(trace.toolsCalled).toEqual(["load_statement"]);
        expect(trace.rounds).toHaveLength(2);
        expect(trace.rounds[0].toolCalls[0].name).toBe("load_statement");
        expect(trace.rounds[0].toolCalls[0].result).toContain("OAK STREET RENT");
        expect(trace.finalAnswer).toContain("45 transactions");
        expect(trace.error).toBeUndefined();
        expect(trace.durationMs).toBeGreaterThanOrEqual(0);
    });

    it("records a tool error in the trace and still returns an answer", async () => {
        const client = fakeClient([
            { tool: { name: "no_such_tool", args: "{}" } },
            { content: "I could not run that tool." },
        ]);

        const trace = await runAgent("Do something unknown", { client, model: "test-model" });

        expect(trace.toolsCalled).toEqual(["no_such_tool"]);
        expect(trace.rounds[0].toolCalls[0].error).toMatch(/Unknown tool/);
        expect(trace.finalAnswer).toBe("I could not run that tool.");
    });
});
