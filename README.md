# Banking Agent

[![CI](https://github.com/Bahram-Br/banking-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/Bahram-Br/banking-agent/actions/workflows/ci.yml)

A small command-line agent that answers questions about a bank statement. It uses LLM tool calling: the model decides which tool to run, and plain TypeScript code does the math.

Ask things like "How much did I spend on groceries in November?" or "What was my net cash flow each month?"

## Features

The agent has three tools (see `src/tools/registry.ts`):

| Tool | What it does |
| --- | --- |
| `load_statement` | Reads a statement CSV and returns the transactions. |
| `categorize` | Puts each transaction in a category: Groceries, Dining, Transport, Shopping, Bills, Income, Transfer or Other. Keyword rules run first. Rows that end up in `Other` are sent to the LLM as a fallback. |
| `monthly_summary` | Returns income, spending, net and a total per category for each month. |

The CLI prints each tool the model calls, so you can see tool calling at work:

```
> how much did I spend in 2026-11?
[tool] monthly_summary {"filePath":"data/sample_transactions.csv","month":"2026-11"}
```

The tool-call loop runs up to 10 rounds per question.

## Design choice

The numbers are never calculated by the LLM. Totals come from deterministic code (`categorize` and `monthlySummary`), and the LLM only chooses the tools and explains the results. This keeps the money amounts exact and easy to test.

Rules the code follows:

- Amounts are stored as integer cents, so there are no floating-point errors.
- Categories come from keyword rules first. The first matching rule wins. The LLM is only a fallback for rows the rules leave in `Other`, and a guess is used only if it is one of the known categories. If the LLM fails or answers badly, the row stays `Other`. Short words like `bp`, `shell` and `metro` must match as whole words.
- Only the `Income` category counts as income. A positive amount with no matching keyword (for example a refund) goes to `Other`.
- A refund in a spending category reduces spending for that month.
- `Transfer` (Zelle, card payments, moves between your own accounts) is left out of income and spending, but it still shows in the category totals.

## Project structure

```
src/
  cli.ts               CLI: one-shot question or interactive prompt, tool-call loop
  agent.ts             Tool-call loop that returns an execution trace
  config.ts            Reads API settings from env vars or a config file
  proxyFetch.ts        Fetch wrapper for proxies that send the wrong content type
  types.ts             Transaction, Category and MonthlySummary types
  mcp/server.ts        MCP stdio server for the same three tools
  tools/
    loadStatement.ts   CSV reader
    categorize.ts      Keyword rules for categories
    llmFallback.ts     LLM fallback for rows the rules leave in Other
    monthlySummary.ts  Monthly totals
    registry.ts        Tool definitions (JSON schemas) and runTool
eval/
  golden.json          Golden questions and expected amounts
  cli.ts               Offline or live evaluation runner
  validators/          Tool, financial, hallucination and consistency checks
scripts/
  generate_spending_report.ts   Builds an HTML report from a CSV
  find_subscriptions.ts         Finds recurring charges
  compare_months.ts             Compares two months
tests/                 Vitest unit tests, one file per module
data/
  sample_transactions.csv       Sample statement you can run right away
  private/                      Your own statements (git-ignored)
```

## Setup

You need Node.js 22.12 or newer.

```bash
npm install
cp .env.example .env
```

Then open `.env` and set `OPENAI_API_KEY`. If your provider is not OpenAI, also set `OPENAI_BASE_URL` and `OPENAI_MODEL`.

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.

Settings are read in this order: environment variables (including `.env`), then an optional JSON config file when `CONFIG_PATH` points to one (with `token`, `proxyBaseUrl` and `model`), then the defaults. If `CONFIG_PATH` is empty, no config file is read.

You can use your own API key from any OpenAI-compatible provider. Put the key in `.env` as `OPENAI_API_KEY`. If the provider is not OpenAI, also set `OPENAI_BASE_URL` and `OPENAI_MODEL`. Use `CONFIG_PATH` only if you keep those settings in a JSON file instead.

## Usage

Ask one question:

```bash
npm start -- "How much did I spend on groceries?"
```

Or start the interactive prompt (type `exit` to quit):

```bash
npm start
```

By default the agent uses `data/sample_transactions.csv`. To use your own file, tell the agent its path in the question.

### Spending report

Build an HTML report with monthly totals and a table of transactions:

```bash
npm run report
npm run report -- path/to/statement.csv path/to/report.html
```

With no arguments it reads the sample data and writes `report/monthly_spending.html`. The `report/` folder is git-ignored.

### Other scripts

These scripts use the keyword rules only. They do not call the LLM.

```bash
npm run subscriptions
npm run compare
npm run compare -- 2026-10 2026-11
```

`npm run subscriptions` lists merchants that charge a similar amount in two or more months. `npm run compare` compares two months. With no months, it compares the two most recent months.

## CSV format

A header row, then one transaction per line. Amounts are in dollars. Spending is negative and money in is positive.

```csv
date,description,amount
2026-10-01,OAK STREET RENT,-1450.00
2026-10-05,PAYROLL DEPOSIT,1850.00
```

The reader splits on commas, so descriptions must not contain commas or quotes.

## Privacy

Keep your real statements in `data/private/`. That folder is in `.gitignore`, so it is never committed. The same goes for `.env` and the generated `report/` folder. Do not paste real account data into issues or pull requests.

## Testing

```bash
npm test
npm run typecheck
```

Tests use [Vitest](https://vitest.dev/). Each tool has its own unit tests. They cover the keyword rules, refunds, transfers, the CSV reader, the tool registry and the config loader. The tests run against the sample CSV, so they do not need an API key or network access. The LLM fallback tests use a mocked LLM instead of calling the real one.

## Evaluation

The agent is scored against a golden dataset in `eval/golden.json`. Each case checks:

1. **Execution trace** — every tool call, argument, result and timing is recorded.
2. **Tool selection** — totals questions must call `monthly_summary`.
3. **Financial answer** — the reply must contain the ground-truth amount from the sample statement.
4. **Hallucination** — amounts that do not appear in the statement or tool results fail the case.

```bash
# Check that the golden dataset and validators load
npm run eval:offline

# Run the live agent, write report/evaluation.html
npm run eval:live

# Repeat each case 3 times and compare models
npm run eval:live -- --consistency=3 --models=gpt-4o,gpt-4o-mini
```

Live evaluation needs an API key. Without a key, `npm test` still runs the offline validator, trace and MCP tests, and skips the live LLM case.

GitHub Actions runs the unit tests on every push. The Evaluation workflow can be started by hand, and it also runs weekly. If `OPENAI_API_KEY` is stored as a repository secret, that workflow writes an HTML report artifact.

## MCP

The same three tools are available over MCP stdio:

```bash
npm run mcp
```

`tests/mcp.test.ts` starts that server, lists the tools and calls `load_statement`.

## Roadmap

- `searchTransactions` tool to find transactions by text, amount or date.
- `compareMonths` tool to compare two months.
- More robust CSV parsing (quoted fields, other bank formats).

## License

MIT. See [LICENSE](LICENSE).
