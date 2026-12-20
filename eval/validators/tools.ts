import type { AgentTrace } from "../../src/trace";
import type { CheckResult, GoldenCase } from "../types";

export function validateToolSelection(testCase: GoldenCase, trace: AgentTrace): CheckResult {
    const called = new Set(trace.toolsCalled);
    const missing = testCase.expectedTools.filter((name) => !called.has(name));
    const forbidden = (testCase.forbiddenTools ?? []).filter((name) => called.has(name));

    if (missing.length === 0 && forbidden.length === 0) {
        return {
            name: "tool_selection",
            passed: true,
            detail: `Called ${trace.toolsCalled.join(", ") || "(none)"}`,
        };
    }

    const parts: string[] = [];
    if (missing.length > 0) parts.push(`missing ${missing.join(", ")}`);
    if (forbidden.length > 0) parts.push(`called forbidden ${forbidden.join(", ")}`);
    parts.push(`actual: ${trace.toolsCalled.join(", ") || "(none)"}`);

    return {
        name: "tool_selection",
        passed: false,
        detail: parts.join("; "),
    };
}
