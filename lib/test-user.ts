import { z } from "zod";
import { CITIES, CITY_CENTRE } from "./places";
import { ALLERGENS, DIETS, type Profile } from "./profile";

type Allergen = (typeof ALLERGENS)[number];

// Other words people use for the allergens in the dataset.
const OTHER_NAMES: Record<string, Allergen[]> = {
  milk: ["dairy"],
  lactose: ["dairy"],
  wheat: ["gluten"],
  soya: ["soy"],
  prawn: ["shellfish"],
  shrimp: ["shellfish"],
  crab: ["shellfish"],
  nut: ["peanut", "tree_nut"],
  cashew: ["tree_nut"],
  almond: ["tree_nut"],
};

// Turns "Tree nuts" into tree_nut. A word we don't know is refused, because
// quietly dropping an allergy could hurt someone.
const allergenSchema = z.string().transform((text, context): Allergen[] => {
  const name = text
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
    .replace(/s$/, "");
  const known = ALLERGENS.find((allergen) => allergen === name);
  if (known) return [known];
  if (Object.hasOwn(OTHER_NAMES, name)) return OTHER_NAMES[name];
  context.addIssue({
    code: "custom",
    message: `Unknown allergen "${text}". Use ${ALLERGENS.join(", ")}.`,
  });
  return z.NEVER;
});

const citySchema = z.string().transform((text, context) => {
  const name = text.trim().toLowerCase();
  const wanted = { bangalore: "bengaluru", "new delhi": "delhi" }[name] ?? name;
  const city = CITIES.find((city) => city.toLowerCase() === wanted);
  if (city) return city;
  context.addIssue({
    code: "custom",
    message: `We don't deliver in "${text}". Use ${CITIES.join(", ")}.`,
  });
  return z.NEVER;
});

// What the judges send to get a test user. It becomes an ordinary profile.
export const testUserSchema = z
  .object({
    diet: z.enum(DIETS),
    allergens: z.array(allergenSchema).default([]),
    city: citySchema,
    budget: z.number().int().positive().max(50000).default(500),
  })
  .transform((wanted): Profile => ({
    ...wanted,
    allergens: [...new Set(wanted.allergens.flat())],
    name: "Test user",
    area: CITY_CENTRE,
    address: "1 Test Road",
  }));
