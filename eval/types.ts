import type { AgentTrace } from "../src/trace";

export type GoldenCase = {
    id: string;
    question: string;
    // Tools that must appear at least once in the trace.
    expectedTools: string[];
    // Tools that must not be called.
    forbiddenTools?: string[];
    // Dollar amounts that must appear in the final answer, in cents.
    expectedAmountsCents: number[];
    // Extra facts the answer should mention (case-insensitive).
    mustMention?: string[];
    // Facts the answer must not invent.
    mustNotMention?: string[];
    notes?: string;
};

export type CheckResult = {
    name: string;
    passed: boolean;
    detail: string;
};

export type CaseEvalResult = {
    caseId: string;
    question: string;
    model: string;
    passed: boolean;
    checks: CheckResult[];
    trace: AgentTrace;
};

export type ConsistencyResult = {
    caseId: string;
    question: string;
    model: string;
    runs: number;
    passed: boolean;
    toolSets: string[][];
    amounts: number[][];
    detail: string;
};

export type ModelEvalSummary = {
    model: string;
    passed: number;
    failed: number;
    total: number;
    durationMs: number;
    cases: CaseEvalResult[];
    consistency?: ConsistencyResult[];
};

export type EvalReport = {
    generatedAt: string;
    statementPath: string;
    live: boolean;
    models: ModelEvalSummary[];
};
