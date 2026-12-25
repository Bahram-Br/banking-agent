import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { loadGoldenDataset } from "../eval/loadGolden";

const golden = loadGoldenDataset();

describe("Golden Dataset Validation", () => {

    it.each(golden.cases)(
        "$id - expected tools should be valid",
        ({ expectedTools }) => {
            const allowedTools = [
                "load_statement",
                "categorize",
                "monthly_summary"
            ];

            for(const tool of expectedTools) {
                expect(allowedTools).toContain(tool);
            }
        }
    );

    it.each(golden.cases)(
         "$id - expected amounts should be integer cents",
          ({ expectedAmountsCents }) => {

            for (const amount of expectedAmountsCents) {
                expect(Number.isInteger(amount)).toBe(true);
            }
        }
    );

    it("should have unique golden case IDs", () => {

        const ids = golden.cases.map(testCase => testCase.id);
        const uniqueIds = new Set(ids);
        expect(ids.length).toBe(uniqueIds.size);
    });
    
    it.each(golden.cases)(
        "$id - question should not be empty",
        ({ question }) => {
            expect(question.trim().length).toBeGreaterThan(0);
        }
    );
    
    it.each(golden.cases)(
        "$id - forbidden tools should be not overlap with expected tools",
        ({ expectedTools, forbiddenTools = []}) => {
            for(const forbiddenTool of forbiddenTools) {
                expect(expectedTools).not.toContain(forbiddenTool);
            }
        }

    );

    it("should load atlest one golden case", () => {
        expect(golden.cases.length).toBeGreaterThan(0);
    });

    it.each(golden.cases)(
    "$id - expected tools should not be empty",
    ({ expectedTools }) => {
        expect(expectedTools.length).toBeGreaterThan(0);
    }
);

    it.each(golden.cases)(
    "$id - expected amounts should be an array",
    ({ expectedAmountsCents }) => {
        expect(Array.isArray(expectedAmountsCents)).toBe(true);
    }
);

    it("should reject a goldent dataset with no cases", () => {
        const temporaryPath = path.join(
            os.tmpdir(),
            "invalid-golden-dataset.json"
        );

        fs.writeFileSync(
            temporaryPath,
            JSON.stringify({
                statementPath: "data/sample_transactions.csv",
                cases: []
            })
        );

        expect(() => loadGoldenDataset(temporaryPath)).toThrow(
            "missing statementPath or cases"
        );

        // let caughtError: unknown;

        // try {
        //     loadGoldenDataset(temporaryPath);
        // }catch(error){
        //     caughtError = error;

        //     if(error instanceof Error){
        //         console.log("Caught error: ", error.message);
        //     }
        // }

        // expect(caughtError).toBeInstanceOf(Error);
        // expect(caughtError).toHaveProperty(
        //     "message",
        //     expect.stringContaining("missing statementPath or cases")
        // );

        fs.rmSync(temporaryPath, { force: true });
    });
    
});