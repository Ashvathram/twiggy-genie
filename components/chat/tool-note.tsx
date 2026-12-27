import type { Entry } from "@/lib/transcript";

type Note = Extract<Entry, { type: "tool" }>;

// A line in the margin saying what Genie just did. Open it to see the tool,
// what Genie sent to it and what came back.
export function ToolNote({ note }: { note: Note }) {
  return (
    <details className="mt-2 border-l-2 border-rule pl-3 text-sm text-muted">
      <summary
        className={`cursor-pointer list-none hover:underline ${note.ok ? "" : "font-medium text-warning"}`}
      >
        {describe(note)}
      </summary>
      <pre className="mt-2 max-h-72 overflow-auto rounded-xl bg-page p-3 font-mono text-xs whitespace-pre-wrap text-ink">
        {`${note.name}(${pretty(note.input)})\n\n${pretty(note.output)}`}
      </pre>
    </details>
  );
}

function describe({ name, input, output, ok }: Note) {
  // A refusal reads "ALLERGEN: Rava Upma contains gluten…". Drop the code.
  if (!ok) return `Stopped. ${output.replace(/^[A-Z_]+: /, "")}`;

  const sent = input as Record<string, unknown>;
  const got = JSON.parse(output);
  const dishName = () =>
    got.items.find((item: { dish_id: string }) => item.dish_id === sent.dish_id)
      ?.name;

  switch (name) {
    case "search_restaurants":
      return `Searched ${describeSearch(sent)}. ${count(got.total_restaurants, "restaurant")} found.`;
    case "get_menu":
      return `Read the menu at ${got.name}.`;
    case "get_usual_order":
      return got.dishes.length > 0
        ? `Looked up your usual. ${got.dishes[0].name}.`
        : "Looked for your usual. No past orders.";
    case "add_to_cart":
      return `Wrote down ${dishName()}.`;
    case "update_cart_item":
      return sent.quantity === 0
        ? "Crossed out a dish."
        : `Changed ${dishName()} to ${sent.quantity}.`;
    case "view_cart":
      return "Read the slip back.";
    case "preview_order":
      return `Checked the order. ₹${got.total}.`;
    case "place_order":
      return got.status === "PLACED"
        ? "Placed the order."
        : "Large order, so a second yes is needed.";
    case "track_order":
      return "Checked on the order.";
    case "cancel_order":
      return "Cancelled the order.";
    default:
      return name;
  }
}

function describeSearch(sent: Record<string, unknown>) {
  const parts = [
    sent.query ? `for “${sent.query}”` : "the city",
    sent.cuisine && `in ${sent.cuisine}`,
    sent.veg_only && "veg only",
    sent.min_spice && `spice ${sent.min_spice} or more`,
    sent.max_price && `under ₹${sent.max_price}`,
    sent.max_eta_minutes && `within ${sent.max_eta_minutes} minutes`,
    sent.min_rating && `rated ${sent.min_rating} or more`,
  ];
  return parts.filter(Boolean).join(", ");
}

function count(number: number, noun: string) {
  return `${number} ${noun}${number === 1 ? "" : "s"}`;
}

function pretty(value: unknown) {
  if (typeof value !== "string") return JSON.stringify(value, null, 2);
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}
