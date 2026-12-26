import { describe, expect, test } from "vitest";
import { dishIdeas, mealAt } from "@/lib/meals";
import { CITIES } from "@/lib/places";
import { ALLERGENS } from "@/lib/profile";
import { newUser } from "./helpers";

// India is five and a half hours ahead of UTC.
const at = (time: string) => new Date(`2026-12-27T${time}:00+05:30`);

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
    expect(await dishIdeas(anyone, at("20:30"))).toContain("Mutton Biryani");

    const vegetarian = await newUser({ city: "Hyderabad", diet: "veg" });
    const ideas = await dishIdeas(vegetarian, at("20:30"));
    expect(ideas).not.toContain("Mutton Biryani");
    expect(ideas.length).toBeGreaterThan(0);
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
