import type { Category, CategorizedTransaction, Transaction } from "../types";

// First matching keyword wins. Keywords are compared in lowercase.
const CATEGORY_RULES: { category: Category; keywords: string[] }[] = [
    {
        category: "Groceries",
        keywords: ["kroger", "whole foods", "trader joe", "aldi", "publix", "safeway", "grocery"],
    },
    {
        category: "Dining",
        keywords: ["starbucks", "mcdonald", "chipotle", "dunkin", "doordash", "uber eats", "grubhub", "restaurant", "cafe"],
    },
    {
        category: "Transport",
        keywords: ["shell", "exxon", "chevron", "bp", "gas station", "uber", "lyft", "parking", "metro"],
    },
    {
        category: "Shopping",
        keywords: ["amazon", "best buy", "target", "walmart"],
    },
    {
        category: "Bills",
        keywords: ["netflix", "spotify", "hulu", "water bill", "power", "electric", "utility", "verizon", "at&t", "comcast", "rent", "insurance"],
    },
    {
        category: "Income",
        keywords: ["payroll", "salary", "paycheck", "direct dep"],
    },
    {
        category: "Transfer",
        keywords: ["zelle", "venmo", "wire transfer", "transfer"],
    },
];

function matchCategory(transaction: Transaction): Category {
    const description = transaction.description.toLowerCase();

    for (const rule of CATEGORY_RULES) {
        for (const keyword of rule.keywords) {
            if (description.includes(keyword)) {
                return rule.category;
            }
        }
    }

    // Money in with no keyword is treated as income.
    if (transaction.amountCents > 0) {
        return "Income";
    }

    return "Other";
}

export function categorizeOne(transaction: Transaction): CategorizedTransaction {
    return {
        ...transaction,
        category: matchCategory(transaction),
    };
}

export function categorize(transactions: Transaction[]): CategorizedTransaction[] {
    return transactions.map(categorizeOne);
}
