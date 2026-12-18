import { describe, it, expect } from "vitest";
import { compareMonths, latestTwoMonths } from "../scripts/compare_months";
import type { MonthlySummary } from "../src/types";

const summaries: MonthlySummary[] = [
    {
        month: "2026-10",
        incomeCents: 185000,
        spendingCents: -200000,
        netCents: -15000,
        byCategory: { Income: 185000, Groceries: -50000, Dining: -20000, Bills: -130000 },
    },
    {
        month: "2026-11",
        incomeCents: 190000,
        spendingCents: -180000,
        netCents: 10000,
        byCategory: { Income: 190000, Groceries: -60000, Dining: -10000, Bills: -110000, Shopping: -5000, Transfer: -3000 },
    },
    {
        month: "2026-12",
        incomeCents: 190000,
        spendingCents: -180000,
        netCents: 10000,
        byCategory: { Income: 190000, Groceries: -60000 },
    },
];

describe("compareMonths", () => {
    it("compares income, spending and net", () => {
        const result = compareMonths(summaries, "2026-10", "2026-11");

        expect(result.income).toEqual({ monthACents: 185000, monthBCents: 190000, changeCents: 5000, percentChange: (5000 / 185000) * 100 });
        expect(result.spending.changeCents).toBe(20000); // spending went from -200000 to -180000
        expect(result.spending.percentChange).toBeCloseTo(10);
        expect(result.net.changeCents).toBe(25000);
    });

    it("shows a spending increase and a spending decrease per category", () => {
        const result = compareMonths(summaries, "2026-10", "2026-11");
        const groceries = result.categories.find((c) => c.category === "Groceries")!;
        const dining = result.categories.find((c) => c.category === "Dining")!;

        expect(groceries.changeCents).toBe(-10000); // spent 10000 more
        expect(groceries.percentChange).toBeCloseTo(-20);
        expect(dining.changeCents).toBe(10000); // spent 10000 less
        expect(dining.percentChange).toBeCloseTo(50);
    });

    it("handles a category that is missing in one month", () => {
        const result = compareMonths(summaries, "2026-10", "2026-11");
        const shopping = result.categories.find((c) => c.category === "Shopping")!;

        expect(shopping.monthACents).toBe(0);
        expect(shopping.monthBCents).toBe(-5000);
        expect(shopping.changeCents).toBe(-5000);
        expect(shopping.percentChange).toBeNull(); // no baseline, so no percent
    });

    it("returns null percent when the baseline month is zero", () => {
        const result = compareMonths(summaries, "2026-12", "2026-11");

        expect(result.spending.percentChange).toBeCloseTo(0);
        const bills = result.categories.find((c) => c.category === "Bills")!;
        expect(bills.monthACents).toBe(0);
        expect(bills.percentChange).toBeNull();
    });

    it("throws an error when a month is missing", () => {
        expect(() => compareMonths(summaries, "2026-09", "2026-11")).toThrow("Month 2026-09 was not found");
        expect(() => compareMonths(summaries, "2026-10", "2027-01")).toThrow("Month 2027-01 was not found");
    });

    it("finds the biggest spending increase and decrease", () => {
        const result = compareMonths(summaries, "2026-10", "2026-11");

        expect(result.biggestIncrease?.category).toBe("Groceries");
        expect(result.biggestDecrease?.category).toBe("Bills"); // 20000 less, more than Dining
    });

    it("does not use Income or Transfer for the biggest increase or decrease", () => {
        const result = compareMonths(summaries, "2026-10", "2026-11");
        const names = [result.biggestIncrease?.category, result.biggestDecrease?.category];

        expect(names).not.toContain("Income");
        expect(names).not.toContain("Transfer");
    });

    it("returns null highlights when nothing went up or down", () => {
        const result = compareMonths(summaries, "2026-11", "2026-12");
        const same = compareMonths([summaries[1], { ...summaries[1], month: "2026-12" }], "2026-11", "2026-12");

        expect(result.monthA).toBe("2026-11");
        expect(same.biggestIncrease).toBeNull();
        expect(same.biggestDecrease).toBeNull();
    });
});

describe("latestTwoMonths", () => {
    it("returns the two most recent months, oldest first", () => {
        expect(latestTwoMonths([summaries[2], summaries[0], summaries[1]])).toEqual(["2026-11", "2026-12"]);
    });

    it("throws when there are fewer than two months", () => {
        expect(() => latestTwoMonths([summaries[0]])).toThrow("at least two months");
    });
});
