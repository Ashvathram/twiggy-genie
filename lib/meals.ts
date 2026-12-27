// What people in India tend to eat at each time of day. Genie uses it for
// ideas, and the chat uses it for its opening line.
import { query } from "./db";
import { findProblem, type DishFacts } from "./rules";
import type { User } from "./users";

export type Idea = DishFacts & {
  full_name: string;
  price: number;
  restaurant: string;
};

type Meal = {
  startsAt: number;
  name: string;
  greeting: string;
  dishes: string[];
};

const MEALS: Meal[] = [
  {
    startsAt: 5,
    name: "breakfast",
    greeting: "What's for breakfast",
    dishes: [
      "Idli Sambar",
      "Masala Dosa",
      "Aloo Paratha",
      "Medu Vada",
      "Sprouts Chaat",
      "Rava Upma",
      "Mysore Masala Dosa",
      "Quinoa Salad",
    ],
  },
  {
    startsAt: 11,
    name: "lunch",
    greeting: "What's for lunch",
    dishes: [
      "Hyderabadi Chicken Biryani",
      "Veg Thali",
      "Fish Fry",
      "Lemon Rice",
      "Jeera Rice",
      "Millet Khichdi",
      "Chole Bhature",
      "Paneer Tikka Salad",
      "Veg Dum Biryani",
    ],
  },
  {
    startsAt: 16,
    name: "an evening snack",
    greeting: "Time for a snack",
    dishes: [
      "Vada Pav",
      "Pani Puri",
      "Chicken Kathi Roll",
      "Medu Vada",
      "Sprouts Chaat",
      "Masala Dosa",
      "Pav Bhaji",
      "Dabeli",
      "Bhel Puri",
    ],
  },
  {
    startsAt: 19,
    name: "dinner",
    greeting: "What's for dinner",
    dishes: [
      "Butter Chicken",
      "Mutton Biryani",
      "Paneer Butter Masala",
      "Chole Bhature",
      "Jeera Rice",
      "Millet Khichdi",
      "Dal Makhani",
      "Veg Dum Biryani",
      "Chilli Paneer",
    ],
  },
  {
    startsAt: 23,
    name: "a late-night bite",
    greeting: "Hungry this late",
    dishes: [
      "Chicken Kathi Roll",
      "Pav Bhaji",
      "Egg Fried Rice",
      "Veg Hakka Noodles",
      "Idli Sambar",
      "Sprouts Chaat",
      "Schezwan Fried Rice",
      "Vada Pav",
      "Gulab Jamun",
      "Chocolate Brownie",
    ],
  },
];

// Our servers run in Singapore, so ask for the hour in India.
function hourInIndia(now: Date) {
  const hour = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    hourCycle: "h23",
  }).format(now);
  return Number(hour);
}

export function mealAt(now: Date): Meal {
  const hour = hourInIndia(now);
  // Before 5 AM it is still last night, which is the last one in the list.
  return MEALS.findLast((meal) => meal.startsAt <= hour) ?? MEALS.at(-1)!;
}

// Dishes that suit the time of day. Only ones this user can have, from a
// restaurant in their city that is open. Each comes with a real price, because
// a model that only gets a name may make up the rest.
export async function dishIdeas(user: User, now = new Date()) {
  const meal = mealAt(now);
  const rows = await query<Idea>(
    // Dishes are named like "Masala Dosa (Large)", so drop the size.
    `select split_part(d.name, ' (', 1) as name, d.name as full_name, d.price,
            r.name as restaurant, d.veg_type, d.jain_friendly, d.allergens
     from dishes d join restaurants r on r.id = d.restaurant_id
     where r.city = $1 and r.is_open
       and split_part(d.name, ' (', 1) = any ($2::text[])
     order by d.price, d.id`,
    [user.city, meal.dishes],
  );
  const allowed = rows.filter((dish) => findProblem(dish, user) === null);
  // The cheapest of each, in the order of the list above.
  return meal.dishes.flatMap(
    (name) => allowed.find((dish) => dish.name === name) ?? [],
  );
}
