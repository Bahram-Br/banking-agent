import { describe, it, expect } from "vitest";
import { categorizeWithFallback, parseGuesses } from "../src/tools/llmFallback";
import type { Transaction } from "../src/types";

describe("categorizeWithFallback", () => {
    it("uses the guess for a row the rules leave in Other", async () => {
        const transactions: Transaction[] = [
            { date: "2026-10-01", description: "UNKNOWN SHOP 123", amountCents: -2500 },
        ];

        const fakeGuess = async (descriptions: string[]) => ["Shopping"];

        const result = await categorizeWithFallback(transactions, fakeGuess);

        expect(result[0].category).toBe("Shopping");
    });

    it("does not change a row the rules already categorized", async () => {
        const transactions: Transaction[] = [
            { date: "2026-10-02", description: "KROGER #123", amountCents: -4500 },
        ];

        const fakeGuess = async (descriptions: string[]) => ["Dining"];

        const result = await categorizeWithFallback(transactions, fakeGuess);

        expect(result[0].category).toBe("Groceries");
    });

    it("keeps Other when the guess is not a known category", async () => {
        const transactions: Transaction[] = [
            { date: "2026-10-03", description: "UNKNOWN SHOP 123", amountCents: -2500 },
        ];

        const fakeGuess = async (descriptions: string[]) => ["NotACategory"];

        const result = await categorizeWithFallback(transactions, fakeGuess);

        expect(result[0].category).toBe("Other");
    });

    it("keeps the rules result when the guesser throws", async () => {
        const transactions: Transaction[] = [
            { date: "2026-10-04", description: "UNKNOWN SHOP 123", amountCents: -2500 },
        ];

        const fakeGuess = async (descriptions: string[]) => {
            throw new Error("LLM failed");
        };

        const result = await categorizeWithFallback(transactions, fakeGuess);

        expect(result[0].category).toBe("Other");
    });
});

describe("parseGuesses", () => {
    it("reads a JSON array of categories", () => {
        expect(parseGuesses('["Shopping","Dining"]', 2)).toEqual(["Shopping", "Dining"]);
    });

    it("reads JSON wrapped in a code block", () => {
        expect(parseGuesses("```json\n[\"Bills\"]\n```", 1)).toEqual(["Bills"]);
    });

    it("returns Other for every row when the answer is not JSON", () => {
        expect(parseGuesses("sorry, I cannot", 2)).toEqual(["Other", "Other"]);
    });

    it("fills missing items with Other", () => {
        expect(parseGuesses('["Shopping"]', 2)).toEqual(["Shopping", "Other"]);
    });
});
