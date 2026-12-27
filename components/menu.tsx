"use client";

import Link from "next/link";
import { useState } from "react";
import type { Cart } from "@/lib/cart";
import type { getMenu } from "@/lib/search";
import { OrderSlip } from "./chat/order-slip";
import { DietMark } from "./diet-mark";
import { DishPicture } from "./dish-picture";
import { Rating } from "./restaurant-card";

type MenuData = Awaited<ReturnType<typeof getMenu>>;
type Dish = MenuData["dishes"][number];

// A restaurant's menu, for people who would sooner tap than type. It adds to
// the same cart that Genie uses.
export function Menu({ menu, savedCart }: { menu: MenuData; savedCart: Cart }) {
  const [cart, setCart] = useState(savedCart);
  const [problem, setProblem] = useState<string | null>(null);
  // Set when the cart belongs to another restaurant, until the user decides.
  const [blockedDish, setBlockedDish] = useState<string | null>(null);

  // Sends one change to the cart and shows the cart that comes back.
  async function change(method: "POST" | "PATCH", body: object) {
    setProblem(null);
    setBlockedDish(null);
    const response = await fetch("/api/cart", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const answer = await response.json();
    if (response.ok) {
      setCart(answer);
      return;
    }
    setProblem(answer.error.message);
    return answer.error.code as string;
  }

  async function add(dishId: string, startNewCart = false) {
    const error = await change("POST", {
      dish_id: dishId,
      start_new_cart: startNewCart,
    });
    if (error === "OTHER_RESTAURANT") setBlockedDish(dishId);
  }

  function setQuantity(dishId: string, quantity: number) {
    return change("PATCH", { dish_id: dishId, quantity });
  }

  // Dishes they can have come first. The rest say why not.
  const dishes = menu.dishes.toSorted(
    (a, b) => Number(a.problem !== null) - Number(b.problem !== null),
  );
  const count = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  const canOrder = menu.is_open && menu.delivers_to_you;
  return (
    <main className="mx-auto grid max-w-6xl items-start gap-6 px-5 pb-16 pt-2 sm:px-8 lg:grid-cols-[1fr_21rem]">
      <section className="rounded-3xl bg-slip p-5 shadow-card sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <h1 className="font-display text-4xl font-extrabold tracking-tight">
            {menu.name}
          </h1>
          <Rating value={menu.rating} />
        </div>
        <p className="mt-1 text-muted">
          {menu.cuisine}. Hours {menu.open_hours}.
        </p>
        {!canOrder && (
          <p className="mt-4 font-semibold text-warning">
            {menu.is_open
              ? `This one is in ${menu.city}, so it can't deliver to you.`
              : "Closed right now, so it can't take orders."}
          </p>
        )}
        <ul className="mt-6 grid gap-x-6 sm:grid-cols-2">
          {dishes.map((dish) => (
            <DishRow
              key={dish.dish_id}
              dish={dish}
              canOrder={canOrder}
              quantity={
                cart.items.find((item) => item.dish_id === dish.dish_id)
                  ?.quantity ?? 0
              }
              onAdd={() => add(dish.dish_id)}
              onChange={(quantity) => setQuantity(dish.dish_id, quantity)}
            />
          ))}
        </ul>
      </section>
      <aside
        aria-label="Your order"
        className="sticky bottom-3 flex flex-col gap-3 lg:top-6"
      >
        <div className="hidden lg:block">
          <OrderSlip
            slip={{ cart: cart.items.length ? cart : null, order: null }}
          >
            <Link href="/" className="button mt-1 block">
              Order with Genie
            </Link>
          </OrderSlip>
        </div>
        {problem && (
          <div
            role="alert"
            className="rounded-2xl bg-slip p-4 font-medium shadow-card"
          >
            <p>{problem}</p>
            {blockedDish && (
              <button
                onClick={() => add(blockedDish, true)}
                className="button mt-3"
              >
                Start a new cart
              </button>
            )}
          </div>
        )}
        {/* On a phone the slip would cover the menu, so show one line of it. */}
        {cart.items.length > 0 && (
          <Link
            href="/"
            className="button flex justify-between shadow-card lg:hidden"
          >
            <span>
              {count} {count === 1 ? "item" : "items"}, ₹{cart.total}
            </span>
            <span>Order with Genie</span>
          </Link>
        )}
      </aside>
    </main>
  );
}

function DishRow({
  dish,
  canOrder,
  quantity,
  onAdd,
  onChange,
}: {
  dish: Dish;
  canOrder: boolean;
  quantity: number;
  onAdd: () => void;
  onChange: (quantity: number) => void;
}) {
  return (
    <li className="flex items-center gap-4 border-t border-rule py-4">
      <DishPicture
        name={dish.name}
        className={`size-24 shrink-0 ${dish.problem ? "opacity-40 grayscale" : ""}`}
      />
      <div className="min-w-0 flex-1">
        <h2 className="flex items-start gap-2 font-semibold leading-snug">
          <span className="pt-0.5">
            <DietMark
              diet={dish.veg_type === "egg" ? "eggetarian" : dish.veg_type}
            />
          </span>
          {dish.name}
        </h2>
        {dish.problem ? (
          <p className="mt-1 text-sm text-muted">{dish.problem}</p>
        ) : (
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="font-bold tabular-nums">₹{dish.price}</span>
            {canOrder && quantity === 0 && (
              <button
                onClick={onAdd}
                aria-label={`Add ${dish.name}`}
                className="cursor-pointer rounded-lg border-[1.5px] border-warning px-4 py-1 font-bold text-warning hover:bg-chilli hover:text-white"
              >
                Add
              </button>
            )}
            {canOrder && quantity > 0 && (
              <div className="flex items-center rounded-lg bg-chilli font-bold text-white tabular-nums">
                <button
                  onClick={() => onChange(quantity - 1)}
                  aria-label={`One less ${dish.name}`}
                  className="cursor-pointer px-3 py-1.5"
                >
                  −
                </button>
                <span>{quantity}</span>
                <button
                  onClick={() => onChange(quantity + 1)}
                  aria-label={`One more ${dish.name}`}
                  className="cursor-pointer px-3 py-1.5"
                >
                  +
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
