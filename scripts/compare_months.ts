import path from "node:path";
import { pathToFileURL } from "node:url";
import { loadStatement } from "../src/tools/loadStatement";
import { categorize } from "../src/tools/categorize";
import { monthlySummary } from "../src/tools/monthlySummary";
import type { Category, MonthlySummary } from "../src/types";

export type Change = {
    monthACents: number;
    monthBCents: number;
    changeCents: number; // monthB minus monthA
    percentChange: number | null; // null when monthA is 0
};
export type CategoryChange = Change & { category: Category };
export type MonthComparison = {
    monthA: string;
    monthB: string;
    income: Change;
    spending: Change;
    net: Change;
    categories: CategoryChange[];
    biggestIncrease: CategoryChange | null;
    biggestDecrease: CategoryChange | null;
};

function change(a: number, b: number): Change {
    // Percent change is null when a is 0, because there is no starting point.
    const percentChange = a === 0 ? null : ((b - a) / Math.abs(a)) * 100;
    return { monthACents: a, monthBCents: b, changeCents: b - a, percentChange };
}

// Compares monthB with monthA. Throws if either month is not in the summaries.
export function compareMonths(summaries: MonthlySummary[], monthA: string, monthB: string): MonthComparison {
    // 1. Find the two months.
    const a = summaries.find((s) => s.month === monthA);
    const b = summaries.find((s) => s.month === monthB);
    if (!a) throw new Error(`Month ${monthA} was not found in the statement.`);
    if (!b) throw new Error(`Month ${monthB} was not found in the statement.`);

    // 2. Compare every category that appears in either month (missing = 0).
    const names = new Set<Category>();
    for (const name of Object.keys(a.byCategory) as Category[]) names.add(name);
    for (const name of Object.keys(b.byCategory) as Category[]) names.add(name);
    const categories: CategoryChange[] = [];
    for (const name of names) {
        categories.push({ category: name, ...change(a.byCategory[name] ?? 0, b.byCategory[name] ?? 0) });
    }
    categories.sort((x, y) => x.category.localeCompare(y.category));

    // 3. Find the biggest spending increase and decrease.
    // Spending is negative, so a negative change means more money was spent.
    let biggestIncrease: CategoryChange | null = null;
    let biggestDecrease: CategoryChange | null = null;
    for (const c of categories) {
        if (c.category === "Income" || c.category === "Transfer") continue;
        if (c.changeCents < 0 && (biggestIncrease === null || c.changeCents < biggestIncrease.changeCents)) biggestIncrease = c;
        if (c.changeCents > 0 && (biggestDecrease === null || c.changeCents > biggestDecrease.changeCents)) biggestDecrease = c;
    }

    return {
        monthA, monthB,
        income: change(a.incomeCents, b.incomeCents),
        spending: change(a.spendingCents, b.spendingCents),
        net: change(a.netCents, b.netCents),
        categories, biggestIncrease, biggestDecrease,
    };
}

// Returns the two most recent months, oldest first.
export function latestTwoMonths(summaries: MonthlySummary[]): [string, string] {
    if (summaries.length < 2) throw new Error("The statement needs at least two months to compare.");
    const months = summaries.map((s) => s.month).sort();
    return [months[months.length - 2], months[months.length - 1]];
}

function dollars(cents: number): string {
    return (cents < 0 ? "-$" : "$") + (Math.abs(cents) / 100).toFixed(2);
}

function printLine(label: string, c: Change): void {
    const changeText = (c.changeCents > 0 ? "+" : "") + dollars(c.changeCents);
    const percentText = c.percentChange === null ? "N/A" : (c.percentChange > 0 ? "+" : "") + c.percentChange.toFixed(1) + "%";
    console.log(`${label}: ${dollars(c.monthACents)} -> ${dollars(c.monthBCents)} (change ${changeText}, ${percentText})`);
}

function main(): void {
    const args = process.argv.slice(2);
    // Accept "[csvPath] [monthA] [monthB]" or just "monthA monthB".
    const firstIsPath = args.length > 0 && !/^\d{4}-\d{2}$/.test(args[0]);
    const csvPath = firstIsPath ? args[0] : "data/sample_transactions.csv";
    const months = firstIsPath ? args.slice(1) : args;
    if (months.length === 1) {
        console.error("Please give two months, for example: 2026-10 2026-11");
        process.exitCode = 1;
        return;
    }

    try {
        const summaries = monthlySummary(categorize(loadStatement(csvPath)));
        const [monthA, monthB] = months.length === 2 ? months : latestTwoMonths(summaries);
        const result = compareMonths(summaries, monthA, monthB);

        console.log(`Comparing ${result.monthA} -> ${result.monthB} in ${csvPath}\n`);
        printLine("Income", result.income);
        printLine("Spending", result.spending);
        printLine("Net", result.net);
        console.log("\nBy category:");
        for (const c of result.categories) printLine(c.category, c);

        const up = result.biggestIncrease;
        const down = result.biggestDecrease;
        console.log(up ? `\nBiggest spending increase: ${up.category} (${dollars(-up.changeCents)} more spent)` : "\nBiggest spending increase: none");
        console.log(down ? `Biggest spending decrease: ${down.category} (${dollars(down.changeCents)} less spent)` : "Biggest spending decrease: none");
    } catch (err) {
        console.error(err instanceof Error ? err.message : err);
        process.exitCode = 1;
    }
}

// Run the CLI only when this file is started directly, not when a test imports it.
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
    main();
}
