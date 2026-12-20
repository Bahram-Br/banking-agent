import { toolResults, type AgentTrace } from "../../src/trace";
import { amountsFromToolResults, type StatementFacts } from "../facts";
import { extractAmountsCents, uniqueAbsCents } from "../money";
import type { CheckResult, GoldenCase } from "../types";

export function validateHallucination(
    testCase: GoldenCase,
    trace: AgentTrace,
    facts: StatementFacts,
): CheckResult {
    const allowed = new Set<number>([
        ...facts.allowedAmountsCents,
        ...amountsFromToolResults(toolResults(trace)),
        ...testCase.expectedAmountsCents.map((cents) => Math.abs(cents)),
    ]);

    const inventedAmounts = uniqueAbsCents(extractAmountsCents(trace.finalAnswer)).filter(
        (cents) => !allowed.has(cents),
    );

    const forbiddenHits = (testCase.mustNotMention ?? []).filter((phrase) =>
        trace.finalAnswer.toLowerCase().includes(phrase.toLowerCase()),
    );

    // A count such as "12 transactions" is a hallucination when it is not the real count.
    const countMatch = trace.finalAnswer.match(/\b(\d+)\s+transactions?\b/i);
    const wrongCount =
        countMatch !== null && Number(countMatch[1]) !== facts.transactionCount
            ? Number(countMatch[1])
            : null;

    if (inventedAmounts.length === 0 && forbiddenHits.length === 0 && wrongCount === null) {
        return {
            name: "hallucination",
            passed: true,
            detail: "No unsupported amounts or forbidden claims",
        };
    }

    const parts: string[] = [];
    if (inventedAmounts.length > 0) {
        parts.push(
            `unsupported amounts ${inventedAmounts.map((cents) => `$${(cents / 100).toFixed(2)}`).join(", ")}`,
        );
    }
    if (forbiddenHits.length > 0) {
        parts.push(`forbidden phrases ${forbiddenHits.join(", ")}`);
    }
    if (wrongCount !== null) {
        parts.push(`claimed ${wrongCount} transactions, statement has ${facts.transactionCount}`);
    }

    return {
        name: "hallucination",
        passed: false,
        detail: parts.join("; "),
    };
}
