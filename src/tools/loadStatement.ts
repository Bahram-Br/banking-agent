import fs from "node:fs";
import type { Transaction } from "../types";

export function loadStatement(filePath: string): Transaction[] {
    // 1. Read the whole CSV file as text
    const content = fs.readFileSync(filePath, "utf-8");

    // 2. Split into lines (handles Windows \r\n too), drop the header, skip empty lines
    const lines = content.split(/\r?\n/).slice(1).filter((line) => line.trim() !== "");

    // 3. Turn each line into a Transaction
    return lines.map((line) => {
        const [date = "", description = "", amount = "0"] = line.split(",");
        return {
            date: date.trim(),
            description: description.trim(),
            amountCents: Math.round(parseFloat(amount) * 100),
        };
    });
}
