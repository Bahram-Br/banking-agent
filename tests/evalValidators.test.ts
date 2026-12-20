import { describe, it, expect } from "vitest";
import { loadGoldenDataset } from "../eval/loadGolden";
import { buildStatementFacts } from "../eval/facts";
import { extractAmountsCents, amountAppears } from "../eval/money";
import { scoreTrace } from "../eval/evaluate";
import { validateToolSelection } from "../eval/validators/tools";
import { validateFinancialAnswer } from "../eval/validators/financial";
import { validateHallucination } from "../eval/validators/hallucination";
import { validateConsistency } from "../eval/validators/consistency";
import { renderHtmlReport } from "../eval/report";
import type { AgentTrace } from "../src/trace";
import type { GoldenCase } from "../eval/types";

// Small helper so each test stays short.
function makeTrace(partial: Partial<AgentTrace> & Pick<AgentTrace, "finalAnswer" | "toolsCalled">): AgentTrace {
    return {
        question: partial.question ?? "q",
        model: partial.model ?? "fixture",
        startedAt: "2026-12-19T00:00:00.000Z",
        endedAt: "2026-12-19T00:00:01.000Z",
        durationMs: 1000,
        rounds: partial.rounds ?? [],
        toolsCalled: partial.toolsCalled,
        finalAnswer: partial.finalAnswer,
        error: partial.error,
    };
}

const groceriesCase: GoldenCase = {
    id: "nov-groceries",
    question: "How much did I spend on groceries in November 2026?",
    expectedTools: ["monthly_summary"],
    expectedAmountsCents: [15255],
    mustMention: ["grocer"],
};

describe("golden dataset", () => {
    it("loads every case with a question and expected tools", () => {
        const golden = loadGoldenDataset();

        expect(golden.statementPath).toBe("data/sample_transactions.csv");
        expect(golden.cases.length).toBeGreaterThanOrEqual(8);
        expect(golden.cases.every((item) => item.id && item.question && item.expectedTools.length > 0)).toBe(true);
    });

    it("matches the sample statement totals used as ground truth", () => {
        const facts = buildStatementFacts("data/sample_transactions.csv");
        const november = facts.summaries.find((item) => item.month === "2026-11")!;

        expect(facts.transactionCount).toBe(45);
        expect(november.byCategory.Groceries).toBe(-15255);
        expect(november.incomeCents).toBe(185000);
        expect(november.spendingCents).toBe(-226281);
        expect(facts.allowedAmountsCents).toContain(15255);
        expect(facts.allowedAmountsCents).toContain(31650);
    });
});

describe("money extraction", () => {
    it("reads dollar amounts and ignores bare years", () => {
        expect(extractAmountsCents("You spent $152.55 on groceries in 2026.")).toEqual([15255]);
        expect(amountAppears("Groceries came to 152.55 dollars.", 15255)).toBe(true);
        expect(amountAppears("Net cash flow was -$40.55.", 4055)).toBe(true);
        expect(extractAmountsCents("the $5,000 cents shows under Transfer")).toEqual([5000]);
    });
});

describe("validators", () => {
    it("passes tool selection when the expected tool was called", () => {
        const result = validateToolSelection(
            groceriesCase,
            makeTrace({ toolsCalled: ["monthly_summary"], finalAnswer: "You spent $152.55 on groceries." }),
        );

        expect(result.passed).toBe(true);
    });

    it("fails tool selection when the agent skipped the summary tool", () => {
        const result = validateToolSelection(
            groceriesCase,
            makeTrace({ toolsCalled: ["load_statement"], finalAnswer: "You spent $152.55 on groceries." }),
        );

        expect(result.passed).toBe(false);
        expect(result.detail).toContain("monthly_summary");
    });

    it("passes financial validation when the golden amount is in the answer", () => {
        const result = validateFinancialAnswer(
            groceriesCase,
            makeTrace({ toolsCalled: ["monthly_summary"], finalAnswer: "You spent $152.55 on groceries in November." }),
        );

        expect(result.passed).toBe(true);
    });

    it("fails financial validation when the amount is wrong", () => {
        const result = validateFinancialAnswer(
            groceriesCase,
            makeTrace({ toolsCalled: ["monthly_summary"], finalAnswer: "You spent $99.00 on groceries." }),
        );

        expect(result.passed).toBe(false);
    });

    it("flags an invented total as a hallucination", () => {
        const facts = buildStatementFacts("data/sample_transactions.csv");

        const result = validateHallucination(
            groceriesCase,
            makeTrace({
                toolsCalled: ["monthly_summary"],
                finalAnswer: "You spent $999.99 on groceries and also bought a boat.",
            }),
            facts,
        );

        expect(result.passed).toBe(false);
        expect(result.detail).toContain("999.99");
    });

    it("accepts a real statement amount", () => {
        const facts = buildStatementFacts("data/sample_transactions.csv");

        const result = validateHallucination(
            groceriesCase,
            makeTrace({
                toolsCalled: ["monthly_summary"],
                finalAnswer: "You spent $152.55 on groceries in November.",
            }),
            facts,
        );

        expect(result.passed).toBe(true);
    });

    it("scores a full fixture trace", () => {
        const scored = scoreTrace(
            groceriesCase,
            makeTrace({
                toolsCalled: ["monthly_summary"],
                finalAnswer: "You spent $152.55 on groceries in November.",
            }),
            "data/sample_transactions.csv",
        );

        expect(scored.passed).toBe(true);
        expect(scored.checks.map((check) => check.name)).toEqual([
            "tool_selection",
            "financial_answer",
            "hallucination",
        ]);
    });

    it("marks consistency when tools and amounts stay the same", () => {
        const first = makeTrace({ toolsCalled: ["monthly_summary"], finalAnswer: "Groceries were $152.55." });
        const second = makeTrace({ toolsCalled: ["monthly_summary"], finalAnswer: "You spent $152.55 on groceries." });

        const result = validateConsistency("nov-groceries", groceriesCase.question, "fixture", [first, second]);

        expect(result.passed).toBe(true);
    });

    it("fails consistency when the reported amount changes", () => {
        const first = makeTrace({ toolsCalled: ["monthly_summary"], finalAnswer: "Groceries were $152.55." });
        const second = makeTrace({ toolsCalled: ["monthly_summary"], finalAnswer: "Groceries were $150.00." });

        const result = validateConsistency("nov-groceries", groceriesCase.question, "fixture", [first, second]);

        expect(result.passed).toBe(false);
    });
});

describe("HTML evaluation report", () => {
    it("renders model results and a comparison table", () => {
        const html = renderHtmlReport({
            generatedAt: "2026-12-19T00:00:00.000Z",
            statementPath: "data/sample_transactions.csv",
            live: false,
            models: [
                {
                    model: "model-a",
                    passed: 1,
                    failed: 0,
                    total: 1,
                    durationMs: 10,
                    cases: [
                        scoreTrace(
                            groceriesCase,
                            makeTrace({
                                toolsCalled: ["monthly_summary"],
                                finalAnswer: "You spent $152.55 on groceries.",
                            }),
                            "data/sample_transactions.csv",
                        ),
                    ],
                },
                {
                    model: "model-b",
                    passed: 0,
                    failed: 1,
                    total: 1,
                    durationMs: 12,
                    cases: [
                        scoreTrace(
                            groceriesCase,
                            makeTrace({
                                toolsCalled: ["load_statement"],
                                finalAnswer: "You spent $10.00 on groceries.",
                            }),
                            "data/sample_transactions.csv",
                        ),
                    ],
                },
            ],
        });

        expect(html).toContain("Banking Agent Evaluation Report");
        expect(html).toContain("Model Comparison");
        expect(html).toContain("model-a");
        expect(html).toContain("PASS");
        expect(html).toContain("FAIL");
    });
});
