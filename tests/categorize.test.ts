import { describe, it, expect } from "vitest";
import { categorize, categorizeOne } from "../src/tools/categorize";
import { loadStatement } from "../src/tools/loadStatement";
import type { Transaction } from "../src/types";

function makeTxn(description: string, amountCents: number): Transaction {
    return {
        date: "2026-10-01",
        description,
        amountCents,
    };
}

describe("categorize", () => {
    it("labels grocery store names as Groceries", () => {
        const txns = [makeTxn("KROGER #512", -6437)];

        const result = categorize(txns);

        expect(result[0].category).toBe("Groceries");
    });

    it("labels restaurants and cafes as Dining", () => {
        const result = categorizeOne(makeTxn("STARBUCKS STORE 123", -512));

        expect(result.category).toBe("Dining");
    });

    it("labels gas stations as Transport", () => {
        const result = categorizeOne(makeTxn("SHELL OIL 5741", -3820));

        expect(result.category).toBe("Transport");
    });

    it("labels online and retail stores as Shopping", () => {
        const result = categorizeOne(makeTxn("AMAZON MKTPLACE", -2799));

        expect(result.category).toBe("Shopping");
    });

    it("labels utilities and subscriptions as Bills", () => {
        const result = categorizeOne(makeTxn("CCOS WATER BILL", -4210));

        expect(result.category).toBe("Bills");
    });

    it("labels payroll as Income", () => {
        const result = categorizeOne(makeTxn("PAYROLL DEPOSIT", 185000));

        expect(result.category).toBe("Income");
    });

    it("labels payment apps as Transfer", () => {
        const result = categorizeOne(makeTxn("ZELLE FROM JANE", 5000));

        expect(result.category).toBe("Transfer");
    });

    it("matches keywords without caring about letter case", () => {
        const result = categorizeOne(makeTxn("kroger #512", -8115));

        expect(result.category).toBe("Groceries");
    });

    it("uses Other when no rule matches", () => {
        const result = categorizeOne(makeTxn("UNKNOWN MERCHANT 99", -1500));

        expect(result.category).toBe("Other");
    });

    it("does not treat a positive amount with no keyword as Income", () => {
        const result = categorizeOne(makeTxn("ACME CORP", 20000));

        expect(result.category).toBe("Other");
    });

    it("returns an empty array when given no transactions", () => {
        const result = categorize([]);

        expect(result).toEqual([]);
    });

    it("does not change the original transactions", () => {
        const txns = [makeTxn("KROGER #512", -6437)];
        const snapshot = { ...txns[0] };

        categorize(txns);

        expect(txns[0]).toEqual(snapshot);
        expect(txns[0]).not.toHaveProperty("category");
    });

    it("categorizes every row in the sample CSV", () => {
        const txns = loadStatement("data/sample_transactions.csv");

        const result = categorize(txns);

        expect(result).toHaveLength(45);
        expect(result.every((t) => t.category !== undefined)).toBe(true);

        expect(result.map((t) => ({ description: t.description, category: t.category }))).toEqual([
            { description: "OAK STREET RENT", category: "Bills" },
            { description: "KROGER #512", category: "Groceries" },
            { description: "STARBUCKS STORE 882", category: "Dining" },
            { description: "PAYROLL DEPOSIT", category: "Income" },
            { description: "SHELL OIL 5741", category: "Transport" },
            { description: "CHIPOTLE 0491", category: "Dining" },
            { description: "SPOTIFY USA", category: "Bills" },
            { description: "NETFLIX.COM", category: "Bills" },
            { description: "ALDI 6023", category: "Groceries" },
            { description: "CCOS WATER BILL", category: "Bills" },
            { description: "LYFT RIDE", category: "Transport" },
            { description: "AMAZON MKTPLACE", category: "Shopping" },
            { description: "TARGET 1187", category: "Shopping" },
            { description: "CITY MUSEUM TICKETS", category: "Other" },
            { description: "VERIZON WIRELESS", category: "Bills" },
            { description: "OAK STREET RENT", category: "Bills" },
            { description: "DUNKIN 3310", category: "Dining" },
            { description: "KROGER #512", category: "Groceries" },
            { description: "PAYROLL DEPOSIT", category: "Income" },
            { description: "PUBLIX 214", category: "Groceries" },
            { description: "SHELL OIL 5741", category: "Transport" },
            { description: "SPOTIFY USA", category: "Bills" },
            { description: "NETFLIX.COM", category: "Bills" },
            { description: "CHEVRON 2901", category: "Transport" },
            { description: "COMCAST CABLE", category: "Bills" },
            { description: "AMERICAN POWER LIGHT", category: "Bills" },
            { description: "MCDONALD F1234", category: "Dining" },
            { description: "WALMART SUPERCENTER", category: "Shopping" },
            { description: "BEST BUY 00123", category: "Shopping" },
            { description: "DOWNTOWN LAUNDROMAT", category: "Other" },
            { description: "CCOS WATER BILL", category: "Bills" },
            { description: "OAK STREET RENT", category: "Bills" },
            { description: "TRADER JOE 88", category: "Groceries" },
            { description: "PAYROLL DEPOSIT", category: "Income" },
            { description: "HULU", category: "Bills" },
            { description: "SHELL OIL 5741", category: "Transport" },
            { description: "SPOTIFY USA", category: "Bills" },
            { description: "NETFLIX.COM", category: "Bills" },
            { description: "CAFE RIVERWALK", category: "Dining" },
            { description: "AMERICAN POWER LIGHT", category: "Bills" },
            { description: "AMAZON MKTPLACE", category: "Shopping" },
            { description: "CORNER BARBER SHOP", category: "Other" },
            { description: "AMAZON RETURN", category: "Shopping" },
            { description: "ZELLE FROM JANE", category: "Transfer" },
            { description: "STATE TAX REFUND", category: "Other" },
        ]);

        const counts: Record<string, number> = {};
        for (const t of result) {
            counts[t.category] = (counts[t.category] ?? 0) + 1;
        }

        expect(counts).toEqual({
            Bills: 16,
            Groceries: 5,
            Dining: 5,
            Income: 3,
            Transport: 5,
            Shopping: 6,
            Other: 4,
            Transfer: 1,
        });
    });

    it("labels the Arlington rent payment as Bills", () => {
        const result = categorizeOne(makeTxn("ARLINGTON", -123456));

        expect(result.category).toBe("Bills");
    });

    it("labels a mobile banking payment to a credit card as Transfer", () => {
        const result = categorizeOne(makeTxn("Mobile Banking payment to CRD 1234", -25000));

        expect(result.category).toBe("Transfer");
    });

    it("labels a credit card payment received from checking as Transfer", () => {
        const result = categorizeOne(makeTxn("PAYMENT FROM CHK 5678", 25000));

        expect(result.category).toBe("Transfer");
    });

    it("keeps a refund from a store in that store's category", () => {
        const result = categorizeOne(makeTxn("AMAZON RETURN", 2599));

        expect(result.category).toBe("Shopping");
    });

    it("does not label LAKE METROPARKS as Transport", () => {
        const result = categorizeOne(makeTxn("LAKE METROPARKS", -1500));

        expect(result.category).toBe("Other");
    });

    it("still labels a metro transit fare as Transport", () => {
        const result = categorizeOne(makeTxn("METRO TRANSIT 0042", -275));

        expect(result.category).toBe("Transport");
    });

    it("labels RESTAURANT DEPOT as Groceries, not Dining", () => {
        const result = categorizeOne(makeTxn("RESTAURANT DEPOT #14", -18250));

        expect(result.category).toBe("Groceries");
    });

    it("labels warehouse clubs as Groceries", () => {
        expect(categorizeOne(makeTxn("SAMS CLUB #6401", -9420)).category).toBe("Groceries");
        expect(categorizeOne(makeTxn("COSTCO WHSE #112", -15310)).category).toBe("Groceries");
    });

    it("labels warehouse club gas as Transport", () => {
        const result = categorizeOne(makeTxn("COSTCO GAS #112", -4120));

        expect(result.category).toBe("Transport");
    });

    it("labels more fast food as Dining", () => {
        expect(categorizeOne(makeTxn("WENDYS 1234", -950)).category).toBe("Dining");
        expect(categorizeOne(makeTxn("TACO BELL 031", -1120)).category).toBe("Dining");
        expect(categorizeOne(makeTxn("CHICK-FIL-A #0451", -1285)).category).toBe("Dining");
    });

    it("labels more gas stations as Transport", () => {
        expect(categorizeOne(makeTxn("SPEEDWAY 4412", -3600)).category).toBe("Transport");
        expect(categorizeOne(makeTxn("SUNOCO 0912", -3150)).category).toBe("Transport");
        expect(categorizeOne(makeTxn("BP#8827301", -2900)).category).toBe("Transport");
    });

    it("matches short keywords only as whole words", () => {
        expect(categorizeOne(makeTxn("BPS HARDWARE", -1200)).category).toBe("Other");
        expect(categorizeOne(makeTxn("SHELLEY PRINTING", -1200)).category).toBe("Other");
        expect(categorizeOne(makeTxn("CURRENT ACCOUNT FEE", -500)).category).toBe("Other");
    });

    it("does not mistake a mobile banking payment for a gas station", () => {
        const result = categorizeOne(makeTxn("Mobile Banking payment to CRD 1234", -25000));

        expect(result.category).toBe("Transfer");
    });

    it("labels Wayfair as Shopping and GEICO as Bills", () => {
        expect(categorizeOne(makeTxn("WAYFAIR 8842", -8999)).category).toBe("Shopping");
        expect(categorizeOne(makeTxn("GEICO *AUTO", -11800)).category).toBe("Bills");
    });});
