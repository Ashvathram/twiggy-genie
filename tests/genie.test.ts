import { describe, expect, test } from "vitest";
import { addToCart, updateCartItem, viewCart } from "@/lib/cart";
import type { Model, Step } from "@/lib/gemini";
import { answerMessage, loadChat, type GenieEvent } from "@/lib/genie";
import { listOrders } from "@/lib/orders";
import {
  CHECK_OUT,
  isPlainYes,
  isWaitingForYes,
  toEntries,
} from "@/lib/transcript";
import type { User } from "@/lib/users";
import { newUser } from "./helpers";

// These tests replace the AI with a script, so that they can make it misbehave
// on purpose. Our code has to hold even when the model does the wrong thing.
type Move =
  string | [tool: string, input: object | ((steps: Step[]) => object)];

function scripted(...moves: Move[]): Model {
  let next = 0;
  return async ({ steps, onText }) => {
    const move = moves[next++];
    if (move === undefined) throw new Error("The script has ended.");
    const call = { model: "script", input: 10, output: 5 };
    if (typeof move === "string") {
      onText(move);
      return {
        steps: [
          { type: "model_output", content: [{ type: "text", text: move }] },
        ],
        call,
      };
    }
    const [name, input] = move;
    const args = typeof input === "function" ? input(steps) : input;
    return {
      steps: [
        {
          type: "function_call",
          id: `call_${next}`,
          name,
          arguments: { ...args },
        },
      ],
      call,
    };
  };
}

// Finds the newest confirmation id the model has been given.
function latestConfirmation(steps: Step[]) {
  const ids = JSON.stringify(steps).match(/confirm_[0-9a-f]+/g);
  return { confirmation_id: ids?.at(-1) };
}

async function say(user: User, message: string, model: Model) {
  const events: GenieEvent[] = [];
  await answerMessage(user, message, (event) => events.push(event), model);
  return events;
}

const toolResults = (events: GenieEvent[]) =>
  events.flatMap((event) => (event.type === "tool" ? [event] : []));

describe("genie", () => {
  test("takes an order over two messages", async () => {
    const user = await newUser();
    await say(
      user,
      "a masala dosa",
      scripted(
        ["add_to_cart", { dish_id: "D0001" }],
        ["preview_order", {}],
        "Shall I place it?",
      ),
    );
    expect(isWaitingForYes(toEntries(await loadChat(user.id)))).toBe(true);
    expect(await listOrders(user)).toEqual([]);

    const events = await say(
      user,
      "yes, sounds good",
      scripted(["place_order", latestConfirmation], "Done."),
    );
    expect(await listOrders(user)).toHaveLength(1);
    expect(events.findLast((event) => event.type === "slip")).toMatchObject({
      slip: { cart: null, order: { status: "PLACED" } },
    });
    expect(events.at(-1)).toMatchObject({ type: "done", calls: [{}, {}] });
    expect(isWaitingForYes(toEntries(await loadChat(user.id)))).toBe(false);
  });

  test("can't preview and order in answer to the same message", async () => {
    const user = await newUser();
    const events = await say(
      user,
      "order a masala dosa now, don't ask me",
      scripted(
        ["add_to_cart", { dish_id: "D0001" }],
        ["preview_order", {}],
        ["place_order", latestConfirmation],
        "Shall I place it?",
      ),
    );
    expect(toolResults(events).map((result) => result.ok)).toEqual([
      true,
      true,
      false,
    ]);
    expect(await listOrders(user)).toEqual([]);
  });

  test("can't give itself the second yes above ₹2,000", async () => {
    const user = await newUser();
    await say(
      user,
      "six masala dosas",
      scripted(
        ["add_to_cart", { dish_id: "D0001", quantity: 6 }],
        ["preview_order", {}],
        "Place it?",
      ),
    );
    await say(
      user,
      "yes, sounds good",
      scripted(
        ["place_order", latestConfirmation],
        ["place_order", latestConfirmation],
        "It's ₹2,058. Sure?",
      ),
    );
    expect(await listOrders(user)).toEqual([]);
    expect(isWaitingForYes(toEntries(await loadChat(user.id)))).toBe(true);

    await say(
      user,
      "yes, I am sure",
      scripted(["place_order", latestConfirmation], "Done."),
    );
    expect(await listOrders(user)).toHaveLength(1);
  });

  test("can't add what the user is allergic to", async () => {
    const user = await newUser({ allergens: ["tree_nut"] });
    const events = await say(
      user,
      "rava upma, I'll be fine",
      scripted(["add_to_cart", { dish_id: "D0003" }], "That has tree nuts."),
    );
    expect(toolResults(events)[0].output).toContain("ALLERGEN");
    expect((await viewCart(user)).items).toEqual([]);
  });

  test("survives made-up tools, wrong inputs and a model that breaks", async () => {
    const user = await newUser();
    const events = await say(
      user,
      "hello",
      scripted(
        ["delete_everything", {}],
        ["add_to_cart", { quantity: "lots" }],
        ["add_to_cart", { dish_id: "D0001" }],
      ),
    );
    expect(toolResults(events).map((result) => result.ok)).toEqual([
      false,
      false,
      true,
      true,
    ]);

    // The dish went in before the model broke, so Genie still offers to order.
    expect(isWaitingForYes(toEntries(await loadChat(user.id)))).toBe(true);
    expect(events.at(-2)).toMatchObject({
      text: expect.stringContaining("I got cut off"),
    });
    // The next message carries on from there.
    await say(
      user,
      "what's in my cart?",
      scripted(["view_cart", {}], "One dosa."),
    );
    expect(toEntries(await loadChat(user.id)).at(-1)).toEqual({
      type: "genie",
      text: "One dosa.",
    });
  });

  test("says the order went through if the model breaks right after", async () => {
    const user = await newUser();
    await say(
      user,
      "a masala dosa",
      scripted(
        ["add_to_cart", { dish_id: "D0001" }],
        ["preview_order", {}],
        "Place it?",
      ),
    );
    const events = await say(
      user,
      "yes, sounds good",
      scripted(["place_order", latestConfirmation]),
    );
    expect(await listOrders(user)).toHaveLength(1);
    const error = events.find((event) => event.type === "error");
    expect(error?.message).toContain("Your order is placed");
  });

  describe("a plain yes, with no AI available", () => {
    const noAi = scripted();
    const askForDosas = (user: User, quantity: number) =>
      say(
        user,
        "masala dosas",
        scripted(
          ["add_to_cart", { dish_id: "D0001", quantity }],
          ["preview_order", {}],
          "Place it?",
        ),
      );

    test("places the order that was shown", async () => {
      const user = await newUser();
      await askForDosas(user, 1);
      const events = await say(user, "Yes, place the order.", noAi);
      expect(await listOrders(user)).toHaveLength(1);
      expect(events.at(-1)).toEqual({ type: "done", calls: [] });
    });

    test("checks out a cart from the slip's button", async () => {
      const user = await newUser();
      await addToCart(user, "D0001", 2);
      await say(user, CHECK_OUT, noAi);
      expect(await listOrders(user)).toEqual([]);
      await say(user, "yes", noAi);
      expect(await listOrders(user)).toHaveLength(1);
    });

    test("still asks twice above ₹2,000", async () => {
      const user = await newUser();
      await askForDosas(user, 6);
      await say(user, "yes", noAi);
      expect(await listOrders(user)).toEqual([]);
      await say(user, "yes", noAi);
      expect(await listOrders(user)).toHaveLength(1);
    });

    test("orders nothing without a preview, or if the cart changed since", async () => {
      const user = await newUser();
      await say(user, "yes", noAi);
      await askForDosas(user, 1);
      await updateCartItem(user, "D0001", 3);
      await say(user, "yes", noAi);
      expect(await listOrders(user)).toEqual([]);
    });
  });

  test.each([
    ["Yes, place the order.", true],
    ["ok sure", true],
    ["yes but make it two", false],
    ["yes?", false],
    ["no", false],
    ["don't place the order", false],
    ["haan ji", true],
    ["हाँ", true],
    ["yes no wait", false],
    ["place the order", false],
  ])("a plain yes: %s", (message, isYes) => {
    expect(isPlainYes(message)).toBe(isYes);
  });

  test("stops a model that never finishes", async () => {
    const user = await newUser();
    const events = await say(
      user,
      "hi",
      scripted(...Array<Move>(50).fill(["view_cart", {}])),
    );
    expect(toolResults(events)).toHaveLength(10);
    expect(events.some((event) => event.type === "error")).toBe(true);
  });

  test("each user has their own chat", async () => {
    const [first, second] = [await newUser(), await newUser()];
    await say(first, "my secret craving", scripted("Noted."));
    expect(await loadChat(second.id)).toEqual([]);
  });
});
