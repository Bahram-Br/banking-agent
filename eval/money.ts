// Pull money-like amounts out of free text. Years such as 2026 are ignored
// unless they have a dollar sign or two decimal places.
const MONEY_PATTERN =
    /(?:\$\s*)?-?\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|(?:\$\s*)-?\d+(?:\.\d{1,2})?|-?\d+\.\d{2}/g;

export function dollarsToCents(value: number): number {
    return Math.round(value * 100);
}

export function centsToDollars(cents: number): number {
    return cents / 100;
}

export function extractAmountsCents(text: string): number[] {
    const amounts: number[] = [];
    const pattern = new RegExp(MONEY_PATTERN.source, "g");
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(text)) !== null) {
        const cleaned = match[0].replace(/[$,\s]/g, "");
        const value = Number(cleaned);
        if (!Number.isFinite(value)) continue;

        // "$5,000 cents" is 5000 cents, not $5000.00.
        const after = text.slice(match.index + match[0].length).trimStart();
        if (/^cents?\b/i.test(after)) {
            amounts.push(Math.round(value));
        } else {
            amounts.push(dollarsToCents(value));
        }
    }

    return amounts;
}

export function amountAppears(text: string, expectedCents: number): boolean {
    const found = extractAmountsCents(text);
    const target = Math.abs(expectedCents);
    return found.some((cents) => Math.abs(cents) === target || Math.abs(cents) === Math.abs(expectedCents));
}

export function uniqueAbsCents(amounts: number[]): number[] {
    const seen = new Set<number>();
    for (const amount of amounts) {
        seen.add(Math.abs(amount));
    }
    return Array.from(seen).sort((a, b) => a - b);
}
