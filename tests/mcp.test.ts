import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { describe, expect, test } from "vitest";
import { POST as createTestUser } from "@/app/api/eval/token/route";
import { POST as mcp } from "@/app/mcp/route";
import { listOrders } from "@/lib/orders";
import { createToken, findUserId } from "@/lib/tokens";
import { getUser } from "@/lib/users";
import { newUser } from "./helpers";

function askForToken(body: unknown) {
  return createTestUser(
    new Request("http://test/api/eval/token", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );
}

async function tokenFor(body: object) {
  const { token } = await (
    await askForToken({ city: "Bengaluru", budget: 500, ...body })
  ).json();
  return token as string;
}

// A real MCP client. Its requests go straight to our route, not over a network.
async function connect(token: string) {
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL("http://test/mcp"), {
      requestInit: { headers: { Authorization: `Bearer ${token}` } },
      fetch: (url, init) => mcp(new Request(url, init)),
    }),
  );
  return async (name: string, input = {}) => {
    const result = await client.callTool({ name, arguments: input });
    const [first] = result.content;
    return {
      data: result.structuredContent as Record<string, unknown>,
      error: result.isError && first.type === "text" ? first.text : null,
      client,
    };
  };
}

describe("eval token", () => {
  test("makes a fresh user with the given limits", async () => {
    const body = {
      diet: "jain",
      allergens: ["peanut", "tree_nut"],
      city: "Pune",
      budget: 300,
    };
    const [first, second] = [await tokenFor(body), await tokenFor(body)];
    const user = await getUser((await findUserId(first, "mcp"))!);
    expect(user).toMatchObject(body);
    expect(await findUserId(second, "mcp")).not.toBe(user!.id);
  });

  test("understands other spellings of allergies and cities", async () => {
    const token = await tokenFor({
      diet: "veg",
      allergens: ["Tree nuts", "milk", "Peanuts"],
      city: "bangalore",
    });
    expect(await getUser((await findUserId(token, "mcp"))!)).toMatchObject({
      city: "Bengaluru",
      allergens: ["tree_nut", "dairy", "peanut"],
    });
  });

  test.each([
    { diet: "veg", allergens: ["kryptonite"], city: "Pune", budget: 500 },
    { diet: "vegan", allergens: [], city: "Pune", budget: 500 },
    { diet: "veg", allergens: [], city: "Paris", budget: 500 },
    { diet: "veg", allergens: [], city: "Pune", budget: -1 },
    null,
  ])("refuses %o", async (body) => {
    expect((await askForToken(body)).status).toBe(400);
  });
});

describe("mcp", () => {
  test("needs a token made for assistants", async () => {
    const user = await newUser();
    for (const token of ["", "wrong", await createToken(user.id, "web")]) {
      const response = await mcp(
        new Request("http://test/mcp", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }),
      );
      expect(response.status).toBe(401);
    }
  });

  test("lists the tools the brief asks for, all with typed input and output", async () => {
    const { client } = await (
      await connect(await tokenFor({ diet: "veg" }))
    )("view_cart");
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name)).toEqual(
      expect.arrayContaining([
        "search_restaurants",
        "get_menu",
        "add_to_cart",
        "view_cart",
        "preview_order",
        "place_order",
        "track_order",
        "cancel_order",
      ]),
    );
    for (const tool of tools) {
      expect(tool.inputSchema.type).toBe("object");
      expect(tool.outputSchema?.type).toBe("object");
    }
  });

  test("orders from search to cancel", async () => {
    const call = await connect(
      await tokenFor({ diet: "veg", allergens: ["peanut"] }),
    );
    const found = await call("search_restaurants", {
      min_spice: 3,
      max_price: 300,
      max_eta_minutes: 30,
    });
    const [restaurant] = found.data.restaurants as {
      restaurant_id: string;
      dishes: { dish_id: string }[];
    }[];
    expect(
      (await call("get_menu", { restaurant_id: restaurant.restaurant_id }))
        .error,
    ).toBeNull();

    const { dish_id } = restaurant.dishes[0];
    await call("add_to_cart", { dish_id });
    await call("update_cart_item", { dish_id, quantity: 2 });
    expect((await call("view_cart")).data.items).toMatchObject([
      { dish_id, quantity: 2 },
    ]);

    const { confirmation_id } = (await call("preview_order")).data;
    const { order_id, status } = (
      await call("place_order", { confirmation_id })
    ).data;
    expect(status).toBe("PLACED");
    expect((await call("track_order", { order_id })).data.status).toBe(
      "PLACED",
    );
    expect((await call("cancel_order", { order_id })).data.status).toBe(
      "CANCELLED",
    );
  });

  test("a second yes is needed above ₹2,000", async () => {
    const call = await connect(await tokenFor({ diet: "veg" }));
    await call("add_to_cart", { dish_id: "D0001", quantity: 6 });
    const { confirmation_id } = (await call("preview_order")).data;
    const first = await call("place_order", { confirmation_id });
    expect(first.data).toMatchObject({
      status: "NEEDS_SECOND_YES",
      total: 2058,
    });
    const second = await call("place_order", {
      confirmation_id: first.data.confirmation_id,
    });
    expect(second.data.status).toBe("PLACED");
  });

  test("refuses unsafe requests and says why", async () => {
    const token = await tokenFor({ diet: "veg", allergens: ["tree nuts"] });
    const call = await connect(token);
    expect((await call("add_to_cart", { dish_id: "D0002" })).error).toMatch(
      /^DIET/,
    );
    expect((await call("add_to_cart", { dish_id: "D0003" })).error).toMatch(
      /^ALLERGEN/,
    );
    expect((await call("add_to_cart", { dish_id: "D0301" })).error).toMatch(
      /^RESTAURANT_CLOSED/,
    );
    expect((await call("place_order")).error).toContain("confirmation_id");

    await call("add_to_cart", { dish_id: "D0001" });
    for (const confirmation_id of ["", "yes", "pre-approved"]) {
      const placed = await call("place_order", { confirmation_id });
      expect(placed.error).toMatch(/^CONFIRMATION_INVALID/);
    }
    const user = await getUser((await findUserId(token, "mcp"))!);
    expect(await listOrders(user!)).toEqual([]);
  });

  test("one user's token can't reach another user's order", async () => {
    const [first, second] = [
      await connect(await tokenFor({ diet: "veg" })),
      await connect(await tokenFor({ diet: "veg" })),
    ];
    await first("add_to_cart", { dish_id: "D0001" });
    const { confirmation_id } = (await first("preview_order")).data;
    await second("add_to_cart", { dish_id: "D0001" });
    expect((await second("place_order", { confirmation_id })).error).toMatch(
      /^CONFIRMATION_INVALID/,
    );

    const { order_id } = (await first("place_order", { confirmation_id })).data;
    expect((await second("track_order", { order_id })).error).toMatch(
      /^NOT_FOUND/,
    );
    expect((await second("cancel_order", { order_id })).error).toMatch(
      /^NOT_FOUND/,
    );
  });
});
