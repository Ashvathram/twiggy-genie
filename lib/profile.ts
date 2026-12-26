import { z } from "zod";
import { CITIES, PLACES } from "./places";

export const DIETS = ["veg", "jain", "eggetarian", "nonveg"] as const;
export type Diet = (typeof DIETS)[number];

// Every allergen that appears in the dataset.
export const ALLERGENS = [
  "dairy",
  "egg",
  "gluten",
  "peanut",
  "shellfish",
  "soy",
  "tree_nut",
] as const;

// What a user tells us about how they eat. Sign up and the profile page both
// check their forms against this.
export const profileSchema = z
  .object({
    name: z.string().trim().min(1, "Enter your name.").max(80),
    city: z.enum(CITIES, "Choose your city."),
    area: z.string(),
    address: z.string().trim().min(5, "Enter your house and street.").max(200),
    diet: z.enum(DIETS, "Choose what you eat."),
    allergens: z.array(z.enum(ALLERGENS)),
    budget: z.coerce
      .number("Enter an amount in rupees.")
      .int("Enter whole rupees.")
      .min(50, "Enter ₹50 or more.")
      .max(50000, "Enter ₹50,000 or less."),
  })
  .refine((profile) => profile.area in PLACES[profile.city], {
    path: ["area"],
    message: "Choose an area in your city.",
  });

export type Profile = z.infer<typeof profileSchema>;

export const accountSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email.")),
  password: z.string().min(8, "Use at least 8 characters.").max(200),
});
