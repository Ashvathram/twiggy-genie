import { describe, expect, test } from "vitest";
import { addToCart } from "@/lib/cart";
import { query } from "@/lib/db";
import { cancelOrder, placeOrder, previewOrder } from "@/lib/orders";
import { getUsual } from "@/lib/usual";
import type { User } from "@/lib/users";
import { newUser } from "./helpers";

async function order(user: User, dishId: string, quantity = 1) {
  await addToCart(user, dishId, quantity);
  const { confirmation_id } = await previewOrder(user);
  const placed = await placeOrder(user, confirmation_id);
  if (placed.status !== "PLACED") throw new Error("Order wasn't placed");
  return placed.order_id;
}

describe("the usual", () => {
  test("puts the dish ordered most often first, in its usual quantity", async () => {
    const user = await newUser();
    await order(user, "D0001", 2);
    await order(user, "D0001", 2);
    await order(user, "D0001", 1);
    await order(user, "D0002");

    const { dishes, note } = await getUsual(user);
    expect(dishes[0]).toMatchObject({
      dish_id: "D0001",
      times_ordered: 3,
      usual_quantity: 2,
      problem: null,
    });
    expect(dishes).toHaveLength(2);
    expect(note).toBeNull();
  });

  test("ignores cancelled orders and other people's", async () => {
    const [user, other] = [await newUser(), await newUser()];
    await cancelOrder(user, await order(user, "D0001"));
    await order(other, "D0002");

    const { dishes, note } = await getUsual(user);
    expect(dishes).toEqual([]);
    expect(note).toContain("haven't ordered");
  });

  test("warns when the user has since become allergic to it", async () => {
    const user = await newUser();
    await order(user, "D0003");
    await query("update users set allergens = '{tree_nut}' where id = $1", [
      user.id,
    ]);
    const { dishes } = await getUsual({ ...user, allergens: ["tree_nut"] });
    expect(dishes[0].problem).toContain("tree nut");
  });
});
