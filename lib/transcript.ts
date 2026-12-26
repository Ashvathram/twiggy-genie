import type { Step } from "./gemini";

// One line of the chat as the screen shows it.
export type Entry =
  | { type: "user"; text: string }
  | { type: "genie"; text: string }
  | { type: "tool"; name: string; input: unknown; output: string; ok: boolean };

// Turns a saved conversation back into lines for the screen.
export function toEntries(steps: Step[]): Entry[] {
  const entries: Entry[] = [];
  for (const step of steps) {
    if (step.type === "user_input" || step.type === "model_output") {
      const text = (step.content ?? [])
        .map((part) => (part.type === "text" ? part.text : ""))
        .join("");
      if (!text.trim()) continue;
      entries.push({
        type: step.type === "user_input" ? "user" : "genie",
        text,
      });
    } else if (step.type === "function_result") {
      const call = steps.find(
        (other) => other.type === "function_call" && other.id === step.call_id,
      );
      const [part] = Array.isArray(step.result) ? step.result : [];
      entries.push({
        type: "tool",
        name: step.name ?? "",
        input: call?.type === "function_call" ? call.arguments : {},
        output: part?.type === "text" ? part.text : "",
        ok: !step.is_error,
      });
    }
  }
  return entries;
}

// True when Genie has just shown a preview, so the slip can offer a yes button.
export function isWaitingForYes(entries: Entry[]) {
  const latest = entries.slice(
    entries.findLastIndex((entry) => entry.type === "user"),
  );
  const last = latest.findLast((entry) => entry.type === "tool" && entry.ok);
  if (last?.type !== "tool") return false;
  return (
    last.name === "preview_order" ||
    (last.name === "place_order" && last.output.includes("NEEDS_SECOND_YES"))
  );
}
