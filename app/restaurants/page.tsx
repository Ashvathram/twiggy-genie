import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RestaurantCard } from "@/components/restaurant-card";
import { CUISINES, searchRestaurants } from "@/lib/search";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Restaurants | Twiggy Genie" };

// Every open restaurant in the user's city that has something they can eat.
// This uses the same search as Genie, without the AI.
export default async function RestaurantsPage({
  searchParams,
}: PageProps<"/restaurants">) {
  const user = await currentUser();
  if (!user) redirect("/login");

  const { cuisine } = await searchParams;
  const chosen = CUISINES.find((name) => name === cuisine);
  const { restaurants } = await searchRestaurants(user, {
    cuisine: chosen,
    limit: 20,
  });

  return (
    <main className="mx-auto max-w-6xl px-5 pb-16 pt-4 sm:px-8">
      <h1 className="font-display text-4xl font-extrabold tracking-tight">
        Open now in {user.city}
      </h1>
      <nav
        aria-label="Cuisines"
        className="side-scroll -mx-5 mt-5 gap-2 px-5 sm:mx-0 sm:flex-wrap sm:px-0"
      >
        <CuisineLink name="All" href="/restaurants" isChosen={!chosen} />
        {CUISINES.map((name) => (
          <CuisineLink
            key={name}
            name={name}
            href={`/restaurants?cuisine=${encodeURIComponent(name)}`}
            isChosen={name === chosen}
          />
        ))}
      </nav>
      {restaurants.length === 0 ? (
        <p className="mt-6 rounded-2xl bg-slip p-6 shadow-card">
          No {chosen} place in {user.city} is open with something that fits your
          diet and allergies.
        </p>
      ) : (
        <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {restaurants.map((restaurant) => (
            <li key={restaurant.restaurant_id}>
              <RestaurantCard restaurant={restaurant} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function CuisineLink({
  name,
  href,
  isChosen,
}: {
  name: string;
  href: string;
  isChosen: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={isChosen ? "page" : undefined}
      className={`shrink-0 rounded-full px-4 py-1.5 font-semibold ${isChosen ? "bg-ink text-white" : "bg-slip hover:bg-page"}`}
    >
      {name}
    </Link>
  );
}
