import { describe, it, expect } from "vitest";
import dotenv from "dotenv";
import { loadConfig } from "../src/config";
import { runAgent } from "../src/agent";
import { loadGoldenDataset } from "../eval/loadGolden";
import { scoreTrace } from "../eval/evaluate";

dotenv.config({ quiet: true });

// Opt-in live test: run with EVAL_LIVE=1 npm test when an API key is configured.
const live = process.env.EVAL_LIVE === "1" && Boolean(loadConfig().token);

describe.skipIf(!live)("live LLM automated testing", () => {
    it("answers the November groceries golden case with the right tool and amount", async () => {
        const golden = loadGoldenDataset();
        const testCase = golden.cases.find((item) => item.id === "nov-groceries")!;

        const trace = await runAgent(testCase.question);
        const scored = scoreTrace(testCase, trace, golden.statementPath);

        expect(trace.toolsCalled.length).toBeGreaterThan(0);
        expect(scored.checks.find((check) => check.name === "tool_selection")?.passed).toBe(true);
        expect(scored.passed, scored.checks.map((check) => `${check.name}: ${check.detail}`).join(" | ")).toBe(true);
    }, 60000);
});
