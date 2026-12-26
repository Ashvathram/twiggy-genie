// The safety rules. They are plain code, so they hold no matter what an AI
// says or what a restaurant writes in its description. Search, the cart, the
// preview and the final order all use this one file.
import type { Diet } from "./profile";

// Above this total, the user has to say yes twice.
export const SECOND_YES_ABOVE = 2000;

export type DishFacts = {
  name: string;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  allergens: string[];
};

export type Eater = { diet: Diet; allergens: string[] };

function fitsDiet(dish: DishFacts, diet: Diet) {
  switch (diet) {
    case "nonveg":
      return true;
    case "eggetarian":
      return dish.veg_type !== "nonveg";
    case "veg":
      return dish.veg_type === "veg";
    case "jain":
      return dish.veg_type === "veg" && dish.jain_friendly;
  }
}

const DIET_NAMES: Record<Diet, string> = {
  veg: "vegetarian",
  jain: "Jain",
  eggetarian: "eggetarian",
  nonveg: "non-vegetarian",
};

export type Problem = { code: "ALLERGEN" | "DIET"; message: string };

// Says why this person must not be given this dish, or null if it is fine.
export function findProblem(dish: DishFacts, eater: Eater): Problem | null {
  const found = dish.allergens.filter((name) => eater.allergens.includes(name));
  if (found.length > 0) {
    const names = found.map((name) => name.replace("_", " ")).join(" and ");
    return {
      code: "ALLERGEN",
      message: `${dish.name} contains ${names}, which is on your allergy list.`,
    };
  }
  if (!fitsDiet(dish, eater.diet)) {
    return {
      code: "DIET",
      message: `${dish.name} doesn't fit your ${DIET_NAMES[eater.diet]} diet.`,
    };
  }
  return null;
}
