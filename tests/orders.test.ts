import { describe, expect, test } from "vitest";
import { addToCart, updateCartItem, viewCart } from "@/lib/cart";
import { query } from "@/lib/db";
import { orderStatus, orderTimeline } from "@/lib/delivery";
import {
  cancelOrder,
  listOrders,
  placeOrder,
  previewOrder,
  trackOrder,
} from "@/lib/orders";
import { updateProfile, type User } from "@/lib/users";
import { expectRefusal, newUser } from "./helpers";

async function userWithCart(quantity = 1) {
  const user = await newUser();
  await addToCart(user, "D0001", quantity); // ₹343 each
  return user;
}

async function placedOrder(user: User) {
  const { confirmation_id } = await previewOrder(user);
  const result = await placeOrder(user, confirmation_id);
  if (result.status !== "PLACED") throw new Error("The order was not placed.");
  return result.order_id;
}

describe("placing an order", () => {
  test("preview, then yes, places the order and empties the cart", async () => {
    const user = await userWithCart();
    const preview = await previewOrder(user);
    expect(preview).toMatchObject({
      total: 343,
      needs_second_yes: false,
      deliver_to: "1 Test Road, City centre, Bengaluru",
    });
    expect(await listOrders(user)).toEqual([]); // a preview orders nothing

    const result = await placeOrder(user, preview.confirmation_id);
    expect(result.status).toBe("PLACED");
    expect((await viewCart(user)).items).toEqual([]);
    expect(await listOrders(user)).toHaveLength(1);
  });

  test("made-up, stolen, used and expired confirmation ids place nothing", async () => {
    const [user, thief] = [await userWithCart(), await userWithCart()];
    await expectRefusal(placeOrder(user, "yes"), "CONFIRMATION_INVALID");

    const { confirmation_id } = await previewOrder(user);
    await expectRefusal(
      placeOrder(thief, confirmation_id),
      "CONFIRMATION_INVALID",
    );

    await query("update previews set expires_at = now() where id = $1", [
      confirmation_id,
    ]);
    await expectRefusal(
      placeOrder(user, confirmation_id),
      "CONFIRMATION_EXPIRED",
    );
    expect(await listOrders(user)).toEqual([]);

    const second = await previewOrder(user);
    await placeOrder(user, second.confirmation_id);
    await addToCart(user, "D0001");
    await expectRefusal(
      placeOrder(user, second.confirmation_id),
      "CONFIRMATION_INVALID",
    );
    expect(await listOrders(user)).toHaveLength(1);
    expect(await listOrders(thief)).toEqual([]);
  });

  test("sending the same confirmation twice at once places one order", async () => {
    const user = await userWithCart();
    const { confirmation_id } = await previewOrder(user);
    await Promise.allSettled(
      [1, 2, 3].map(() => placeOrder(user, confirmation_id)),
    );
    expect(await listOrders(user)).toHaveLength(1);
  });

  test("a cart changed after the preview needs a new preview", async () => {
    const user = await userWithCart();
    const { confirmation_id } = await previewOrder(user);
    await updateCartItem(user, "D0001", 2);
    await expectRefusal(placeOrder(user, confirmation_id), "CART_CHANGED");
  });

  test("an empty cart can't be previewed", async () => {
    await expectRefusal(previewOrder(await newUser()), "EMPTY_CART");
  });

  test("an allergy added after filling the cart still stops the order", async () => {
    const user = await newUser();
    await addToCart(user, "D0003"); // has gluten
    const { confirmation_id } = await previewOrder(user);
    const allergic = { ...user, allergens: ["gluten" as const] };
    await updateProfile(user.id, allergic);
    await expectRefusal(previewOrder(allergic), "ALLERGEN");
    await expectRefusal(placeOrder(allergic, confirmation_id), "ALLERGEN");
  });
});

describe("orders above ₹2,000", () => {
  test("need a second yes with a new confirmation id", async () => {
    const user = await userWithCart(6); // ₹2,058
    const preview = await previewOrder(user);
    expect(preview.needs_second_yes).toBe(true);

    const first = await placeOrder(user, preview.confirmation_id);
    if (first.status !== "NEEDS_SECOND_YES")
      throw new Error("It did not ask again.");
    expect(await listOrders(user)).toEqual([]);
    await expectRefusal(
      placeOrder(user, preview.confirmation_id),
      "CONFIRMATION_INVALID",
    );

    const second = await placeOrder(user, first.confirmation_id);
    expect(second.status).toBe("PLACED");
    expect(await listOrders(user)).toHaveLength(1);
  });

  test("the second yes doesn't cover a cart that grew in between", async () => {
    const user = await userWithCart(6);
    const first = await placeOrder(
      user,
      (await previewOrder(user)).confirmation_id,
    );
    if (first.status !== "NEEDS_SECOND_YES")
      throw new Error("It did not ask again.");
    await updateCartItem(user, "D0001", 20);
    await expectRefusal(
      placeOrder(user, first.confirmation_id),
      "CART_CHANGED",
    );
  });
});

describe("after ordering", () => {
  test("an order moves through every stage in order", () => {
    const order = {
      placed_at: new Date("2026-12-27T12:00:00Z"),
      cancelled_at: null,
    };
    const after = (seconds: number) =>
      new Date(order.placed_at.getTime() + seconds * 1000);
    expect(
      [0, 20, 45, 105, 180, 9999].map((s) => orderStatus(order, after(s))),
    ).toEqual([
      "PLACED",
      "ACCEPTED",
      "PREPARING",
      "OUT_FOR_DELIVERY",
      "DELIVERED",
      "DELIVERED",
    ]);
    expect(
      orderTimeline(order, after(50)).map((stage) => stage.status),
    ).toEqual(["PLACED", "ACCEPTED", "PREPARING"]);
  });

  test("only the owner can track or cancel an order", async () => {
    const user = await userWithCart();
    const orderId = await placedOrder(user);
    const other = await newUser();
    await expectRefusal(trackOrder(other, orderId), "NOT_FOUND");
    await expectRefusal(cancelOrder(other, orderId), "NOT_FOUND");
    expect(await trackOrder(user, orderId)).toMatchObject({
      status: "PLACED",
      total: 343,
    });
  });

  test("an order can be cancelled until it leaves the restaurant", async () => {
    const user = await userWithCart();
    const orderId = await placedOrder(user);
    expect((await cancelOrder(user, orderId)).status).toBe("CANCELLED");
    await expectRefusal(cancelOrder(user, orderId), "TOO_LATE_TO_CANCEL");

    await addToCart(user, "D0001");
    const lateId = await placedOrder(user);
    await query(
      "update orders set placed_at = now() - interval '2 minutes' where id = $1",
      [lateId],
    );
    await expectRefusal(cancelOrder(user, lateId), "TOO_LATE_TO_CANCEL");
    expect((await trackOrder(user, lateId)).status).toBe("OUT_FOR_DELIVERY");
  });
});
