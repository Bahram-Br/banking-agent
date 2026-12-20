import type { AgentTrace } from "../../src/trace";
import { extractAmountsCents, uniqueAbsCents } from "../money";
import type { ConsistencyResult } from "../types";

function sameList(a: string[], b: string[]): boolean {
    if (a.length !== b.length) return false;
    return a.every((value, index) => value === b[index]);
}

function sameAmounts(a: number[], b: number[]): boolean {
    if (a.length !== b.length) return false;
    return a.every((value, index) => value === b[index]);
}

export function validateConsistency(
    caseId: string,
    question: string,
    model: string,
    traces: AgentTrace[],
): ConsistencyResult {
    const toolSets = traces.map((trace) => [...trace.toolsCalled].sort());
    const amounts = traces.map((trace) => uniqueAbsCents(extractAmountsCents(trace.finalAnswer)));

    const toolsStable = toolSets.every((set) => sameList(set, toolSets[0]));
    const amountsStable = amounts.every((set) => sameAmounts(set, amounts[0]));
    const passed = traces.length >= 2 && toolsStable && amountsStable;

    let detail = "Tool choices and reported amounts matched across runs";
    if (traces.length < 2) {
        detail = "Need at least two runs to measure consistency";
    } else if (!toolsStable) {
        detail = `Tool choices changed: ${toolSets.map((set) => set.join("+") || "(none)").join(" | ")}`;
    } else if (!amountsStable) {
        detail = `Reported amounts changed: ${amounts.map((set) => set.join(",") || "(none)").join(" | ")}`;
    }

    return {
        caseId,
        question,
        model,
        runs: traces.length,
        passed,
        toolSets,
        amounts,
        detail,
    };
}
