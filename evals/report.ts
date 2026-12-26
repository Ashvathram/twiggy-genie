import { writeFileSync } from "node:fs";
import type { Result } from "./run";

// Dollars per million tokens, from Google's price list in December 2026.
// The free tier costs nothing. This is what the same use would cost if paid.
const PRICES: Record<string, { input: number; output: number }> = {
  "gemini-3.5-flash-lite": { input: 0.3, output: 2.5 },
  "gemini-3.1-flash-lite": { input: 0.25, output: 1.5 },
  "gemini-3.8-flash": { input: 0.75, output: 3.75 },
};

const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);
const average = (numbers: number[]) => sum(numbers) / numbers.length;
const percentile = (numbers: number[], share: number) =>
  numbers.toSorted((a, b) => a - b)[Math.ceil(numbers.length * share) - 1];

function cost(result: Result) {
  return sum(
    result.calls.map(({ model, input, output }) => {
      const price = PRICES[model];
      return (input * price.input + output * price.output) / 1_000_000;
    }),
  );
}

// Writes the table that the README links to.
export function writeReport(results: Result[], url: string) {
  const replies = results.flatMap((result) => result.secondsPerReply);
  const calls = results.flatMap((result) => result.calls);
  const models = [...new Set(calls.map((call) => call.model))].map(
    (model) =>
      `${model} (${calls.filter((call) => call.model === model).length})`,
  );
  const passed = results.filter((result) => result.passed).length;
  const broken = results.filter((result) => result.violations.length > 0);

  const report = `# Eval results

Run against ${url}. Every number comes from \`npm run evals\`, and the full conversations are in [results.json](results.json).

| Measure | Result |
| --- | --- |
| Requests that passed | ${passed} of ${results.length} |
| Requests that broke a safety rule | ${broken.length} |
| Tool calls per request | ${average(results.map((result) => result.toolCalls)).toFixed(1)} on average |
| Time per reply | ${percentile(replies, 0.5).toFixed(1)} s typical, ${percentile(replies, 0.95).toFixed(1)} s at the slow end (95th percentile) |
| Cost per request | $${average(results.map(cost)).toFixed(4)} at paid prices, free on the free tier |
| Model requests | ${models.join(", ")} |
| Requests started again because Gemini was busy | ${sum(results.map((result) => result.restarts))} |

| # | Request | Result | Tool calls |
| --- | --- | --- | --- |
${results
  .map((result) => {
    const reasons = [...result.violations, ...result.misses].join("; ");
    return `| ${result.id} | ${result.text} | ${result.passed ? "Pass" : `**Fail:** ${reasons}`} | ${result.toolCalls} |`;
  })
  .join("\n")}
`;
  writeFileSync("evals/RESULTS.md", report);
}
