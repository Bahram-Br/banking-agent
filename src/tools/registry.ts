import type { ChatCompletionFunctionTool } from "openai/resources/chat/completions";
import { loadStatement } from "./loadStatement";
import { categorize } from "./categorize";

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
];

export function runTool(name: string, args: string): string {
    const tool = tools.find((t) => t.definition.function.name === name);
    if (!tool) {
        throw new Error(`Unknown tool: ${name}`);
    }
    return tool.run(args);
}

export const toolDefinitions: ChatCompletionFunctionTool[] = tools.map((t) => t.definition);