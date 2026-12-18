import { describe, it, expect } from "vitest";
import { monthlySummary } from "../src/tools/monthlySummary";
import type { CategorizedTransaction } from "../src/types";

// Small helper so each test stays short
function tx(date: string, description: string, amountCents: number, category: CategorizedTransaction["category"]): CategorizedTransaction {
    return { date, description, amountCents, category };
}

const sample: CategorizedTransaction[] = [
    tx("2026-12-02", "NETFLIX", -1599, "Bills"),        // December, listed first on purpose
    tx("2026-11-01", "PAYROLL", 200000, "Income"),
    tx("2026-11-03", "KROGER", -4500, "Groceries"),
    tx("2026-11-10", "STARBUCKS", -650, "Dining"),
    tx("2026-11-15", "ZELLE TO BHRM", -10000, "Transfer"),
];

describe("monthlySummary", () => {
    it("returns an empty array for no transactions", () => {
        expect(monthlySummary([])).toEqual([]);
    });

    it("adds up every transaction in the same month", () => {
        const nov = monthlySummary(sample).find((m) => m.month === "2026-11")!;
        expect(nov.incomeCents).toBe(200000);
        expect(nov.spendingCents).toBe(-5150); // -4500 + -650
        expect(nov.netCents).toBe(194850);
    });

    it("keeps Transfer out of income and spending but shows it in byCategory", () => {
        const nov = monthlySummary(sample).find((m) => m.month === "2026-11")!;
        expect(nov.byCategory.Transfer).toBe(-10000);
        expect(nov.spendingCents).toBe(-5150); // the -10000 Zelle is not here
    });

    it("totals each category", () => {
        const nov = monthlySummary(sample).find((m) => m.month === "2026-11")!;
        expect(nov.byCategory).toEqual({
            Income: 200000,
            Groceries: -4500,
            Dining: -650,
            Transfer: -10000,
        });
    });

    it("returns one summary per month, sorted by month", () => {
        const result = monthlySummary(sample);
        expect(result.map((m) => m.month)).toEqual(["2026-11", "2026-12"]);
        expect(result[1]).toEqual({
            month: "2026-12",
            incomeCents: 0,
            spendingCents: -1599,
            netCents: -1599,
            byCategory: { Bills: -1599 },
        });
    });

    it("counts only the Income category as income", () => {
        const result = monthlySummary([
            tx("2026-11-01", "PAYROLL", 200000, "Income"),
            tx("2026-11-05", "ACME CORP", 5000, "Other"),
        ]);

        expect(result[0].incomeCents).toBe(200000);
    });

    it("lets a refund reduce spending instead of adding income", () => {
        const result = monthlySummary([
            tx("2026-11-02", "AMAZON", -5000, "Shopping"),
            tx("2026-11-09", "AMAZON RETURN", 2000, "Shopping"),
        ]);

        expect(result[0].incomeCents).toBe(0);
        expect(result[0].spendingCents).toBe(-3000);
        expect(result[0].netCents).toBe(-3000);
        expect(result[0].byCategory.Shopping).toBe(-3000);
    });

    it("keeps a positive Transfer out of income", () => {
        const result = monthlySummary([tx("2026-11-12", "ZELLE FROM JANE", 5000, "Transfer")]);

        expect(result[0].incomeCents).toBe(0);
        expect(result[0].netCents).toBe(0);
        expect(result[0].byCategory.Transfer).toBe(5000);
    });});