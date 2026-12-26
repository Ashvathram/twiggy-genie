import { expect, test } from "vitest";
import { query } from "@/lib/db";
import { CITIES, CITY_CENTRE, PLACES } from "@/lib/places";
import { ALLERGENS } from "@/lib/profile";
import { setupDatabase } from "@/lib/setup-db";

test("the whole dataset is loaded, once, with its ids unchanged", async () => {
  await setupDatabase(); // a second run must not add anything twice
  const [counts] = await query(
    `select (select count(*)::int from restaurants) as restaurants,
            (select count(*)::int from dishes) as dishes,
            (select count(*)::int from restaurants where not is_open) as closed`,
  );
  expect(counts).toEqual({ restaurants: 120, dishes: 3000, closed: 9 });

  const [dish] = await query("select * from dishes where id = 'D0001'");
  expect(dish).toMatchObject({
    restaurant_id: "R001",
    name: "Mysore Masala Dosa",
    price: 343,
    rating: 4.1,
  });
});

test("our lists of cities and allergens match the dataset", async () => {
  const cities = await query("select distinct city from restaurants");
  expect(cities.map((row) => row.city).sort()).toEqual([...CITIES].sort());

  const allergens = await query("select distinct unnest(allergens) as name from dishes");
  expect(allergens.map((row) => row.name).sort()).toEqual([...ALLERGENS].sort());

  for (const areas of Object.values(PLACES)) {
    expect(areas).toHaveProperty([CITY_CENTRE]);
  }
});
