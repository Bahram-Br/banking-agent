import fs from "node:fs";
import path from "node:path";
import type { GoldenCase } from "./types";

export type GoldenDataset = {
    statementPath: string;
    cases: GoldenCase[];
};

const GOLDEN_PATH = path.join("eval", "golden.json");

export function loadGoldenDataset(filePath = GOLDEN_PATH): GoldenDataset {

    const raw = JSON.parse(fs.readFileSync(filePath, "utf-8")) as GoldenDataset;

    if (!raw.statementPath || !Array.isArray(raw.cases) || raw.cases.length === 0) {
        throw new Error(`Golden dataset at ${filePath} is missing statementPath or cases`);
    }
    
    for (const testCase of raw.cases) {
        if (!testCase.id || !testCase.question || !Array.isArray(testCase.expectedTools)) {
            throw new Error(`Golden case is missing id, question or expectedTools`);
        }
        if (!Array.isArray(testCase.expectedAmountsCents)) {
            throw new Error(`Golden case ${testCase.id} is missing expectedAmountsCents`);
        }
    }
    return raw;
}
