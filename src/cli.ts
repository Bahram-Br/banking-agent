import readline from "node:readline/promises";
import dotenv from "dotenv";
import { runAgent } from "./agent";

dotenv.config({ quiet: true });

async function answer(question: string): Promise<string> {
    const trace = await runAgent(question, { logTools: true });
    if (trace.error) {
        throw new Error(trace.error);
    }
    return trace.finalAnswer;
}

async function main(): Promise<void> {
    const args = process.argv.slice(2);

    // One-shot mode: tsx src/cli.ts "how much did I spend on groceries?"
    if (args.length > 0) {
        console.log(await answer(args.join(" ")));
        return;
    }

    // Interactive REPL mode
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

    console.log("Banking agent ready. Type a question (or 'exit' to quit).");
    try {
        while (true) {
            const input = (await rl.question("> ")).trim();
            if (input === "") continue;
            if (input.toLowerCase() === "exit" || input.toLowerCase() === "quit") break;

            try {
                console.log(await answer(input));
            } catch (err) {
                console.error("Error:", err instanceof Error ? err.message : err);
            }
        }
    } finally {
        rl.close();
    }
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
