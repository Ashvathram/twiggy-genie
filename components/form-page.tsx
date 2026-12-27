import { DishPicture } from "./dish-picture";

const DISHES = [
  "Masala Dosa",
  "Hyderabadi Chicken Biryani",
  "Pani Puri",
  "Rasmalai",
  "Chole Bhature",
  "Fish Fry",
  "Veg Thali",
  "Gulab Jamun",
  "Veg Hakka Noodles",
];

// Log in and sign up: the form on one side, a table of food on the other.
// A phone shows one short row of plates above the form.
export function FormPage({
  headline,
  children,
}: {
  headline: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto grid max-w-6xl items-start gap-6 px-3 pb-16 pt-6 sm:px-8 sm:pt-10 lg:grid-cols-[1fr_1.2fr] lg:gap-12">
      <div className="px-3 lg:sticky lg:top-10 lg:rounded-3xl lg:bg-band lg:p-10">
        <p className="font-display text-3xl font-extrabold leading-none tracking-tight text-balance lg:text-5xl">
          {headline}
        </p>
        <div
          aria-hidden="true"
          className="mt-5 grid grid-cols-5 gap-3 lg:mt-8 lg:grid-cols-3 lg:gap-5"
        >
          {DISHES.map((dish, index) => (
            <DishPicture
              key={dish}
              name={dish}
              className={`h-auto w-full ${index > 4 ? "hidden lg:block" : ""}`}
            />
          ))}
        </div>
      </div>
      <div>{children}</div>
    </main>
  );
}
