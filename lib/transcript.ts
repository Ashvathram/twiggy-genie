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

// The confirmation id of the order Genie has just shown, if it is waiting for
// a yes. Any later message, or a change to the cart, means it isn't.
export function waitingConfirmation(entries: Entry[]): string | null {
  const latest = entries.slice(
    entries.findLastIndex((entry) => entry.type === "user"),
  );
  const last = latest.findLast((entry) => entry.type === "tool" && entry.ok);
  if (last?.type !== "tool") return null;
  const isWaiting =
    last.name === "preview_order" ||
    (last.name === "place_order" && last.output.includes("NEEDS_SECOND_YES"));
  return isWaiting ? JSON.parse(last.output).confirmation_id : null;
}

// Lets the slip offer a yes button.
export const isWaitingForYes = (entries: Entry[]) =>
  waitingConfirmation(entries) !== null;

// What the slip's button sends. Code answers this one, without the AI.
export const CHECK_OUT = "That's everything. Show me the order.";

const YES =
  "yes yeah yea yep yup ya ok okay sure confirm confirmed haan हाँ हां".split(
    " ",
  );
const FILLER = "please place the order it go ahead do that ji जी".split(" ");

// True for "Yes, place the order" or "ok sure", and nothing more complicated.
// "Yes but make it two" has other words in it, so the AI reads that one.
export function isPlainYes(message: string) {
  const words = message.toLowerCase().match(/[\p{L}\p{M}\p{N}?]+/gu) ?? [];
  return (
    words.some((word) => YES.includes(word)) &&
    words.every((word) => YES.includes(word) || FILLER.includes(word))
  );
}
