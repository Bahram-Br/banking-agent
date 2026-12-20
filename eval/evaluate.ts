import { runAgent, type ChatClient } from "../src/agent";
import type { AgentTrace } from "../src/trace";
import { buildStatementFacts } from "./facts";
import type { CaseEvalResult, CheckResult, EvalReport, GoldenCase, ModelEvalSummary } from "./types";
import { validateConsistency } from "./validators/consistency";
import { validateFinancialAnswer } from "./validators/financial";
import { validateHallucination } from "./validators/hallucination";
import { validateToolSelection } from "./validators/tools";

export type EvaluateOptions = {
    cases: GoldenCase[];
    statementPath: string;
    models: string[];
    live: boolean;
    consistencyRuns?: number;
    client?: ChatClient;
    tracesByCase?: Record<string, AgentTrace>;
};

export function scoreTrace(
    testCase: GoldenCase,
    trace: AgentTrace,
    statementPath: string,
): CaseEvalResult {
    const facts = buildStatementFacts(statementPath);
    const checks: CheckResult[] = [
        validateToolSelection(testCase, trace),
        validateFinancialAnswer(testCase, trace),
        validateHallucination(testCase, trace, facts),
    ];

    if (trace.error) {
        checks.push({
            name: "agent_error",
            passed: false,
            detail: trace.error,
        });
    }

    return {
        caseId: testCase.id,
        question: testCase.question,
        model: trace.model,
        passed: checks.every((check) => check.passed),
        checks,
        trace,
    };
}

export async function evaluate(options: EvaluateOptions): Promise<EvalReport> {
    const models: ModelEvalSummary[] = [];

    for (const model of options.models) {
        const started = Date.now();
        const cases: CaseEvalResult[] = [];
        const consistency = [];

        for (const testCase of options.cases) {
            const traces: AgentTrace[] = [];
            const runs = Math.max(1, options.consistencyRuns ?? 1);

            for (let i = 0; i < runs; i++) {
                if (!options.live) {
                    const fixture = options.tracesByCase?.[testCase.id];
                    if (!fixture) {
                        throw new Error(`Offline eval needs a fixture trace for ${testCase.id}`);
                    }
                    traces.push({ ...fixture, model, question: testCase.question });
                    break;
                }

                traces.push(
                    await runAgent(testCase.question, {
                        client: options.client,
                        model,
                    }),
                );
            }

            cases.push(scoreTrace(testCase, traces[0], options.statementPath));

            if (runs >= 2) {
                consistency.push(validateConsistency(testCase.id, testCase.question, model, traces));
            }
        }

        const passed = cases.filter((item) => item.passed).length;
        models.push({
            model,
            passed,
            failed: cases.length - passed,
            total: cases.length,
            durationMs: Date.now() - started,
            cases,
            consistency: consistency.length > 0 ? consistency : undefined,
        });
    }

    return {
        generatedAt: new Date().toISOString(),
        statementPath: options.statementPath,
        live: options.live,
        models,
    };
}
