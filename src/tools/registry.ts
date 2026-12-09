import type { ChatCompletionFunctionTool } from "openai/resources/chat/completions";
import { loadStatement } from "./loadStatement";
import { categorize } from "./categorize";
import { monthlySummary } from "./monthlySummary";

export type Tool = {
    definition: ChatCompletionFunctionTool;
    run: (args: string) => string;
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
        run: (args) => {
            const { filePath } = JSON.parse(args) as { filePath: string };
            return JSON.stringify(categorize(loadStatement(filePath)));
        },
    },

    {
    definition: {
        type: "function",
        function: {
            name: "monthly_summary",
            description:
                "Load a bank statement CSV file and return totals per month: income, spending, net, and the total for each category in cents. Transfers are not counted as income or spending. Use this for any question about how much was spent or earned.",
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
    run: (args) => {
        const { filePath, month } = JSON.parse(args) as { filePath: string; month?: string };
        const summaries = monthlySummary(categorize(loadStatement(filePath)));
        return JSON.stringify(month ? summaries.filter((s) => s.month === month) : summaries);
    },
},
];

export function runTool(name: string, args: string): string {
    const tool = tools.find((t) => t.definition.function.name === name);
    if (!tool) {
        throw new Error(`Unknown tool: ${name}`);
    }
    return tool.run(args);
}

export const toolDefinitions: ChatCompletionFunctionTool[] = tools.map((t) => t.definition);