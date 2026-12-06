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
