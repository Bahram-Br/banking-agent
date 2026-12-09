export type Transaction = {
    date: string;
    description: string;
    amountCents: number;
}

export type Category =
    | "Groceries"
    | "Dining"
    | "Transport"
    | "Shopping"
    | "Bills"
    | "Income"
    | "Transfer"
    | "Other";

export type CategorizedTransaction = Transaction & {
    category: Category;
}

export type MonthlySummary = {
    month: string; 
    incomeCents: number;
    spendingCents: number;
    netCents: number;
    byCategory: Partial<Record<Category, number>>;
};
