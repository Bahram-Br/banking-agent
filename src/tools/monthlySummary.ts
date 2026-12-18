import type { CategorizedTransaction, MonthlySummary } from '../types';

export function monthlySummary(transactions: CategorizedTransaction[]): MonthlySummary[] {

    const months = new Map<string, MonthlySummary>();

    for (const t of transactions) {
        const month = t.date.slice(0, 7);
        if (!months.has(month)) {

            months.set(month, {
                month,
                incomeCents: 0,
                spendingCents: 0,
                netCents: 0,
                byCategory: {},
            });
        }

        const summary = months.get(month)!;

        summary.byCategory[t.category] = (summary.byCategory[t.category] ?? 0) + t.amountCents;

        if (t.category === "Transfer") {
            continue; // Transfers are not counted as income or spending
        }

        if (t.category === "Income") {
            summary.incomeCents += t.amountCents;
        } else {
            // Spending is negative. A refund is positive, so it reduces spending.
            summary.spendingCents += t.amountCents;
        }

        summary.netCents += t.amountCents;
    }
    return Array.from(months.values()).sort((a, b) => a.month.localeCompare(b.month));
}