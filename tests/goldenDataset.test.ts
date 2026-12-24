import { describe, it, expect } from "vitest";
import { loadGoldenDataset } from "../eval/loadGolden";

const golden = loadGoldenDataset();

describe("Golden Dataset Validation", () => {
    it.each(golden.cases)(
         "$id - expected amounts should be integer cents",
          ({ expectedAmountsCents }) => {

            for (const amount of expectedAmountsCents) {
                expect(Number.isInteger(amount)).toBe(true);
            }
        }
    );
    
});