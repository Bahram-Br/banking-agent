import { describe, it, expect } from "vitest";
import { findSubscriptions, normalizeMerchant } from "../scripts/find_subscriptions";
import type { CategorizedTransaction } from "../src/types";

// Small helper so each test stays short
function tx(date: string, description: string, amountCents: number, category: CategorizedTransaction["category"]): CategorizedTransaction {
    return { date, description, amountCents, category };
}

describe("normalizeMerchant", () => {
    it("lowercases and removes trailing store and reference numbers", () => {
        expect(normalizeMerchant("KROGER #512")).toBe("kroger");
        expect(normalizeMerchant("SHELL OIL 5741")).toBe("shell oil");
        expect(normalizeMerchant("STARBUCKS STORE 882")).toBe("starbucks");
        expect(normalizeMerchant("NETFLIX.COM")).toBe("netflix.com");
    });

    it("collapses extra spaces", () => {
        expect(normalizeMerchant("  OAK   STREET RENT ")).toBe("oak street rent");
    });
});

describe("findSubscriptions", () => {
    it("returns an empty report for no transactions", () => {
        expect(findSubscriptions([])).toEqual({ subscriptions: [], totalMonthlyCents: 0, totalAnnualCents: 0 });
    });

    it("detects a charge that repeats every month", () => {
        const report = findSubscriptions([
            tx("2026-10-10", "SPOTIFY USA", -1099, "Bills"),
            tx("2026-11-10", "SPOTIFY USA", -1099, "Bills"),
            tx("2026-12-10", "SPOTIFY USA", -1099, "Bills"),
        ]);

        expect(report.subscriptions).toEqual([
            { merchant: "spotify usa", category: "Bills", months: 3, averageMonthlyCents: 1099, estimatedAnnualCents: 13188 },
        ]);
    });

    it("groups the same merchant even when the store number changes", () => {
        const report = findSubscriptions([
            tx("2026-10-02", "KROGER #512", -5000, "Groceries"),
            tx("2026-11-02", "KROGER #908", -5100, "Groceries"),
        ]);

        expect(report.subscriptions.map((s) => s.merchant)).toEqual(["kroger"]);
    });

    it("ignores one-off charges and charges repeated in the same month only", () => {
        const report = findSubscriptions([
            tx("2026-10-26", "CITY MUSEUM TICKETS", -3200, "Other"),
            tx("2026-11-20", "MCDONALD F1234", -948, "Dining"),
            tx("2026-11-21", "MCDONALD F1234", -950, "Dining"),
        ]);

        expect(report.subscriptions).toEqual([]);
    });

    it("ignores transfers, income and refunds", () => {
        const report = findSubscriptions([
            tx("2026-10-12", "ZELLE TO SAM", -5000, "Transfer"),
            tx("2026-11-12", "ZELLE TO SAM", -5000, "Transfer"),
            tx("2026-10-05", "PAYROLL DEPOSIT", 185000, "Income"),
            tx("2026-11-05", "PAYROLL DEPOSIT", 185000, "Income"),
            tx("2026-10-21", "AMAZON RETURN", 4522, "Shopping"),
            tx("2026-11-21", "AMAZON RETURN", 4522, "Shopping"),
        ]);

        expect(report.subscriptions).toEqual([]);
    });

    it("still counts a charge when the price changes a little", () => {
        const report = findSubscriptions([
            // within 15%: 9640 and 10230
            tx("2026-11-18", "AMERICAN POWER LIGHT", -9640, "Bills"),
            tx("2026-12-16", "AMERICAN POWER LIGHT", -10230, "Bills"),
            // small amounts within $3: 299 and 499
            tx("2026-11-01", "CLOUD STORAGE", -299, "Other"),
            tx("2026-12-01", "CLOUD STORAGE", -499, "Other"),
        ]);

        expect(report.subscriptions.map((s) => s.merchant)).toEqual(["american power light", "cloud storage"]);
        expect(report.subscriptions[0].averageMonthlyCents).toBe(9935);
    });

    it("does not count a merchant whose amounts change a lot", () => {
        const report = findSubscriptions([
            tx("2026-10-07", "SHELL OIL 5741", -2000, "Transport"),
            tx("2026-11-09", "SHELL OIL 5741", -6000, "Transport"),
        ]);

        expect(report.subscriptions).toEqual([]);
    });

    it("sorts by monthly cost and adds up the totals", () => {
        const report = findSubscriptions([
            tx("2026-10-10", "SPOTIFY USA", -1099, "Bills"),
            tx("2026-11-10", "SPOTIFY USA", -1099, "Bills"),
            tx("2026-10-01", "OAK STREET RENT", -145000, "Bills"),
            tx("2026-11-01", "OAK STREET RENT", -145000, "Bills"),
            tx("2026-10-12", "NETFLIX.COM", -1549, "Bills"),
            tx("2026-11-12", "NETFLIX.COM", -1549, "Bills"),
        ]);

        expect(report.subscriptions.map((s) => s.merchant)).toEqual(["oak street rent", "netflix.com", "spotify usa"]);
        expect(report.totalMonthlyCents).toBe(145000 + 1549 + 1099);
        expect(report.totalAnnualCents).toBe((145000 + 1549 + 1099) * 12);
    });
});
