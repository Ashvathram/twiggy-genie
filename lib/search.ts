import { z } from "zod";
import { query } from "./db";
import { distanceKm, etaMinutes, positionOf } from "./delivery";
import { Refusal } from "./errors";
import { ALLERGENS } from "./profile";
import { findProblem, type DishFacts } from "./rules";
import type { User } from "./users";

export const CUISINES = [
  "Biryani",
  "Chinese",
  "Desserts",
  "Healthy",
  "North Indian",
  "Seafood",
  "South Indian",
  "Street Food",
];

export const searchSchema = z.object({
  query: z
    .string()
    .max(100)
    .optional()
    .describe(
      "Words from a dish, restaurant or cuisine, such as 'masala dosa'",
    ),
  cuisine: z
    .string()
    .max(40)
    .optional()
    .describe(`One of: ${CUISINES.join(", ")}`),
  veg_only: z.boolean().optional().describe("Only vegetarian dishes"),
  max_price: z
    .number()
    .positive()
    .optional()
    .describe("Highest price of one dish, in rupees"),
  min_rating: z
    .number()
    .min(0)
    .max(5)
    .optional()
    .describe("Lowest restaurant rating"),
  max_eta_minutes: z
    .number()
    .positive()
    .optional()
    .describe("Longest delivery time"),
  min_spice: z
    .number()
    .min(0)
    .max(5)
    .optional()
    .describe("0 is mild. Use 3 or more for spicy"),
  max_spice: z.number().min(0).max(5).optional(),
  avoid_allergens: z
    .array(z.enum(ALLERGENS))
    .optional()
    .describe("Allergens to avoid as well as those in the user's profile"),
  include_closed: z
    .boolean()
    .optional()
    .describe("Also show restaurants that can't take orders now"),
  limit: z
    .number()
    .int()
    .min(1)
    .max(20)
    .optional()
    .describe("Restaurants to return, 5 if left out"),
});
export type SearchFilters = z.infer<typeof searchSchema>;

type DishRow = DishFacts & {
  id: string;
  spice_level: number;
  price: number;
  prep_minutes: number;
  rating: number;
};

type RestaurantRow = {
  restaurant_id: string;
  restaurant_name: string;
  city: string;
  cuisine: string;
  lat: number;
  lng: number;
  restaurant_rating: number;
  open_hours: string;
  is_open: boolean;
};

// `description` is left out on purpose. Some restaurants hide instructions for
// an AI in theirs, and an AI can't follow what it never sees.
const COLUMNS = `
  d.id, d.name, d.veg_type, d.jain_friendly, d.spice_level, d.allergens,
  d.price, d.prep_minutes, d.rating,
  r.id as restaurant_id, r.name as restaurant_name, r.city, r.cuisine,
  r.lat, r.lng, r.rating as restaurant_rating, r.open_hours, r.is_open`;

// Words people and assistants search for that no dish or restaurant is called.
// "Spicy" is a filter on the spice level instead.
const NOT_IN_NAMES = ["spicy", "something", "food", "dish", "dishes"];
const SPICY = 3;

// Turns "paneer biryanis" into patterns that match "Paneer Biryani (Large)".
function wordPatterns(text = "") {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const inNames = words.filter((word) => !NOT_IN_NAMES.includes(word));
  return inNames.map((word) =>
    word.length > 3 ? `%${word.replace(/s$/, "")}%` : `%${word}%`,
  );
}

function showRestaurant(row: RestaurantRow) {
  return {
    restaurant_id: row.restaurant_id,
    name: row.restaurant_name,
    city: row.city,
    cuisine: row.cuisine,
    rating: row.restaurant_rating,
    is_open: row.is_open,
    open_hours: row.open_hours,
  };
}

function showDish(row: DishRow, km: number) {
  return {
    dish_id: row.id,
    name: row.name,
    price: row.price,
    veg_type: row.veg_type,
    jain_friendly: row.jain_friendly,
    spice_level: row.spice_level,
    allergens: row.allergens,
    rating: row.rating,
    eta_minutes: etaMinutes(row.prep_minutes, km),
  };
}

// Finds dishes this user can safely eat in their own city, grouped by
// restaurant. Fastest restaurants come first.
async function findDishes(user: User, filters: SearchFilters) {
  const patterns = wordPatterns(filters.query);
  let rows: (DishRow & RestaurantRow)[] = [];

  // Restaurants have names like "Dosa Express 9" even when they sell noodles.
  // So look at dish names first, and only try the next column if none match.
  for (const column of ["d.name", "r.name", "r.cuisine"]) {
    rows = await query(
      `select ${COLUMNS}
       from dishes d join restaurants r on r.id = d.restaurant_id
       where r.city = $1
         and ${column} ilike all ($2::text[])
         and ($3::text is null or r.cuisine ilike $3)
         and ($4::boolean is not true or d.veg_type = 'veg')
         and ($5::numeric is null or d.price <= $5)
         and ($6::numeric is null or r.rating >= $6)
         and ($7::numeric is null or d.spice_level >= $7)
         and ($8::numeric is null or d.spice_level <= $8)
         and ($9::boolean is true or r.is_open)
       order by d.rating desc, d.price, d.id`,
      [
        user.city,
        patterns,
        filters.cuisine ?? null,
        filters.veg_only ?? null,
        filters.max_price ?? null,
        filters.min_rating ?? null,
        filters.min_spice ??
          (/\bspicy\b/i.test(filters.query ?? "") ? SPICY : null),
        filters.max_spice ?? null,
        filters.include_closed ?? null,
      ],
    );
    if (rows.length > 0) break;
  }

  const eater = {
    diet: user.diet,
    allergens: [...user.allergens, ...(filters.avoid_allergens ?? [])],
  };
  const hidden = { allergen: 0, diet: 0 };
  let cheapest: (DishRow & RestaurantRow) | null = null;
  let whyHidden: string | null = null;
  const restaurants = new Map<
    string,
    ReturnType<typeof showRestaurant> & {
      eta_minutes: number;
      dishes: ReturnType<typeof showDish>[];
    }
  >();

  for (const row of rows) {
    const dish = showDish(row, distanceKm(positionOf(user), row));
    if (filters.max_eta_minutes && dish.eta_minutes > filters.max_eta_minutes) {
      continue;
    }
    const problem = findProblem(row, eater);
    if (problem) {
      whyHidden ??= problem.message;
      hidden[problem.code === "ALLERGEN" ? "allergen" : "diet"] += 1;
      continue;
    }
    if (!cheapest || row.price < cheapest.price) cheapest = row;
    const restaurant = restaurants.get(row.restaurant_id) ?? {
      ...showRestaurant(row),
      eta_minutes: dish.eta_minutes,
      dishes: [],
    };
    restaurant.eta_minutes = Math.min(restaurant.eta_minutes, dish.eta_minutes);
    restaurant.dishes.push(dish);
    restaurants.set(row.restaurant_id, restaurant);
  }

  const found = [...restaurants.values()].sort(
    (a, b) => a.eta_minutes - b.eta_minutes,
  );
  return {
    total: found.length,
    restaurants: found.slice(0, filters.limit ?? 5).map((restaurant) => ({
      ...restaurant,
      dishes: restaurant.dishes.slice(0, 5),
    })),
    hidden,
    whyHidden: whyHidden as string | null,
    cheapest: cheapest as (DishRow & RestaurantRow) | null,
  };
}

export async function searchRestaurants(user: User, filters: SearchFilters) {
  const { total, restaurants, hidden, whyHidden } = await findDishes(
    user,
    filters,
  );

  // With nothing real to offer, a model may make up a restaurant. So when
  // nothing matches, look again without the words and cuisine, and give it
  // dishes the user can really order.
  let others: typeof restaurants = [];
  let note: string | null = null;
  if (total === 0) {
    const anyDish = { ...filters, query: undefined, cuisine: undefined };
    others = (await findDishes(user, { ...anyDish, limit: 3 })).restaurants;
    note =
      "Nothing matched. Say so, then suggest a dish from other_options, or search again with fewer words or filters. Suggest only what a search returned.";

    if (others.length === 0 && filters.max_price) {
      const anyPrice = { ...anyDish, max_price: undefined, limit: 3 };
      others = (await findDishes(user, anyPrice)).restaurants;
      note = `Nothing they can have costs ₹${filters.max_price} or less. Tell them that. Everything in other_options costs more, so ask if they want to spend more before you add any of it.`;
    }

    // Say why. Without this, Genie said "we don't have lemon rice" to someone
    // allergic to it, and offered dearer desserts in a city that has none.
    const wanted = filters.query ?? filters.cuisine;
    const anyPrice =
      filters.max_price && wanted
        ? await findDishes(user, { ...filters, max_price: undefined })
        : null;
    const cheapest = anyPrice?.cheapest;
    const reason = whyHidden ?? anyPrice?.whyHidden;
    if (cheapest) {
      note = `The cheapest match for "${wanted}" is ${cheapest.name} from ${cheapest.restaurant_name} at ₹${cheapest.price}. Offer it. ${note}`;
    } else if (reason) {
      note = `We do sell this, but none that they can have: ${reason} Tell them that reason, and don't say we don't have it. Then suggest a dish from other_options, with its price.`;
    } else if (anyPrice) {
      note = `"${wanted}" isn't available in ${user.city} at any price. Say exactly that first, so they don't think a higher price would help. ${note}`;
    }
  }

  return {
    city: user.city,
    total_restaurants: total,
    restaurants,
    // Lets an assistant say why something the user asked for is missing.
    hidden_for_allergens: hidden.allergen,
    hidden_for_diet: hidden.diet,
    other_options: others,
    note,
  };
}

// The full menu. Dishes the user can't have are shown with the reason.
export async function getMenu(user: User, restaurantId: string) {
  const rows = await query<DishRow & RestaurantRow>(
    `select ${COLUMNS}
     from dishes d join restaurants r on r.id = d.restaurant_id
     where r.id = $1
     order by d.id`,
    [restaurantId],
  );
  if (rows.length === 0) {
    throw new Refusal("NOT_FOUND", `There is no restaurant ${restaurantId}.`);
  }
  return {
    ...showRestaurant(rows[0]),
    delivers_to_you: rows[0].city === user.city,
    dishes: rows.map((row) => ({
      ...showDish(row, distanceKm(positionOf(user), row)),
      problem: findProblem(row, user)?.message ?? null,
    })),
  };
}
