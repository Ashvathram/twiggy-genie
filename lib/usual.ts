import { checkDish, DISH_COLUMNS, type CartRow } from "./cart";
import { query } from "./db";
import { Refusal } from "./errors";
import type { User } from "./users";

type UsualRow = CartRow & { usual_quantity: number; times_ordered: number };

// The dishes this user orders most, so that "my usual" means something. It is
// worked out from their own orders each time, so there is nothing else to save.
export async function getUsual(user: User) {
  const rows = await query<UsualRow>(
    `select ${DISH_COLUMNS}, past.usual_quantity, past.times_ordered
     from (
       select line ->> 'dish_id' as dish_id,
              count(*)::int as times_ordered,
              max(o.placed_at) as last_ordered,
              mode() within group (order by (line ->> 'quantity')::int)
                as usual_quantity
       from orders o cross join jsonb_array_elements(o.lines) as line
       where o.user_id = $1 and o.cancelled_at is null
       group by line ->> 'dish_id'
     ) past
     join dishes d on d.id = past.dish_id
     join restaurants r on r.id = d.restaurant_id
     order by past.times_ordered desc, past.last_ordered desc
     limit 5`,
    [user.id],
  );
  return {
    dishes: rows.map((row) => ({
      dish_id: row.dish_id,
      name: row.name,
      restaurant: row.restaurant_name,
      price: row.price,
      usual_quantity: row.usual_quantity,
      times_ordered: row.times_ordered,
      problem: whyNot(row, user),
    })),
    note:
      rows.length === 0
        ? "They haven't ordered anything yet, so they have no usual. Say so and ask what they feel like."
        : null,
  };
}

// An old favourite can become a bad idea: the user may have added an allergy
// or moved city since, or the restaurant may be closed.
function whyNot(dish: CartRow, user: User) {
  try {
    checkDish(dish, user);
    return null;
  } catch (error) {
    if (error instanceof Refusal) return error.message;
    throw error;
  }
}
