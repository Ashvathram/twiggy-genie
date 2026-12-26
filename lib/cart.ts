import { query, transaction, type Query } from "./db";
import { distanceKm, etaMinutes, positionOf } from "./delivery";
import { Refusal } from "./errors";
import { findProblem, type DishFacts } from "./rules";
import type { User } from "./users";

export const MAX_QUANTITY = 50;

export type CartRow = DishFacts & {
  dish_id: string;
  price: number;
  prep_minutes: number;
  restaurant_id: string;
  restaurant_name: string;
  city: string;
  is_open: boolean;
  lat: number;
  lng: number;
};

export const DISH_COLUMNS = `
  d.id as dish_id, d.name, d.price, d.prep_minutes, d.veg_type,
  d.jain_friendly, d.allergens,
  r.id as restaurant_id, r.name as restaurant_name, r.city, r.is_open,
  r.lat, r.lng`;

// Refuses the dish if this user can't have it or the restaurant can't send it.
// It runs when a dish is added, at the preview, and again when ordering.
export function checkDish(dish: CartRow, user: User) {
  const problem = findProblem(dish, user);
  if (problem) throw new Refusal(problem.code, problem.message);
  if (!dish.is_open) {
    throw new Refusal(
      "RESTAURANT_CLOSED",
      `${dish.restaurant_name} is closed and can't take orders now.`,
    );
  }
  if (dish.city !== user.city) {
    throw new Refusal(
      "OUTSIDE_CITY",
      `${dish.restaurant_name} is in ${dish.city} and doesn't deliver to ${user.city}.`,
    );
  }
}

// Makes a second request from the same user wait until this one has finished,
// so two at once can't mix up a cart or use one confirmation id twice.
export async function lockUser(query: Query, userId: string) {
  await query("select id from users where id = $1 for update", [userId]);
}

export async function loadCart(query: Query, userId: string) {
  return query<CartRow & { quantity: number }>(
    `select ${DISH_COLUMNS}, c.quantity
     from cart_items c
     join dishes d on d.id = c.dish_id
     join restaurants r on r.id = d.restaurant_id
     where c.user_id = $1
     order by c.added_at, d.id`,
    [userId],
  );
}

// Turns cart rows into what people and assistants see.
export function describeCart(
  rows: Awaited<ReturnType<typeof loadCart>>,
  user: User,
) {
  const total = rows.reduce((sum, row) => sum + row.price * row.quantity, 0);
  const [first] = rows;
  return {
    restaurant: first
      ? { restaurant_id: first.restaurant_id, name: first.restaurant_name }
      : null,
    items: rows.map((row) => ({
      dish_id: row.dish_id,
      name: row.name,
      veg_type: row.veg_type,
      price: row.price,
      quantity: row.quantity,
      line_total: row.price * row.quantity,
    })),
    total,
    // Dishes cook at the same time, so the slowest one sets the cooking time.
    eta_minutes: first
      ? etaMinutes(
          Math.max(...rows.map((row) => row.prep_minutes)),
          distanceKm(positionOf(user), first),
        )
      : null,
    deliver_to: [user.address, user.area, user.city].join(", "),
    budget: user.budget,
    // Going over budget is the user's choice, so we warn and don't refuse.
    budget_warning:
      total > user.budget
        ? `The total is ₹${total - user.budget} over the user's ₹${user.budget} budget. Tell them before ordering.`
        : null,
  };
}
export type Cart = ReturnType<typeof describeCart>;

export async function viewCart(user: User): Promise<Cart> {
  return describeCart(await loadCart(query, user.id), user);
}

function checkQuantity(quantity: number, smallest: number) {
  if (
    !Number.isInteger(quantity) ||
    quantity < smallest ||
    quantity > MAX_QUANTITY
  ) {
    throw new Refusal(
      "QUANTITY",
      `Choose a whole number from ${smallest} to ${MAX_QUANTITY}.`,
    );
  }
}

// Adds a dish. A cart holds one restaurant at a time, so a dish from another
// one is refused unless the caller asks to start a new cart.
export async function addToCart(
  user: User,
  dishId: string,
  quantity = 1,
  startNewCart = false,
): Promise<Cart> {
  checkQuantity(quantity, 1);
  return transaction(async (query) => {
    await lockUser(query, user.id);

    const [dish] = await query<CartRow>(
      `select ${DISH_COLUMNS}
       from dishes d join restaurants r on r.id = d.restaurant_id
       where d.id = $1`,
      [dishId],
    );
    if (!dish) throw new Refusal("NOT_FOUND", `There is no dish ${dishId}.`);
    checkDish(dish, user);

    if (startNewCart) {
      await query("delete from cart_items where user_id = $1", [user.id]);
    }
    const cart = await loadCart(query, user.id);
    if (cart[0] && cart[0].restaurant_id !== dish.restaurant_id) {
      throw new Refusal(
        "OTHER_RESTAURANT",
        `Your cart has dishes from ${cart[0].restaurant_name}. Start a new cart to order from ${dish.restaurant_name}.`,
      );
    }
    const already = cart.find((row) => row.dish_id === dishId)?.quantity ?? 0;
    checkQuantity(already + quantity, 1);

    await query(
      `insert into cart_items (user_id, dish_id, quantity) values ($1, $2, $3)
       on conflict (user_id, dish_id) do update set quantity = excluded.quantity`,
      [user.id, dishId, already + quantity],
    );
    return describeCart(await loadCart(query, user.id), user);
  });
}

// Sets how many of a dish are in the cart. Zero takes it out.
export async function updateCartItem(
  user: User,
  dishId: string,
  quantity: number,
): Promise<Cart> {
  checkQuantity(quantity, 0);
  return transaction(async (query) => {
    await lockUser(query, user.id);
    const changed =
      quantity === 0
        ? await query(
            `delete from cart_items
             where user_id = $1 and dish_id = $2 returning dish_id`,
            [user.id, dishId],
          )
        : await query(
            `update cart_items set quantity = $3
             where user_id = $1 and dish_id = $2 returning dish_id`,
            [user.id, dishId, quantity],
          );
    if (changed.length === 0) {
      throw new Refusal("NOT_FOUND", `${dishId} is not in your cart.`);
    }
    return describeCart(await loadCart(query, user.id), user);
  });
}
