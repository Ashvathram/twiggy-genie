import Link from "next/link";
import { Chat, Spread } from "@/components/chat/chat";
import { DishPicture } from "@/components/dish-picture";
import { RestaurantCard } from "@/components/restaurant-card";
import { loadChat } from "@/lib/genie";
import { dishIdeas, mealAt } from "@/lib/meals";
import { searchRestaurants } from "@/lib/search";
import { currentUser } from "@/lib/session";
import { getSlip } from "@/lib/slip";
import { toEntries } from "@/lib/transcript";
import { getUsual } from "@/lib/usual";

// Logged-in users get the chat. Everyone else sees what Genie does.
export default async function HomePage() {
  const user = await currentUser();
  if (!user) return <Welcome />;

  const [steps, slip, usual, ideas, nearby] = await Promise.all([
    loadChat(user.id),
    getSlip(user),
    getUsual(user),
    dishIdeas(user),
    searchRestaurants(user, { limit: 8 }),
  ]);
  const favourite = usual.dishes.find((dish) => dish.problem === null);
  return (
    <Chat
      greeting={`${mealAt(new Date()).greeting}, ${user.name}?`}
      starters={[
        ...(favourite ? [`My usual ${favourite.name}`] : []),
        "Something spicy under ₹300 that arrives in 30 minutes",
      ]}
      ideas={ideas.map((dish) => dish.name)}
      savedEntries={toEntries(steps)}
      savedSlip={slip}
    >
      <section>
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-extrabold tracking-tight">
            Quickest to {user.area}
          </h2>
          <Link
            href="/restaurants"
            className="font-semibold text-warning hover:underline"
          >
            See all
          </Link>
        </div>
        <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-5">
          {nearby.restaurants.map((restaurant) => (
            <li key={restaurant.restaurant_id}>
              <RestaurantCard restaurant={restaurant} />
            </li>
          ))}
        </ul>
      </section>
    </Chat>
  );
}

const TABLE = [
  "Idli Sambar",
  "Chole Bhature",
  "Hyderabadi Chicken Biryani",
  "Pani Puri",
  "Fish Fry",
  "Veg Thali",
  "Rasmalai",
  "Veg Hakka Noodles",
];

function Welcome() {
  return (
    <main>
      <section className="overflow-hidden bg-band">
        <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-8 sm:px-8 lg:pb-28 lg:pt-16">
          <div className="relative z-10 max-w-xl">
            <h1 className="font-display text-6xl font-extrabold leading-[0.95] tracking-tight text-balance sm:text-7xl">
              Say what you feel like eating.
            </h1>
            <p className="mt-6 max-w-md text-xl">
              Genie finds it, leaves out what you can&apos;t eat, and orders
              only after you say yes.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Link href="/signup" className="button text-lg">
                Create an account
              </Link>
              <Link href="/login" className="text-lg font-bold underline">
                Log in
              </Link>
            </div>
          </div>
          <Spread />
        </div>
      </section>
      <ul
        aria-label="Some of the dishes"
        className="side-scroll mx-auto max-w-6xl gap-6 px-5 py-10 sm:px-8"
      >
        {TABLE.map((dish) => (
          <li
            key={dish}
            className="w-28 shrink-0 text-center font-semibold leading-tight"
          >
            <DishPicture name={dish} className="mb-2 size-28" />
            {dish}
          </li>
        ))}
      </ul>
      <SampleOrder />
    </main>
  );
}

// What one request turns into. The dish and price are real ones from the
// dataset.
function SampleOrder() {
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-20 pt-4 sm:px-8 lg:grid-cols-2">
      <div>
        <p className="w-fit rounded-2xl rounded-bl-sm bg-mango text-coal px-5 py-3 font-display text-2xl font-bold sm:text-3xl">
          Something spicy under ₹300. No peanuts, I&apos;m vegetarian.
        </p>
        <p className="mt-6 max-w-md text-lg">
          That was the whole order. Genie checked the allergens, the price and
          the delivery time, and wrote it down.
        </p>
      </div>
      <figure className="w-full max-w-md drop-shadow-lg lg:justify-self-end">
        <div className="torn-edge rounded-t-2xl bg-paper px-7 pt-6">
          <figcaption className="border-b-2 border-ink pb-3 font-display text-xl font-bold">
            Sweet Corner 85, Bengaluru
          </figcaption>
          <p className="flex items-center gap-3 border-b border-rule py-3">
            <DishPicture name="Mysore Masala Dosa" className="size-14" />
            <span className="flex-1">1 × Mysore Masala Dosa</span>
            <span className="tabular-nums">₹272</span>
          </p>
          <p className="border-b border-rule py-3 text-muted">
            Spice 4 of 5, no peanuts listed
          </p>
          <p className="flex justify-between py-3 font-display text-xl font-bold">
            <span>Total</span>
            <span className="tabular-nums">₹272</span>
          </p>
        </div>
      </figure>
    </section>
  );
}
