import { describe, it, expect, vi } from "vitest";
import { runTool, toolDefinitions } from "../src/tools/registry";

// Replace the real LLM guesser with a fake one, so these tests never use the network.
vi.mock("../src/tools/llmFallback", async (importOriginal) => {
    const actual = await importOriginal<typeof import("../src/tools/llmFallback")>();
    return {
        ...actual,
        guessWithLlm: async (descriptions: string[]) => descriptions.map(() => "Other"),
    };
});

describe("tool registry", () => {
    it("registers the three tools the LLM can call", () => {
        const names = toolDefinitions.map((t) => t.function.name);
        expect(names).toEqual(["load_statement", "categorize", "monthly_summary"]);
    });

    it("runs load_statement on the sample CSV", async () => {
        const result = await runTool(
            "load_statement",
            JSON.stringify({ filePath: "data/sample_transactions.csv" }),
        );

        const transactions = JSON.parse(result) as { amountCents: number }[];
        expect(transactions).toHaveLength(45);
        expect(transactions[0].amountCents).toBe(-145000);
    });

    it("runs categorize on the sample CSV via filePath", async () => {
        const result = await runTool(
            "categorize",
            JSON.stringify({ filePath: "data/sample_transactions.csv" }),
        );

        const categorized = JSON.parse(result) as { category: string }[];
        expect(categorized).toHaveLength(45);
        expect(categorized[0].category).toBe("Bills");
        expect(categorized.every((t) => t.category !== undefined)).toBe(true);
    });

    it("throws when categorize is given a missing file", async () => {
        await expect(runTool("categorize", JSON.stringify({ filePath: "nope.csv" }))).rejects.toThrow();
    });

    it("throws on an unknown tool name", async () => {
        await expect(runTool("no_such_tool", "{}")).rejects.toThrow("Unknown tool");
    });
});