import type { Category, CategorizedTransaction, Transaction } from "../types";

type Rule = {
    category: Category;
    // Matches at the start of a word, so "wendy" finds "WENDYS 1234" but "uber" does not find "SUBERB".
    keywords: string[];
    // Short or common words that must match as a whole word, so "bp" does not find "BPS" and "metro" does not find "METROPARKS".
    wholeWords?: string[];
};

// First matching rule wins, so the order matters. Keywords are compared in lowercase.
const CATEGORY_RULES: Rule[] = [
    // Specific merchants first, so they win over broader keywords further down.
    { category: "Groceries", keywords: ["restaurant depot"] },
    { category: "Transport", keywords: ["costco gas", "sams club fuel"] },
    {
        category: "Groceries",
        keywords: [
            "kroger", "whole foods", "trader joe", "aldi", "publix", "safeway", "grocery",
            "costco", "sams club", "sam's club", "sam s club", "meijer", "giant eagle", "wegmans",
            "food lion", "instacart",
            "cam international market", "park to shop", "dayou international market", "kirin asian mart",
            "yasmin international market", "medina world market", "west olentangy groc", "ali's meat market",
            "istanbul supermarket", "enaya mart",
        ],
    },
    {
        category: "Dining",
        keywords: [
            "starbucks", "mcdonald", "chipotle", "dunkin", "doordash", "uber eats", "grubhub", "restaurant", "cafe",
            "wendy", "taco bell", "chick-fil-a", "chick fil a", "chickfila", "burger king", "panera", "popeyes",
            "domino", "pizza", "papa john", "little caesars", "panda express", "five guys", "jimmy john",
            "jersey mike", "tim hortons", "dairy queen", "krispy kreme", "coffee",
            "little caesar's", "dave's hot chicken", "daves hot chicken", "shawerma bite", "halal munchies",
            "raising cane", "al manakeesh", "kung fu noodle", "fado irish pub", "archie's drive-in",
            "waffle house", "noori chicken", "high eats", "south hi carryout", "tajine house",
            "stauf's north", "sbarro", "365 retail markets", "mr tea",
            "canteen at midtown", "continental canteen",
        ],
        wholeWords: ["subway", "kfc", "arby", "arbys"],
    },
    {
        category: "Transport",
        keywords: [
            "exxon", "chevron", "gas station", "uber", "lyft", "parking", "sunoco", "speedway", "sheetz",
            "wawa", "circle k", "fuel", "ezpass", "e-zpass", "turnpike", "amtrak", "airlines",
            "parkcolumbus", "campusparc", "illinois tollway", "love's travel", "metropolis",
            "tommy's express", "tsunami express", "u-haul", "germain toyota", "tuffy auto", "autozone",
            "ctl",
        ],
        wholeWords: ["shell", "bp", "metro", "marathon", "mobil"],
    },
    {
        category: "Shopping",
        keywords: [
            "amazon", "best buy", "bestbuy", "target", "walmart", "wal-mart", "wayfair", "ebay", "etsy",
            "home depot", "lowes", "lowe's", "ikea", "tj maxx", "marshalls", "kohl", "macy", "old navy",
            "dollar tree", "dollar general", "cvs", "walgreens", "cengage",
            "champs sports", "adidas", "nike", "tanger outlets", "home once more", "at home",
            "columbia sportswear", "michaels", "vitalsource", "zybooks",
            "smoke shop", "smoke & vape", "smoke palace", "vape super center", "tobacco",
        ],
        wholeWords: ["steam"],
    },
    {
        category: "Bills",
        keywords: [
            "netflix", "spotify", "hulu", "water bill", "power", "electric", "utility", "verizon", "at&t",
            "comcast", "xfinity", "t-mobile", "arlington", "insurance", "geico", "state farm", "allstate",
            "oscar health", "spectrum", "wickford woods", "columbus st com coll", "cashier@cscc",
            "nurx", "antidote health", "google one", "cydeo", "university of tulsa", "uscis",
            "interest charged", "ohio bureau of motor vehicles",
        ],
        wholeWords: ["rent", "apple"],
    },
    {
        category: "Income",
        keywords: ["payroll", "salary", "paycheck", "direct dep", "teammember", "cashreward", "bankamerideals", "irs treas", "taxrefunds"],
    },
    {
        category: "Transfer",
        keywords: ["zelle", "venmo", "cash app", "wire transfer", "transfer", "payment to crd", "payment from chk", "robinhood", "online scheduled payment", "atm"],
    },
];

function escapeRegExp(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Build each matcher once, when the file loads.
const COMPILED_RULES = CATEGORY_RULES.map((rule) => {
    const patterns = [
        ...rule.keywords.map((keyword) => `(?<![a-z])${escapeRegExp(keyword)}`),
        ...(rule.wholeWords ?? []).map((word) => `(?<![a-z])${escapeRegExp(word)}(?![a-z])`),
    ];
    return { category: rule.category, pattern: new RegExp(patterns.join("|")) };
});

function matchCategory(transaction: Transaction): Category {
    const description = transaction.description.toLowerCase();

    for (const rule of COMPILED_RULES) {
        if (rule.pattern.test(description)) {
            return rule.category;
        }
    }

    // No keyword matched. Money in could be a refund or anything else,
    // so it is not guessed as Income. Only the Income keywords make Income.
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