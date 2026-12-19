import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { loadStatement } from "../src/tools/loadStatement";
import { categorize } from "../src/tools/categorize";
import { monthlySummary } from "../src/tools/monthlySummary";
import type { CategorizedTransaction, Category, MonthlySummary } from "../src/types";

const CATEGORIES: Category[] = [
    "Income", "Groceries", "Dining", "Transport", "Shopping", "Bills", "Transfer", "Other",
];

function dollars(cents: number): string {
    return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function monthName(month: string): string {
    const [year, monthNumber] = month.split("-");
    const date = new Date(Number(year), Number(monthNumber) - 1, 1);
    return date.toLocaleString("en-US", { month: "long", year: "numeric" });
}

function amountClass(cents: number): string {
    if (cents > 0) return "pos";
    if (cents < 0) return "neg";
    return "";
}

function categoryRows(totals: Partial<Record<Category, number>>, showEmpty: boolean): string {
    return CATEGORIES.map((category) => {
        const cents = totals[category];
        if (cents === undefined && !showEmpty) return "";
        const value = cents === undefined ? "—" : dollars(cents);
        const rowClass = category === "Income" ? ' class="income-row"' : "";
        const cellClass = cents === undefined ? "" : amountClass(cents);
        return `<tr${rowClass}><td>${category}</td><td class="num ${cellClass}">${value}</td></tr>`;
    }).join("\n");
}

function addCategoryTotals(target: Partial<Record<Category, number>>, source: Partial<Record<Category, number>>): void {
    for (const category of CATEGORIES) {
        const cents = source[category];
        if (cents === undefined) continue;
        target[category] = (target[category] ?? 0) + cents;
    }
}

function transactionRows(transactions: CategorizedTransaction[]): string {
    return transactions.map((t) => {
        const badge = t.category.toLowerCase();
        return `<tr><td class="date">${escapeHtml(t.date)}</td><td>${escapeHtml(t.description)}</td><td><span class="badge badge-${badge}">${t.category}</span></td><td class="num ${amountClass(t.amountCents)}">${dollars(t.amountCents)}</td></tr>`;
    }).join("\n");
}

function buildHtml(csvPath: string, transactions: CategorizedTransaction[], summaries: MonthlySummary[]): string {
    const income = summaries.reduce((sum, month) => sum + month.incomeCents, 0);
    const spending = summaries.reduce((sum, month) => sum + month.spendingCents, 0);
    const net = summaries.reduce((sum, month) => sum + month.netCents, 0);
    const overall: Partial<Record<Category, number>> = {};
    for (const month of summaries) addCategoryTotals(overall, month.byCategory);

    const months = summaries.map((summary) => {
        const rows = transactions
            .filter((t) => t.date.slice(0, 7) === summary.month)
            .sort((a, b) => a.date.localeCompare(b.date));
        return `
        <section class="month">
            <h2>${monthName(summary.month)}</h2>
            <div class="month-totals">
                <span class="pill income">Income ${dollars(summary.incomeCents)}</span>
                <span class="pill expense">Spending ${dollars(summary.spendingCents)}</span>
                <span class="pill net">Net ${dollars(summary.netCents)}</span>
            </div>
            <div class="two-col">
                <div>
                    <h3>By category</h3>
                    <table class="cats"><thead><tr><th>Category</th><th class="num">Total</th></tr></thead><tbody>
${categoryRows(summary.byCategory, true)}
                    </tbody></table>
                </div>
                <div>
                    <h3>Transactions</h3>
                    <table class="txns"><thead><tr><th>Date</th><th>Description</th><th>Category</th><th class="num">Amount</th></tr></thead><tbody>
${transactionRows(rows)}
                    </tbody></table>
                </div>
            </div>
        </section>`;
    }).join("\n");

    const source = escapeHtml(csvPath.replace(/\\/g, "/"));
    const generated = new Date().toLocaleString("en-US");

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Monthly Spending Report</title>
<style>
    :root { --bg:#0f172a; --panel:#1e293b; --panel2:#273449; --text:#e2e8f0; --muted:#94a3b8;
            --groceries:#22c55e; --dining:#f59e0b; --transport:#3b82f6; --shopping:#ec4899;
            --bills:#8b5cf6; --transfer:#06b6d4; --other:#64748b; --income:#10b981; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:system-ui,Segoe UI,Roboto,sans-serif; background:var(--bg); color:var(--text); }
    .wrap { max-width:1100px; margin:0 auto; padding:32px 20px 80px; }
    header h1 { margin:0 0 4px; font-size:26px; }
    header .sub { color:var(--muted); font-size:14px; margin-bottom:24px; }
    .summary { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:14px; margin-bottom:28px; }
    .card { background:var(--panel); border:1px solid #334155; border-radius:12px; padding:16px; }
    .card .label { color:var(--muted); font-size:12px; text-transform:uppercase; letter-spacing:.05em; }
    .card .value { font-size:22px; font-weight:600; margin-top:4px; }
    table { width:100%; border-collapse:collapse; font-size:13px; }
    th { text-align:left; color:var(--muted); font-weight:500; font-size:11px; text-transform:uppercase; letter-spacing:.05em; padding:8px; border-bottom:1px solid #334155; }
    td { padding:8px; border-bottom:1px solid #1f2a40; }
    td.num { text-align:right; font-variant-numeric:tabular-nums; }
    .pos { color:#4ade80; } .neg { color:#f87171; }
    .badge { padding:2px 8px; border-radius:999px; font-size:11px; font-weight:600; white-space:nowrap; }
    .badge-groceries{background:var(--groceries);color:#052e16;} .badge-dining{background:var(--dining);color:#451a03;}
    .badge-transport{background:var(--transport);color:#0b2547;} .badge-shopping{background:var(--shopping);color:#4c0519;}
    .badge-bills{background:var(--bills);color:#2e1065;} .badge-transfer{background:var(--transfer);color:#083344;}
    .badge-other{background:var(--other);color:#0f172a;} .badge-income{background:var(--income);color:#022c22;}
    .month { background:var(--panel); border:1px solid #334155; border-radius:14px; padding:20px 22px; margin-bottom:22px; }
    .month h2 { margin:0 0 12px; font-size:19px; }
    .month-totals { display:flex; gap:10px; flex-wrap:wrap; margin-bottom:16px; }
    .pill { padding:4px 12px; border-radius:999px; font-size:12px; font-weight:600; }
    .pill.income{background:rgba(16,185,129,.15);color:#4ade80;} .pill.expense{background:rgba(248,113,113,.15);color:#f87171;}
    .pill.net{background:#334155;color:#e2e8f0;}
    .two-col { display:grid; grid-template-columns:minmax(220px,.6fr) 1.4fr; gap:24px; align-items:start; }
    @media (max-width:760px){ .two-col{grid-template-columns:1fr;} }
    .month h3 { color:var(--muted); font-size:12px; text-transform:uppercase; letter-spacing:.05em; margin:4px 0 6px; }
    .txns { max-height:520px; overflow-y:auto; display:block; }
    .txns thead, .txns tbody { display:table; width:100%; table-layout:fixed; }
    .income-row td { color:#4ade80; font-weight:600; }
    .note { color:var(--muted); font-size:12px; margin-top:28px; text-align:center; }
    .legend { margin-top:4px; font-size:12px; color:var(--muted); }
    .legend code { background:var(--panel2); padding:1px 6px; border-radius:4px; }
</style>
</head>
<body>
<div class="wrap">
    <header>
        <h1>Monthly Spending Report</h1>
        <div class="sub">Source: <code>${source}</code> &middot; ${transactions.length} transactions &middot; ${summaries.length} months &middot; Aggregated by <code>monthlySummary</code> tool &middot; Generated ${generated}</div>
    </header>
    <div class="summary">
        <div class="card"><div class="label">Total Income</div><div class="value pos">${dollars(income)}</div></div>
        <div class="card"><div class="label">Total Spending</div><div class="value neg">${dollars(spending)}</div></div>
        <div class="card"><div class="label">Net Cash Flow</div><div class="value ${amountClass(net)}">${dollars(net)}</div></div>
        <div class="card"><div class="label">Months Covered</div><div class="value">${summaries.length}</div></div>
        <div class="card"><div class="label">Transactions</div><div class="value">${transactions.length}</div></div>
    </div>
    <section class="month">
        <h2>Overall by Category</h2>
        <table><thead><tr><th>Category</th><th class="num">Total</th></tr></thead><tbody>
${categoryRows(overall, false)}
        </tbody></table>
        <div class="legend">Note: <code>monthlySummary</code> leaves <code>Transfer</code> (Zelle, internal transfers, credit-card payments) out of the Income, Spending and Net totals. It only shows in the category tables. Only the <code>Income</code> category counts as income, and refunds reduce spending.</div>
    </section>
${months}
    <div class="note">Report built with the project's <code>monthlySummary</code> tool from <code>${source}</code>.</div>
</div>
</body>
</html>
`;
}

function main(): void {
    const csvPath = process.argv[2] ?? "data/sample_transactions.csv";
    const outPath = process.argv[3] ?? "report/monthly_spending.html";
    const transactions = categorize(loadStatement(csvPath));
    const summaries = monthlySummary(transactions);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, buildHtml(csvPath, transactions, summaries), "utf-8");
    console.log(`Wrote ${outPath} from ${csvPath} (${transactions.length} transactions, ${summaries.length} months).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
    main();
}