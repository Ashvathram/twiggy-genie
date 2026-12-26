import { viewCart, type Cart } from "./cart";
import { listOrders, type Order } from "./orders";
import type { User } from "./users";

// What the paper slip beside the chat shows.
export type SlipState = { cart: Cart | null; order: Order | null };

const HOUR = 60 * 60 * 1000;

// The cart if there is one, otherwise the order placed in the last hour.
export async function getSlip(user: User): Promise<SlipState> {
  const cart = await viewCart(user);
  if (cart.items.length > 0) return { cart, order: null };

  const [latest] = await listOrders(user);
  const isRecent =
    latest && Date.now() - new Date(latest.placed_at).getTime() < HOUR;
  return { cart: null, order: isRecent ? latest : null };
}
