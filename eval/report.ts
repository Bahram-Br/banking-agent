import type { EvalReport, ModelEvalSummary } from "./types";

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function badge(passed: boolean): string {
    return passed
        ? '<span class="badge badge-pass">PASS</span>'
        : '<span class="badge badge-fail">FAIL</span>';
}

function renderModelSection(summary: ModelEvalSummary): string {
    const rows = summary.cases
        .map((item) => {
            const checks = item.checks
                .map(
                    (check) =>
                        `<div class="check"><span class="${check.passed ? "pos" : "neg"}">${check.passed ? "PASS" : "FAIL"}</span> <code>${escapeHtml(check.name)}</code>: ${escapeHtml(check.detail)}</div>`,
                )
                .join("");
            const tools = item.trace.toolsCalled.length > 0
                ? item.trace.toolsCalled.map((name) => `<code>${escapeHtml(name)}</code>`).join(" ")
                : '<span class="muted">(none)</span>';

            return `<tr>
                <td><code>${escapeHtml(item.caseId)}</code></td>
                <td>${badge(item.passed)}</td>
                <td>${escapeHtml(item.question)}</td>
                <td>${tools}</td>
                <td>${escapeHtml(item.trace.finalAnswer)}</td>
                <td>${checks}</td>
            </tr>`;
        })
        .join("\n");

    const consistency = summary.consistency
        ? `<h3>Consistency</h3>
            <table>
                <thead><tr><th>Case</th><th>Result</th><th class="num">Runs</th><th>Detail</th></tr></thead>
                <tbody>
${summary.consistency
    .map(
        (item) => `<tr>
                        <td><code>${escapeHtml(item.caseId)}</code></td>
                        <td>${badge(item.passed)}</td>
                        <td class="num">${item.runs}</td>
                        <td>${escapeHtml(item.detail)}</td>
                    </tr>`,
    )
    .join("\n")}
                </tbody>
            </table>`
        : "";

    return `
    <section class="panel">
        <h2>${escapeHtml(summary.model)}</h2>
        <div class="pills">
            <span class="pill pass">Passed ${summary.passed}/${summary.total}</span>
            <span class="pill fail">Failed ${summary.failed}</span>
            <span class="pill meta">${summary.durationMs} ms</span>
        </div>
        <table>
            <thead>
                <tr><th>Case</th><th>Result</th><th>Question</th><th>Tools</th><th>Answer</th><th>Checks</th></tr>
            </thead>
            <tbody>
${rows}
            </tbody>
        </table>
        ${consistency}
    </section>`;
}

export function renderHtmlReport(report: EvalReport): string {
    const totalCases = report.models.reduce((sum, m) => sum + m.total, 0);
    const totalPassed = report.models.reduce((sum, m) => sum + m.passed, 0);
    const totalFailed = report.models.reduce((sum, m) => sum + m.failed, 0);
    const passRate = totalCases === 0 ? "0%" : `${Math.round((totalPassed / totalCases) * 100)}%`;

    const comparison = report.models.length > 1
        ? `
    <section class="panel">
        <h2>Model Comparison</h2>
        <table>
            <thead><tr><th>Model</th><th class="num">Passed</th><th class="num">Failed</th><th class="num">Duration</th></tr></thead>
            <tbody>
${report.models
    .map(
        (summary) => `<tr>
                <td><code>${escapeHtml(summary.model)}</code></td>
                <td class="num pos">${summary.passed}/${summary.total}</td>
                <td class="num ${summary.failed > 0 ? "neg" : ""}">${summary.failed}</td>
                <td class="num">${summary.durationMs} ms</td>
            </tr>`,
    )
    .join("\n")}
            </tbody>
        </table>
    </section>`
        : "";

    const source = escapeHtml(report.statementPath.replace(/\\/g, "/"));
    const mode = report.live ? "live LLM" : "offline fixtures";

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Banking Agent Evaluation Report</title>
<style>
    :root { --bg:#0f172a; --panel:#1e293b; --panel2:#273449; --text:#e2e8f0; --muted:#94a3b8;
            --pass:#22c55e; --fail:#ef4444; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:system-ui,Segoe UI,Roboto,sans-serif; background:var(--bg); color:var(--text); }
    .wrap { max-width:1200px; margin:0 auto; padding:32px 20px 80px; }
    header h1 { margin:0 0 4px; font-size:26px; }
    header .sub { color:var(--muted); font-size:14px; margin-bottom:24px; }
    code { background:var(--panel2); padding:1px 6px; border-radius:4px; font-size:12px; }
    .summary { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:14px; margin-bottom:28px; }
    .card { background:var(--panel); border:1px solid #334155; border-radius:12px; padding:16px; }
    .card .label { color:var(--muted); font-size:12px; text-transform:uppercase; letter-spacing:.05em; }
    .card .value { font-size:22px; font-weight:600; margin-top:4px; }
    .panel { background:var(--panel); border:1px solid #334155; border-radius:14px; padding:20px 22px; margin-bottom:22px; }
    .panel h2 { margin:0 0 12px; font-size:19px; }
    .panel h3 { color:var(--muted); font-size:12px; text-transform:uppercase; letter-spacing:.05em; margin:18px 0 8px; }
    .pills { display:flex; gap:10px; flex-wrap:wrap; margin-bottom:16px; }
    .pill { padding:4px 12px; border-radius:999px; font-size:12px; font-weight:600; }
    .pill.pass { background:rgba(34,197,94,.15); color:#4ade80; }
    .pill.fail { background:rgba(248,113,113,.15); color:#f87171; }
    .pill.meta { background:#334155; color:#e2e8f0; }
    table { width:100%; border-collapse:collapse; font-size:13px; }
    th { text-align:left; color:var(--muted); font-weight:500; font-size:11px; text-transform:uppercase; letter-spacing:.05em; padding:8px; border-bottom:1px solid #334155; }
    td { padding:8px; border-bottom:1px solid #1f2a40; vertical-align:top; }
    td.num, th.num { text-align:right; font-variant-numeric:tabular-nums; }
    .pos { color:#4ade80; }
    .neg { color:#f87171; }
    .muted { color:var(--muted); }
    .badge { padding:2px 8px; border-radius:999px; font-size:11px; font-weight:600; white-space:nowrap; }
    .badge-pass { background:var(--pass); color:#052e16; }
    .badge-fail { background:var(--fail); color:#450a0a; }
    .check { margin-bottom:4px; font-size:12px; }
    .note { color:var(--muted); font-size:12px; margin-top:28px; text-align:center; }
</style>
</head>
<body>
<div class="wrap">
    <header>
        <h1>Banking Agent Evaluation Report</h1>
        <div class="sub">Statement: <code>${source}</code> &middot; Mode: <code>${mode}</code> &middot; Models: ${report.models.length} &middot; Generated ${escapeHtml(report.generatedAt)}</div>
    </header>
    <div class="summary">
        <div class="card"><div class="label">Pass Rate</div><div class="value ${totalFailed === 0 ? "pos" : "neg"}">${passRate}</div></div>
        <div class="card"><div class="label">Passed</div><div class="value pos">${totalPassed}</div></div>
        <div class="card"><div class="label">Failed</div><div class="value ${totalFailed > 0 ? "neg" : ""}">${totalFailed}</div></div>
        <div class="card"><div class="label">Total Cases</div><div class="value">${totalCases}</div></div>
        <div class="card"><div class="label">Models</div><div class="value">${report.models.length}</div></div>
    </div>
${comparison}
${report.models.map(renderModelSection).join("\n")}
    <div class="note">Report built from <code>eval/golden.json</code> against <code>${source}</code>.</div>
</div>
</body>
</html>
`;
}
