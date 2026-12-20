export type ToolCallTrace = {
    id: string;
    name: string;
    arguments: string;
    result: string;
    error?: string;
    durationMs: number;
};

export type AgentRoundTrace = {
    round: number;
    assistantContent: string | null;
    toolCalls: ToolCallTrace[];
};

export type AgentTrace = {
    question: string;
    model: string;
    startedAt: string;
    endedAt: string;
    durationMs: number;
    rounds: AgentRoundTrace[];
    toolsCalled: string[];
    finalAnswer: string;
    error?: string;
};

export function toolsCalledFromRounds(rounds: AgentRoundTrace[]): string[] {
    const names: string[] = [];
    for (const round of rounds) {
        for (const call of round.toolCalls) {
            names.push(call.name);
        }
    }
    return names;
}

export function toolResults(trace: AgentTrace): string[] {
    const results: string[] = [];
    for (const round of trace.rounds) {
        for (const call of round.toolCalls) {
            results.push(call.result);
        }
    }
    return results;
}
