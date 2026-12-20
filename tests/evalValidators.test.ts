import { describe, it, expect } from "vitest";
import { loadGoldenDataset } from "../eval/loadGolden";
import { buildStatementFacts } from "../eval/facts";
import { extractAmountsCents, amountAppears } from "../eval/money";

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
