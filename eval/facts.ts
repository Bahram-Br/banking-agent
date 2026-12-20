import { loadStatement } from "../src/tools/loadStatement";
import { categorize } from "../src/tools/categorize";
import { monthlySummary } from "../src/tools/monthlySummary";
import type { MonthlySummary } from "../src/types";
import { uniqueAbsCents } from "./money";

export type StatementFacts = {
    statementPath: string;
    transactionCount: number;
    descriptions: string[];
    months: string[];
    summaries: MonthlySummary[];
    allowedAmountsCents: number[];
};

export function buildStatementFacts(statementPath: string): StatementFacts {
    const transactions = loadStatement(statementPath);
    const categorized = categorize(transactions);
    const summaries = monthlySummary(categorized);

    const amounts: number[] = [];
    for (const transaction of transactions) {
        amounts.push(transaction.amountCents);
    }
    for (const summary of summaries) {
        amounts.push(summary.incomeCents, summary.spendingCents, summary.netCents);
        for (const value of Object.values(summary.byCategory)) {
            if (value !== undefined) amounts.push(value);
        }
    }

    // Cross-month category totals, so a question about all groceries is allowed.
    const categoryTotals = new Map<string, number>();
    for (const summary of summaries) {
        for (const [category, value] of Object.entries(summary.byCategory)) {
            if (value === undefined) continue;
            categoryTotals.set(category, (categoryTotals.get(category) ?? 0) + value);
        }
        amounts.push(
            summaries.reduce((sum, item) => sum + item.incomeCents, 0),
            summaries.reduce((sum, item) => sum + item.spendingCents, 0),
            summaries.reduce((sum, item) => sum + item.netCents, 0),
        );
    }
    for (const value of categoryTotals.values()) {
        amounts.push(value);
    }

    // Zero is a real shopping total in December after the Amazon return.
    amounts.push(0);

    return {
        statementPath,
        transactionCount: transactions.length,
        descriptions: transactions.map((t) => t.description),
        months: summaries.map((s) => s.month),
        summaries,
        allowedAmountsCents: uniqueAbsCents(amounts),
    };
}

export function amountsFromToolResults(results: string[]): number[] {
    const amounts: number[] = [];
    for (const result of results) {
        try {
            collectNumbers(JSON.parse(result), amounts);
        } catch {
            // Tool errors are plain text, not JSON.
        }
    }
    return uniqueAbsCents(amounts);
}

function collectNumbers(value: unknown, out: number[]): void {
    if (typeof value === "number" && Number.isFinite(value)) {
        out.push(value);
        return;
    }
    if (Array.isArray(value)) {
        for (const item of value) collectNumbers(item, out);
        return;
    }
    if (value && typeof value === "object") {
        for (const item of Object.values(value)) collectNumbers(item, out);
    }
}
