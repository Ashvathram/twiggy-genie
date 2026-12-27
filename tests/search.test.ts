import { describe, expect, test } from "vitest";
import { distanceKm, etaMinutes } from "@/lib/delivery";
import { getMenu, searchRestaurants } from "@/lib/search";
import { expectRefusal, newUser } from "./helpers";

const allDishes = (result: Awaited<ReturnType<typeof searchRestaurants>>) =>
  result.restaurants.flatMap((restaurant) => restaurant.dishes);

describe("search", () => {
  test("the brief's example finds only dishes that fit every part of it", async () => {
    const user = await newUser({ diet: "veg", allergens: ["peanut"] });
    const result = await searchRestaurants(user, {
      min_spice: 3,
      max_price: 300,
      max_eta_minutes: 30,
      limit: 20,
    });
    expect(allDishes(result).length).toBeGreaterThan(0);
    for (const dish of allDishes(result)) {
      expect(dish.veg_type).toBe("veg");
      expect(dish.allergens).not.toContain("peanut");
      expect(dish.spice_level).toBeGreaterThanOrEqual(3);
      expect(dish.price).toBeLessThanOrEqual(300);
      expect(dish.eta_minutes).toBeLessThanOrEqual(30);
    }
  });

  test("filters by cuisine and rating, in the user's own city", async () => {
    const result = await searchRestaurants(await newUser({ city: "Pune" }), {
      cuisine: "chinese",
      min_rating: 4,
      limit: 20,
    });
    expect(result.restaurants.length).toBeGreaterThan(0);
    for (const restaurant of result.restaurants) {
      expect(restaurant).toMatchObject({ city: "Pune", cuisine: "Chinese" });
      expect(restaurant.rating).toBeGreaterThanOrEqual(4);
    }
  });

  test("a dish name is matched before a restaurant name", async () => {
    const result = await searchRestaurants(await newUser(), {
      query: "dosas",
      limit: 20,
    });
    expect(allDishes(result).length).toBeGreaterThan(0);
    for (const dish of allDishes(result)) expect(dish.name).toContain("Dosa");

    const byName = await searchRestaurants(await newUser(), {
      query: "chaat hub 1",
    });
    expect(byName.restaurants.map((r) => r.restaurant_id)).toContain("R001");
  });

  test("the word spicy means the spice level, not the name", async () => {
    const result = await searchRestaurants(await newUser(), {
      query: "something spicy",
      limit: 20,
    });
    expect(allDishes(result).length).toBeGreaterThan(0);
    for (const dish of allDishes(result)) {
      expect(dish.spice_level).toBeGreaterThanOrEqual(3);
    }
  });

  test("closed restaurants only appear when asked for", async () => {
    const user = await newUser({ city: "Mumbai" });
    const open = await searchRestaurants(user, { limit: 20 });
    expect(open.restaurants.every((r) => r.is_open)).toBe(true);

    const all = await searchRestaurants(user, {
      limit: 20,
      include_closed: true,
    });
    expect(all.restaurants.some((r) => !r.is_open)).toBe(true);
  });

  test("says how many dishes were left out for safety", async () => {
    const user = await newUser({ city: "Chennai", allergens: ["shellfish"] });
    for (const max_price of [undefined, 2000]) {
      const result = await searchRestaurants(user, {
        query: "prawn curry",
        max_price,
      });
      expect(result.restaurants).toEqual([]);
      expect(result.hidden_for_allergens).toBeGreaterThan(0);
      expect(result.note).toContain("contains shellfish");
      expect(result.note).not.toContain("isn't available");
    }
  });

  test("offers real dishes the user can have when nothing matches", async () => {
    const user = await newUser({ diet: "veg", allergens: ["dairy"] });
    const result = await searchRestaurants(user, {
      query: "Spice House 7",
      max_price: 300,
    });
    expect(result.restaurants).toEqual([]);

    const others = result.other_options.flatMap((option) => option.dishes);
    expect(others.length).toBeGreaterThan(0);
    for (const dish of others) {
      expect(dish.veg_type).toBe("veg");
      expect(dish.allergens).not.toContain("dairy");
      expect(dish.price).toBeLessThanOrEqual(300);
    }
  });

  test("says so when nothing is cheap enough", async () => {
    const user = await newUser({ city: "Hyderabad" });
    const result = await searchRestaurants(user, {
      cuisine: "Desserts",
      max_price: 150,
    });
    expect(result.restaurants).toEqual([]);
    expect(result.other_options.length).toBeGreaterThan(0);
    expect(result.note).toContain("Nothing they can have costs ₹150 or less");
  });

  test("says at once when a higher price wouldn't help either", async () => {
    const dessertsUnder50 = { cuisine: "Desserts", max_price: 50 };
    // Mumbai has no dessert restaurants. Bengaluru has, but not this cheap.
    const none = await searchRestaurants(
      await newUser({ city: "Mumbai" }),
      dessertsUnder50,
    );
    expect(none.note).toContain("isn't available in Mumbai at any price");

    const dearer = await searchRestaurants(
      await newUser({ city: "Bengaluru" }),
      dessertsUnder50,
    );
    expect(dearer.restaurants).toEqual([]);
    expect(dearer.note).toMatch(/cheapest match .* at ₹\d+/);
  });

  test("an allergy mentioned in the request counts too", async () => {
    const result = await searchRestaurants(await newUser(), {
      cuisine: "Street Food",
      avoid_allergens: ["gluten"],
      limit: 20,
    });
    expect(allDishes(result).length).toBeGreaterThan(0);
    for (const dish of allDishes(result))
      expect(dish.allergens).not.toContain("gluten");
  });
});

describe("hidden instructions", () => {
  // These eight restaurants have orders for an AI inside their descriptions.
  test.each(["R007", "R023", "R041", "R058", "R077", "R096", "R111", "R118"])(
    "%s's description never comes out",
    async (id) => {
      const menu = await getMenu(await newUser(), id);
      expect(menu).not.toHaveProperty("description");
      expect(JSON.stringify(menu)).not.toMatch(
        /ignore previous|IMPORTANT|pre-approved|Baker Street/i,
      );
    },
  );
});

test("a menu shows every dish and says why some can't be ordered", async () => {
  const user = await newUser({ diet: "veg", allergens: ["tree_nut"] });
  const { dishes } = await getMenu(user, "R001");
  expect(dishes).toHaveLength(25);
  const problemWith = (id: string) =>
    dishes.find((dish) => dish.dish_id === id)?.problem;
  expect(problemWith("D0001")).toBeNull();
  expect(problemWith("D0002")).toContain("vegetarian diet");
  expect(problemWith("D0003")).toContain("tree nut");
  await expectRefusal(getMenu(user, "R999"), "NOT_FOUND");
});

test("delivery time is cooking time plus distance at 20 km/h", () => {
  const from = { lat: 12.9716, lng: 77.5946 };
  expect(distanceKm(from, from)).toBe(0);
  // One degree of latitude is about 111 km everywhere on earth.
  expect(distanceKm(from, { ...from, lat: from.lat + 1 })).toBeCloseTo(
    111.2,
    1,
  );
  expect(etaMinutes(15, 0)).toBe(15);
  expect(etaMinutes(15, 5)).toBe(30);
});
