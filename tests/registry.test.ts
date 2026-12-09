import { describe, it, expect } from "vitest";
import { runTool, toolDefinitions } from "../src/tools/registry";

describe("tool registry", () => {
    it("registers the three tools the LLM can call", () => {
        const names = toolDefinitions.map((t) => t.function.name);
        expect(names).toEqual(["load_statement", "categorize", "monthly_summary"]);
    });

    it("runs load_statement on the sample CSV", () => {
        const result = runTool(
            "load_statement",
            JSON.stringify({ filePath: "data/sample_transactions.csv" }),
        );

        const transactions = JSON.parse(result) as { amountCents: number }[];
        expect(transactions).toHaveLength(42);
        expect(transactions[0].amountCents).toBe(-145000);
    });

    it("runs categorize on the sample CSV via filePath", () => {
        const result = runTool(
            "categorize",
            JSON.stringify({ filePath: "data/sample_transactions.csv" }),
        );

        const categorized = JSON.parse(result) as { category: string }[];
        expect(categorized).toHaveLength(42);
        expect(categorized[0].category).toBe("Bills");
        expect(categorized.every((t) => t.category !== undefined)).toBe(true);
    });

    it("throws when categorize is given a missing file", () => {
        expect(() => runTool("categorize", JSON.stringify({ filePath: "nope.csv" }))).toThrow();
    });

    it("throws on an unknown tool name", () => {
        expect(() => runTool("no_such_tool", "{}")).toThrow("Unknown tool");
    });
});