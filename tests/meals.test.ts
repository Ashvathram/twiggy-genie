import { describe, expect, test } from "vitest";
import { dishIdeas, mealAt } from "@/lib/meals";
import { CITIES } from "@/lib/places";
import { ALLERGENS } from "@/lib/profile";
import { query } from "@/lib/db";
import type { User } from "@/lib/users";
import { newUser } from "./helpers";

// India is five and a half hours ahead of UTC.
const at = (time: string) => new Date(`2026-12-27T${time}:00+05:30`);

const ideaNames = async (user: User, time: string) =>
  (await dishIdeas(user, at(time))).map((dish) => dish.name);

describe("time of day", () => {
  test.each([
    ["08:00", "breakfast"],
    ["13:00", "lunch"],
    ["17:00", "an evening snack"],
    ["20:30", "dinner"],
    ["23:30", "a late-night bite"],
    ["02:00", "a late-night bite"],
  ])("at %s in India it is time for %s", (time, meal) => {
    expect(mealAt(at(time)).name).toBe(meal);
  });

  test("ideas leave out what the user can't have", async () => {
    const anyone = await newUser({ city: "Hyderabad" });
    expect(await ideaNames(anyone, "20:30")).toContain("Mutton Biryani");

    const vegetarian = await newUser({ city: "Hyderabad", diet: "veg" });
    const ideas = await ideaNames(vegetarian, "20:30");
    expect(ideas).not.toContain("Mutton Biryani");
    expect(ideas.length).toBeGreaterThan(0);
  });

  test("ideas come with a price and restaurant from the menu", async () => {
    const user = await newUser({ city: "Delhi" });
    const ideas = await dishIdeas(user, at("13:00"));
    expect(ideas.map((dish) => dish.name)).toContain("Fish Fry");
    for (const { full_name, price, restaurant } of ideas) {
      const matches = await query(
        `select 1 from dishes d join restaurants r on r.id = d.restaurant_id
         where d.name = $1 and d.price = $2 and r.name = $3 and r.is_open`,
        [full_name, price, restaurant],
      );
      expect(matches.length).toBeGreaterThan(0);
    }
  });

  // Jain with every allergy is the hardest profile to suggest anything for.
  test.each(CITIES)("always has an idea in %s", async (city) => {
    const user = await newUser({
      city,
      diet: "jain",
      allergens: [...ALLERGENS],
    });
    for (const time of ["08:00", "13:00", "17:00", "20:30", "23:30"]) {
      expect(await dishIdeas(user, at(time))).not.toEqual([]);
    }
  });
});
