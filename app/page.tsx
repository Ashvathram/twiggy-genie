// The home page. For now it says what is coming; the chat replaces it in step 5.

const promises = [
  {
    title: "Your allergies are checked",
    text: "Dishes with your allergens never reach the cart.",
  },
  {
    title: "Your diet is followed",
    text: "Veg, Jain, eggetarian or non-veg, set once in your profile.",
  },
  {
    title: "You always say yes first",
    text: "You see the full order and its price before it is placed.",
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6 py-8 sm:px-10">
      <p className="font-display text-xl font-bold text-leaf">Twiggy Genie</p>

      <section className="grid flex-1 items-center gap-12 py-16 lg:grid-cols-2">
        <div>
          <h1 className="font-display text-5xl font-extrabold leading-none tracking-tight text-balance sm:text-6xl">
            Say what you feel like eating.
          </h1>
          <p className="mt-6 max-w-md text-lg text-muted">
            Genie will find the dish, fill the cart and place the order across
            six Indian cities. The chat isn&apos;t open yet. We&apos;re building
            it now.
          </p>
        </div>

        <figure>
          <blockquote className="rounded-3xl rounded-br-md bg-leaf p-8 font-display text-2xl leading-snug text-white">
            Order something spicy under ₹300 that arrives in 30 minutes. No
            peanuts, I&apos;m vegetarian.
          </blockquote>
          <figcaption className="mt-3 text-right text-sm text-muted">
            The kind of request Genie is being built for
          </figcaption>
        </figure>
      </section>

      <ul className="grid gap-8 border-t border-line pt-8 sm:grid-cols-3">
        {promises.map((promise) => (
          <li key={promise.title}>
            <h2 className="font-semibold">{promise.title}</h2>
            <p className="mt-1 text-muted">{promise.text}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
