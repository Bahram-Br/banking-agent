import path from "node:path";
import { pathToFileURL } from "node:url";
import { loadStatement } from "../src/tools/loadStatement";
import { categorize } from "../src/tools/categorize";
import type { CategorizedTransaction, Category } from "../src/types";

export type Subscription = {
    merchant: string;
    category: Category;
    months: number;
    averageMonthlyCents: number;
    estimatedAnnualCents: number;
};

export type SubscriptionReport = {
    subscriptions: Subscription[];
    totalMonthlyCents: number;
    totalAnnualCents: number;
};

// "KROGER #512" -> "kroger", "SHELL OIL 5741" -> "shell oil"
export function normalizeMerchant(description: string): string {
    return description
        .toLowerCase()
        .replace(/#\s*\w+/g, " ") // remove reference numbers like "#512"
        .replace(/[^a-z0-9&.' ]/g, " ") // remove punctuation
        .replace(/\s+/g, " ")
        .trim()
        .replace(/(\s+(store|st|no|ref))?(\s+\d+)+$/g, "") // remove trailing store numbers
        .trim();
}

// Two amounts are similar if they differ by $3 or less, or by 15% or less.
function amountsAreSimilar(a: number, b: number): boolean {
    const difference = Math.abs(a - b);
    return difference <= 300 || difference <= Math.max(a, b) * 0.15;
}

// Finds merchants that charge a similar amount in 2 or more different months.
export function findSubscriptions(transactions: CategorizedTransaction[]): SubscriptionReport {
    // 1. Group expenses by merchant, and add up each merchant's spending per month.
    const byMerchant = new Map<string, { monthly: Map<string, number>; category: Category }>();
    for (const t of transactions) {
        if (t.amountCents >= 0 || t.category === "Transfer" || t.category === "Income") continue;
        const merchant = normalizeMerchant(t.description);
        const month = t.date.slice(0, 7);
        if (!byMerchant.has(merchant)) byMerchant.set(merchant, { monthly: new Map(), category: t.category });
        const group = byMerchant.get(merchant)!;
        group.monthly.set(month, (group.monthly.get(month) ?? 0) + -t.amountCents);
    }

    // 2. Keep merchants that appear in 2+ months with similar amounts.
    const subscriptions: Subscription[] = [];
    let totalMonthlyCents = 0;
    for (const [merchant, group] of byMerchant) {
        const totals = [...group.monthly.values()];
        if (totals.length < 2) continue;
        if (!amountsAreSimilar(Math.min(...totals), Math.max(...totals))) continue;

        let sum = 0;
        for (const cents of totals) sum += cents;
        const average = Math.round(sum / totals.length);
        subscriptions.push({
            merchant, category: group.category, months: totals.length,
            averageMonthlyCents: average, estimatedAnnualCents: average * 12,
        });
        totalMonthlyCents += average;
    }

    // 3. Sort by monthly cost, largest first.
    subscriptions.sort((a, b) => b.averageMonthlyCents - a.averageMonthlyCents);
    return { subscriptions, totalMonthlyCents, totalAnnualCents: totalMonthlyCents * 12 };
}

function dollars(cents: number): string {
    return "$" + (cents / 100).toFixed(2);
}

function main(): void {
    const csvPath = process.argv[2] ?? "data/sample_transactions.csv";
    const report = findSubscriptions(categorize(loadStatement(csvPath)));

    console.log(`Recurring charges in ${csvPath}\n`);
    for (const s of report.subscriptions) {
        console.log(`${s.merchant} | ${s.category} | ${s.months} months | ${dollars(s.averageMonthlyCents)}/month | ${dollars(s.estimatedAnnualCents)}/year`);
    }
    if (report.subscriptions.length === 0) console.log("No recurring charges found.");
    console.log(`\nEstimated monthly total: ${dollars(report.totalMonthlyCents)}`);
    console.log(`Estimated yearly total:  ${dollars(report.totalAnnualCents)}`);
}

// Run the CLI only when this file is started directly, not when a test imports it.
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
    main();
}
