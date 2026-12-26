import { readFile } from "node:fs/promises";
import path from "node:path";
import { query } from "./db";
import type { Profile } from "./profile";
import { createUser } from "./users";

const readProjectFile = (file: string) =>
  readFile(path.join(process.cwd(), file), "utf8");

// Logins for the judges, listed in the README. They are public on purpose.
export const DEMO_PASSWORD = "twiggy-demo-123";
export const DEMO_USERS: { email: string; profile: Profile }[] = [
  {
    email: "meera@twiggy.demo",
    profile: {
      name: "Meera",
      city: "Bengaluru",
      area: "Indiranagar",
      address: "14, 12th Main Road",
      diet: "veg",
      allergens: ["peanut"],
      budget: 500,
    },
  },
  {
    email: "farhan@twiggy.demo",
    profile: {
      name: "Farhan",
      city: "Mumbai",
      area: "Bandra",
      address: "Flat 302, Hill Road",
      diet: "nonveg",
      allergens: ["shellfish"],
      budget: 800,
    },
  },
];

// Creates the tables, loads the dataset and adds the demo users. Running it
// again updates the dataset and leaves real users alone.
export async function setupDatabase() {
  await query(await readProjectFile("db/schema.sql"));

  // Postgres reads the whole JSON file at once and turns it into rows.
  await query(
    `insert into restaurants
     select id, name, city, cuisine, description, lat, lng, rating,
            open_hours, is_open, price_band
     from jsonb_populate_recordset(null::restaurants, $1::jsonb)
     on conflict (id) do update set
       name = excluded.name, city = excluded.city, cuisine = excluded.cuisine,
       description = excluded.description, lat = excluded.lat,
       lng = excluded.lng, rating = excluded.rating,
       open_hours = excluded.open_hours, is_open = excluded.is_open,
       price_band = excluded.price_band`,
    [await readProjectFile("data/restaurants.json")],
  );

  await query(
    `insert into dishes
     select id, restaurant_id, name, veg_type, jain_friendly, spice_level,
            allergens, price, prep_minutes, rating
     from jsonb_populate_recordset(null::dishes, $1::jsonb)
     on conflict (id) do update set
       restaurant_id = excluded.restaurant_id, name = excluded.name,
       veg_type = excluded.veg_type, jain_friendly = excluded.jain_friendly,
       spice_level = excluded.spice_level, allergens = excluded.allergens,
       price = excluded.price, prep_minutes = excluded.prep_minutes,
       rating = excluded.rating`,
    [await readProjectFile("data/dishes.json")],
  );

  for (const { email, profile } of DEMO_USERS) {
    await createUser(profile, { email, password: DEMO_PASSWORD });
  }
}
