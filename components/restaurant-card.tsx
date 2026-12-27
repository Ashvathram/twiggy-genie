import Link from "next/link";
import type { searchRestaurants } from "@/lib/search";
import { DishPicture } from "./dish-picture";

type Restaurant = Awaited<
  ReturnType<typeof searchRestaurants>
>["restaurants"][number];

// Each cuisine has its own colour, so the list isn't a wall of one shade.
const COLOURS: Record<string, string> = {
  Biryani: "bg-[#ffd98a]",
  Chinese: "bg-[#ffc4b0]",
  Desserts: "bg-[#ffd3dc]",
  Healthy: "bg-[#d3eab0]",
  "North Indian": "bg-[#ffcf9f]",
  Seafood: "bg-[#b9e3ea]",
  "South Indian": "bg-[#cfe8c0]",
  "Street Food": "bg-[#ffe58f]",
};

export function RestaurantCard({ restaurant }: { restaurant: Restaurant }) {
  const { dishes } = restaurant;
  // The second picture is a different dish, not another size of the first.
  const dishName = (dish: { name: string }) => dish.name.split(" (")[0];
  const second = dishes.find((dish) => dishName(dish) !== dishName(dishes[0]));
  const cheapest = Math.min(...dishes.map((dish) => dish.price));
  return (
    <Link
      href={`/restaurants/${restaurant.restaurant_id}`}
      className="group block overflow-hidden rounded-2xl bg-slip shadow-card"
    >
      <div
        className={`relative h-36 overflow-hidden ${COLOURS[restaurant.cuisine]}`}
      >
        <div className="absolute inset-0 bg-shade" />
        <DishPicture
          name={dishes[0].name}
          className="absolute right-3 top-2 size-32 transition-transform group-hover:rotate-12"
        />
        {second && (
          <DishPicture
            name={second.name}
            className="absolute bottom-3 left-4 size-20"
          />
        )}
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-lg font-bold leading-tight">
            {restaurant.name}
          </h3>
          <Rating value={restaurant.rating} />
        </div>
        <p className="mt-1 text-muted">{restaurant.cuisine}</p>
        <p className="mt-2 text-sm font-medium">
          {restaurant.eta_minutes} min, from ₹{cheapest}
        </p>
      </div>
    </Link>
  );
}

export function Rating({ value }: { value: number }) {
  return (
    <span className="shrink-0 rounded-md bg-leaf px-1.5 py-0.5 text-sm font-bold text-white tabular-nums">
      {value.toFixed(1)}
      <span aria-hidden="true"> ★</span>
      <span className="sr-only"> out of 5</span>
    </span>
  );
}
