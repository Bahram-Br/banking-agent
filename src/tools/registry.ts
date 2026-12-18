import type { ChatCompletionFunctionTool } from "openai/resources/chat/completions";
import { loadStatement } from "./loadStatement";
import { categorizeWithFallback, guessWithLlm } from "./llmFallback";
import { monthlySummary } from "./monthlySummary";

export type Tool = {
    definition: ChatCompletionFunctionTool;
    run: (args: string) => string | Promise<string>;
};

export const tools: Tool[] = [
    {
        definition: {
            type: "function",
            function: {
                name: "load_statement",
                description:
                    "Load a bank statement CSV file and return the list of transactions it contains.",
                parameters: {
                    type: "object",
                    properties: {
                        filePath: {
                            type: "string",
                            description:
                                "Path to the CSV statement file, e.g. data/sample_transactions.csv",
                        },
                    },
                    required: ["filePath"],
                    additionalProperties: false,
                },
            },
        },
        run: (args) => {
            const { filePath } = JSON.parse(args) as { filePath: string };
            return JSON.stringify(loadStatement(filePath));
        },
    },
    
    {
        definition: {
            type: "function",
            function: {
                name: "categorize",
                description:
                    "Load a bank statement CSV file and categorize each transaction into a budget category (Groceries, Dining, Transport, Shopping, Bills, Income, Transfer, Other).",
                parameters: {
                    type: "object",
                    properties: {
                        filePath: {
                            type: "string",
                            description:
                                "Path to the CSV statement file, e.g. data/sample_transactions.csv",
                        },
                    },
                    required: ["filePath"],
                    additionalProperties: false,
                },
            },
        },
        run: async (args) => {
            const { filePath } = JSON.parse(args) as { filePath: string };
            // Rules first, then the LLM only for rows that are still Other.
            const categorized = await categorizeWithFallback(loadStatement(filePath), guessWithLlm);
            return JSON.stringify(categorized);
        },
    },

    {
    definition: {
        type: "function",
        function: {
            name: "monthly_summary",
            description:
                "Load a bank statement CSV file and return totals per month: income, spending, net, and the total for each category in cents. Only the Income category counts as income. Transfers are not counted as income or spending, and refunds reduce spending. Use this for any question about how much was spent or earned.",
            parameters: {
                type: "object",
                properties: {
                    filePath: {
                        type: "string",
                        description: "Path to the CSV statement file, e.g. data/sample_transactions.csv",
                    },
                    month: {
                        type: "string",
                        description: "Optional month in YYYY-MM format, e.g. 2026-11. Leave it out to get all months.",
                    },
                },
                required: ["filePath"],
                additionalProperties: false,
            },
        },
    },
    run: async (args) => {
        const { filePath, month } = JSON.parse(args) as { filePath: string; month?: string };
        // Uses the same fallback as categorize, so the totals match.
        const categorized = await categorizeWithFallback(loadStatement(filePath), guessWithLlm);
        const summaries = monthlySummary(categorized);
        return JSON.stringify(month ? summaries.filter((s) => s.month === month) : summaries);
    },
},
];

export async function runTool(name: string, args: string): Promise<string> {
    const tool = tools.find((t) => t.definition.function.name === name);
    if (!tool) {
        throw new Error(`Unknown tool: ${name}`);
    }
    return tool.run(args);
}

export const toolDefinitions: ChatCompletionFunctionTool[] = tools.map((t) => t.definition);