import Link from "next/link";
import { DietMark } from "@/components/diet-mark";
import { Chat } from "@/components/chat/chat";
import { loadChat } from "@/lib/genie";
import type { Diet } from "@/lib/profile";
import { currentUser } from "@/lib/session";
import { getSlip } from "@/lib/slip";
import { toEntries } from "@/lib/transcript";

// Requests from the dataset that give a good first order.
const STARTERS: Record<Diet, string[]> = {
  veg: [
    "Something spicy under ₹300 that arrives in 30 minutes",
    "A dessert under ₹150",
    "South Indian dinner for two",
  ],
  jain: ["Get me a light Jain lunch", "Jain food, gluten free"],
  eggetarian: ["Egg fried rice please", "A dessert under ₹150"],
  nonveg: [
    "Chicken biryani for two",
    "Something spicy under ₹300 that arrives in 30 minutes",
    "Egg fried rice please",
  ],
};

// Logged-in users get the chat. Everyone else sees what Genie does.
export default async function HomePage() {
  const user = await currentUser();
  if (!user) return <Welcome />;

  const [steps, slip] = await Promise.all([loadChat(user.id), getSlip(user)]);
  return (
    <Chat
      name={user.name}
      starters={STARTERS[user.diet]}
      savedEntries={toEntries(steps)}
      savedSlip={slip}
    />
  );
}

function Welcome() {
  return (
    <main className="mx-auto grid max-w-5xl gap-12 px-5 pb-16 pt-6 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pt-16">
      <div>
        <h1 className="font-display text-5xl font-extrabold leading-none tracking-tight text-balance sm:text-6xl">
          Say what you feel like eating.
        </h1>
        <p className="mt-6 max-w-md text-lg">
          Genie writes the order down, leaves out what you can&apos;t eat, and
          sends it only after you say yes.
        </p>
        <Link
          href="/signup"
          className="mt-8 inline-block bg-leaf px-6 py-3 font-semibold text-white hover:bg-ink"
        >
          Create an account
        </Link>
      </div>
      <SampleOrder />
    </main>
  );
}

// An example slip. The dish and price are real ones from the dataset.
function SampleOrder() {
  return (
    <figure className="torn-edge max-w-md self-start bg-slip px-6 pt-6 sm:px-8 lg:rotate-1 lg:justify-self-end">
      <figcaption className="flex justify-between border-b-2 border-ink pb-3">
        <span className="font-display text-lg font-bold">Sample order</span>
        <span className="text-muted">Bengaluru</span>
      </figcaption>
      <p className="border-b border-rule py-4 italic">
        “Something spicy under ₹300. No peanuts, I&apos;m vegetarian.”
      </p>
      <p className="flex items-center gap-2 border-b border-rule py-3">
        <DietMark diet="veg" />
        <span className="flex-1">1 × Mysore Masala Dosa (Regular)</span>
        <span className="tabular-nums">₹272</span>
      </p>
      <p className="border-b border-rule py-3 text-muted">
        From Sweet Corner 85
      </p>
      <p className="border-b border-rule py-3 text-muted">
        Spice 4 of 5, no peanuts listed
      </p>
      <p className="flex justify-between py-3 font-display text-xl font-bold">
        <span>Total</span>
        <span className="tabular-nums">₹272</span>
      </p>
    </figure>
  );
}
