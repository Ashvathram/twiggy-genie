import { randomBytes } from "node:crypto";
import { checkDish, describeCart, loadCart, lockUser, type Cart } from "./cart";
import { query, transaction, type Query } from "./db";
import { canCancel, orderStatus, orderTimeline } from "./delivery";
import { Refusal } from "./errors";
import { SECOND_YES_ABOVE } from "./rules";
import type { User } from "./users";

const PREVIEW_MINUTES = 10;

const newId = (prefix: string) => `${prefix}_${randomBytes(9).toString("hex")}`;

const fullAddress = (user: User) =>
  [user.address, user.area, user.city].filter(Boolean).join(", ");

// Reads the cart and checks every dish again, because the user may have added
// an allergy, or the restaurant may have closed, since the dish went in.
async function loadCheckedCart(query: Query, user: User) {
  const rows = await loadCart(query, user.id);
  if (rows.length === 0) throw new Refusal("EMPTY_CART", "Your cart is empty.");
  for (const row of rows) checkDish(row, user);
  return describeCart(rows, user);
}

async function savePreview(
  query: Query,
  user: User,
  cart: Cart,
  isSecond: boolean,
) {
  const id = newId("confirm");
  const [row] = await query<{ expires_at: Date }>(
    `insert into previews (id, user_id, lines, total, is_second, expires_at)
     values ($1, $2, $3, $4, $5, now() + make_interval(mins => $6))
     returning expires_at`,
    [
      id,
      user.id,
      JSON.stringify(cart.items),
      cart.total,
      isSecond,
      PREVIEW_MINUTES,
    ],
  );
  return { confirmation_id: id, expires_at: row.expires_at };
}

// Shows what would be ordered and gives out the confirmation id for it.
export async function previewOrder(user: User) {
  return transaction(async (query) => {
    await lockUser(query, user.id);
    const cart = await loadCheckedCart(query, user);
    return {
      ...(await savePreview(query, user, cart, false)),
      ...cart,
      deliver_to: fullAddress(user),
      needs_second_yes: cart.total > SECOND_YES_ABOVE,
    };
  });
}

// Places the order that was previewed. For a total above ₹2,000 the first call
// orders nothing: it returns a new confirmation id for a second yes.
export async function placeOrder(user: User, confirmationId: string) {
  return transaction(async (query) => {
    await lockUser(query, user.id);

    // Another user's id gets the same answer as a made-up one.
    const [preview] = await query<{
      lines: Cart["items"];
      is_second: boolean;
      is_expired: boolean;
      used_at: Date | null;
    }>(
      `select lines, is_second, used_at, expires_at <= now() as is_expired
       from previews where id = $1 and user_id = $2`,
      [confirmationId, user.id],
    );
    if (!preview || preview.used_at) {
      throw new Refusal(
        "CONFIRMATION_INVALID",
        "That confirmation id isn't valid. Preview the order to get a new one.",
      );
    }
    if (preview.is_expired) {
      throw new Refusal(
        "CONFIRMATION_EXPIRED",
        "That confirmation id has expired. Preview the order again.",
      );
    }

    const cart = await loadCheckedCart(query, user);
    if (!sameItems(cart.items, preview.lines)) {
      throw new Refusal(
        "CART_CHANGED",
        "The cart has changed since the preview. Preview the order again.",
      );
    }

    await query("update previews set used_at = now() where id = $1", [
      confirmationId,
    ]);

    if (cart.total > SECOND_YES_ABOVE && !preview.is_second) {
      return {
        status: "NEEDS_SECOND_YES" as const,
        message: `Nothing is ordered yet. The total is ₹${cart.total}, which is above ₹${SECOND_YES_ABOVE}. Ask the user to confirm this amount, then place the order with the new confirmation id.`,
        total: cart.total,
        ...(await savePreview(query, user, cart, true)),
      };
    }

    const orderId = newId("order");
    await query(
      `insert into orders
         (id, user_id, restaurant_id, address, lines, total, eta_minutes)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      [
        orderId,
        user.id,
        cart.restaurant!.restaurant_id,
        fullAddress(user),
        JSON.stringify(cart.items),
        cart.total,
        cart.eta_minutes,
      ],
    );
    await query("delete from cart_items where user_id = $1", [user.id]);
    return {
      status: "PLACED" as const,
      message: "The order is placed.",
      total: cart.total,
      order_id: orderId,
      eta_minutes: cart.eta_minutes,
    };
  });
}

function sameItems(now: Cart["items"], previewed: Cart["items"]) {
  const summary = (items: Cart["items"]) =>
    items
      .map((item) => `${item.dish_id} x${item.quantity} at ${item.price}`)
      .sort()
      .join();
  return summary(now) === summary(previewed);
}

type OrderRow = {
  id: string;
  restaurant_name: string;
  address: string;
  lines: Cart["items"];
  total: number;
  eta_minutes: number;
  placed_at: Date;
  cancelled_at: Date | null;
};

// Always asks for the user's id too, so nobody can read another user's order.
const ORDER_SQL = `
  select o.*, r.name as restaurant_name
  from orders o join restaurants r on r.id = o.restaurant_id
  where o.user_id = $1`;

function describeOrder(row: OrderRow) {
  const status = orderStatus(row);
  return {
    order_id: row.id,
    status,
    timeline: orderTimeline(row),
    can_cancel: canCancel(status),
    restaurant: row.restaurant_name,
    deliver_to: row.address,
    items: row.lines,
    total: row.total,
    eta_minutes: row.eta_minutes,
    placed_at: row.placed_at.toISOString(),
  };
}
export type Order = ReturnType<typeof describeOrder>;

async function loadOrder(query: Query, user: User, orderId: string) {
  const [row] = await query<OrderRow>(`${ORDER_SQL} and o.id = $2`, [
    user.id,
    orderId,
  ]);
  if (!row) throw new Refusal("NOT_FOUND", `You have no order ${orderId}.`);
  return row;
}

export async function trackOrder(user: User, orderId: string) {
  return describeOrder(await loadOrder(query, user, orderId));
}

export async function listOrders(user: User) {
  const rows = await query<OrderRow>(
    `${ORDER_SQL} order by o.placed_at desc limit 20`,
    [user.id],
  );
  return rows.map(describeOrder);
}

export async function cancelOrder(user: User, orderId: string) {
  return transaction(async (query) => {
    await lockUser(query, user.id);
    const status = orderStatus(await loadOrder(query, user, orderId));
    if (!canCancel(status)) {
      throw new Refusal(
        "TOO_LATE_TO_CANCEL",
        `This order is ${status.toLowerCase().replaceAll("_", " ")}, so it can't be cancelled.`,
      );
    }
    await query("update orders set cancelled_at = now() where id = $1", [
      orderId,
    ]);
    return describeOrder(await loadOrder(query, user, orderId));
  });
}
