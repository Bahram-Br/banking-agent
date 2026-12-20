import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import dotenv from "dotenv";
import { loadConfig } from "../src/config";
import { evaluate } from "./evaluate";
import { loadGoldenDataset } from "./loadGolden";
import { renderHtmlReport } from "./report";

dotenv.config({ quiet: true });

export type CliOptions = {
    live: boolean;
    consistencyRuns: number;
    models: string[];
    reportPath: string;
    jsonPath: string;
};

export function parseArgs(argv: string[]): CliOptions {
    const live = argv.includes("--live");
    const consistencyFlag = argv.find((arg) => arg.startsWith("--consistency"));
    const modelsFlag = argv.find((arg) => arg.startsWith("--models="));
    const reportFlag = argv.find((arg) => arg.startsWith("--report="));
    const jsonFlag = argv.find((arg) => arg.startsWith("--json="));

    let consistencyRuns = 1;
    if (consistencyFlag === "--consistency") consistencyRuns = 3;
    if (consistencyFlag?.includes("=")) {
        consistencyRuns = Number(consistencyFlag.split("=")[1]) || 3;
    }

    const configModel = loadConfig().model;
    const models = modelsFlag
        ? modelsFlag
              .slice("--models=".length)
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean)
        : [configModel];

    return {
        live,
        consistencyRuns,
        models,
        reportPath: reportFlag?.slice("--report=".length) || path.join("report", "evaluation.html"),
        jsonPath: jsonFlag?.slice("--json=".length) || path.join("report", "evaluation.json"),
    };
}

async function main(): Promise<void> {
    const options = parseArgs(process.argv.slice(2));
    const golden = loadGoldenDataset();

    // 1. Offline mode just verifies that the golden dataset loads cleanly.
    if (!options.live) {
        console.log("Offline mode checks the golden dataset and validators.");
        console.log("Pass --live to run the agent against a real model.");
        console.log(`Loaded ${golden.cases.length} golden cases from ${golden.statementPath}.`);
        return;
    }

    // 2. Live mode calls the configured LLM for each golden case.
    const { token } = loadConfig();
    if (!token) {
        throw new Error("Live evaluation needs OPENAI_API_KEY or a token in the config file.");
    }

    const report = await evaluate({
        cases: golden.cases,
        statementPath: golden.statementPath,
        models: options.models,
        live: true,
        consistencyRuns: options.consistencyRuns,
    });

    // 3. Write the HTML and JSON reports, then print a short summary.
    fs.mkdirSync(path.dirname(options.reportPath), { recursive: true });
    fs.writeFileSync(options.reportPath, renderHtmlReport(report), "utf-8");
    fs.writeFileSync(options.jsonPath, JSON.stringify(report, null, 2), "utf-8");

    for (const summary of report.models) {
        console.log(`${summary.model}: ${summary.passed}/${summary.total} passed`);
        for (const item of summary.cases) {
            const mark = item.passed ? "PASS" : "FAIL";
            console.log(`  [${mark}] ${item.caseId}`);
            if (!item.passed) {
                for (const check of item.checks.filter((entry) => !entry.passed)) {
                    console.log(`         ${check.name}: ${check.detail}`);
                }
            }
        }
        if (summary.consistency) {
            const stable = summary.consistency.filter((item) => item.passed).length;
            console.log(`  consistency: ${stable}/${summary.consistency.length} stable`);
        }
    }

    console.log(`HTML report: ${options.reportPath}`);
    console.log(`JSON report: ${options.jsonPath}`);

    const failed = report.models.some((summary) => summary.failed > 0);
    if (failed) process.exitCode = 1;
}

// Run the CLI only when this file is started directly, not when a test imports it.
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
    main().catch((err) => {
        console.error(err instanceof Error ? err.message : err);
        process.exit(1);
    });
}
