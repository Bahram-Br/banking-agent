import type { AgentTrace } from "../../src/trace";
import { amountAppears, centsToDollars } from "../money";
import type { CheckResult, GoldenCase } from "../types";

export function validateFinancialAnswer(testCase: GoldenCase, trace: AgentTrace): CheckResult {
    const missingAmounts = testCase.expectedAmountsCents.filter((cents) => {
        if (cents === 0) {
            return !(/\b0(?:\.00)?\b/.test(trace.finalAnswer) || /\$0(?:\.00)?\b/.test(trace.finalAnswer) || /\bzero\b/i.test(trace.finalAnswer) || amountAppears(trace.finalAnswer, 0));
        }
        return !amountAppears(trace.finalAnswer, cents);
    });
    const missingMentions = (testCase.mustMention ?? []).filter(
        (phrase) => !trace.finalAnswer.toLowerCase().includes(phrase.toLowerCase()),
    );

    if (missingAmounts.length === 0 && missingMentions.length === 0) {
        const shown = testCase.expectedAmountsCents.map((cents) => `$${centsToDollars(Math.abs(cents)).toFixed(2)}`);
        return {
            name: "financial_answer",
            passed: true,
            detail: shown.length > 0 ? `Found ${shown.join(", ")}` : "Required facts were present",
        };
    }

    const parts: string[] = [];
    if (missingAmounts.length > 0) {
        parts.push(
            `missing amounts ${missingAmounts
                .map((cents) => `$${centsToDollars(Math.abs(cents)).toFixed(2)}`)
                .join(", ")}`,
        );
    }
    if (missingMentions.length > 0) {
        parts.push(`missing phrases ${missingMentions.join(", ")}`);
    }

    return {
        name: "financial_answer",
        passed: false,
        detail: parts.join("; "),
    };
}
