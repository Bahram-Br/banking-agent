import OpenAI from "openai";
import type { CategorizedTransaction, Transaction, Category } from "../types";
import { categorize } from "./categorize";
import { loadConfig } from "../config";
import { proxyFetch } from "../proxyFetch";


export type CategoryGuesser = (descriptions: string[]) => Promise<string[]>;

export async function categorizeWithFallback(
    transactions: Transaction[],
    guess: CategoryGuesser,
): Promise<CategorizedTransaction[]> {
    
    const result = categorize(transactions);

    const otherIndexes : number[] = [];

    for (let i = 0; i < result.length; i++) {
        if (result[i].category === "Other") {
            otherIndexes.push(i);
        }
    }

    if (otherIndexes.length === 0) {
        return result;
    }

    const descriptions: string[] = [];

    for (const i of otherIndexes) {
        descriptions.push(result[i].description);
    }

    let guesses: string[] = [];
    try {
        guesses = await guess(descriptions);
    } catch {
        return result;
    }

    const knownCategories: Category[] = [
        "Groceries", "Dining", "Transport", "Shopping", "Bills", "Income", "Transfer", "Other",
    ];

    for (let j = 0; j < otherIndexes.length; j++) {
        const guessed = guesses[j];
        if (knownCategories.includes(guessed as Category) && guessed !== "Other") {
            result[otherIndexes[j]].category = guessed as Category;
        }
    }

    return result;
}

// Reads the model's answer. It must be a JSON array. Anything else gives "Other" for every row.
export function parseGuesses(text: string, count: number): string[] {
    const allOther: string[] = [];
    for (let i = 0; i < count; i++) {
        allOther.push("Other");
    }

    // Some models wrap JSON in a code block, so remove the ``` lines first.
    const cleaned = text.replace(/```json|```/g, "").trim();

    let parsed: unknown;
    try {
        parsed = JSON.parse(cleaned);
    } catch {
        return allOther;
    }
    if (!Array.isArray(parsed)) {
        return allOther;
    }

    const guesses: string[] = [];
    for (let i = 0; i < count; i++) {
        guesses.push(typeof parsed[i] === "string" ? parsed[i] : "Other");
    }
    return guesses;
}

// The real guesser: sends all the "Other" descriptions to the LLM in one request.
export const guessWithLlm: CategoryGuesser = async (descriptions) => {
    const allOther: string[] = [];
    for (const description of descriptions) {
        allOther.push("Other");
    }

    try {
        // Same client setup as cli.ts.
        const { token, proxyBaseUrl, model } = loadConfig();
        const client = new OpenAI({
            apiKey: token || undefined,
            baseURL: proxyBaseUrl || undefined,
            fetch: proxyFetch,
        });

        const response = await client.chat.completions.create({
            model,
            messages: [
                {
                    role: "system",
                    content:
                        "You categorize bank transactions. " +
                        "Reply with JSON only: an array of category names, one per description, in the same order. " +
                        "Allowed categories: Groceries, Dining, Transport, Shopping, Bills, Income, Transfer, Other. " +
                        "Use Other if you are not sure.",
                },
                { role: "user", content: JSON.stringify(descriptions) },
            ],
        });

        const text = response.choices[0]?.message?.content ?? "";
        return parseGuesses(text, descriptions.length);
    } catch {
        // Network or API error: keep everything as Other so the agent still works.
        return allOther;
    }
};