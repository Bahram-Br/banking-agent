import { describe, it, expect } from "vitest";
import { loadStatement } from "../src/tools/loadStatement";

describe("loadStatement", () => {
    const txns = loadStatement("data/sample_transactions.csv");

    it("reads all 45 transactions", () => {
        expect(txns.length).toBe(45);
    });

    it("converts amount to cents", () => {
        expect(txns[0].amountCents).toBe(-145000);
    });

    it("total matches the CSV", () => {
        
        let total = 0;
        for (const t of txns) {
            total += t.amountCents;
        }

        expect(total).toBe(-22383);

    });


    


});