"use client";

import { useEffect } from "react";
import { DietMark } from "@/components/diet-mark";
import type { Cart } from "@/lib/cart";
import type { Order } from "@/lib/orders";
import type { SlipState } from "@/lib/slip";

const rupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

// The paper slip. It fills in as Genie takes the order, gets stamped when the
// order is placed, and then follows the delivery.
export function OrderSlip({
  slip,
  isWaitingForYes,
  onYes,
  onCheckOut,
  onOrder,
}: {
  slip: SlipState;
  isWaitingForYes: boolean;
  onYes: () => void;
  onCheckOut: () => void;
  onOrder: (order: Order) => void;
}) {
  if (slip.order) return <PlacedOrder order={slip.order} onOrder={onOrder} />;
  if (slip.cart) {
    return (
      <CartSlip
        cart={slip.cart}
        isWaitingForYes={isWaitingForYes}
        onYes={onYes}
        onCheckOut={onCheckOut}
      />
    );
  }
  return (
    <Paper title="Order slip" className="hidden lg:block">
      <p className="py-4 text-muted">Nothing written down yet.</p>
      {[1, 2, 3].map((line) => (
        <div key={line} className="h-11 border-t border-rule" />
      ))}
    </Paper>
  );
}

function CartSlip({
  cart,
  isWaitingForYes,
  onYes,
  onCheckOut,
}: {
  cart: Cart;
  isWaitingForYes: boolean;
  onYes: () => void;
  onCheckOut: () => void;
}) {
  return (
    <Paper title={cart.restaurant?.name ?? "Order slip"}>
      <Items items={cart.items} />
      <Row label="Total" value={rupees(cart.total)} isTotal />
      {cart.total > cart.budget && (
        <p className="pb-3 text-sm font-medium text-stamp">
          {rupees(cart.total - cart.budget)} over your usual{" "}
          {rupees(cart.budget)}
        </p>
      )}
      <Row label="Arrives in about" value={`${cart.eta_minutes} min`} />
      <Address text={cart.deliver_to} />
      <button
        onClick={isWaitingForYes ? onYes : onCheckOut}
        className="mt-1 w-full cursor-pointer bg-leaf py-3 font-semibold text-white hover:bg-ink"
      >
        {isWaitingForYes
          ? `Yes, place it for ${rupees(cart.total)}`
          : "Check the order"}
      </button>
    </Paper>
  );
}

const STAGES = [
  ["PLACED", "Order placed"],
  ["ACCEPTED", "Restaurant accepted"],
  ["PREPARING", "Cooking"],
  ["OUT_FOR_DELIVERY", "On the way"],
  ["DELIVERED", "Delivered"],
] as const;

function PlacedOrder({
  order,
  onOrder,
}: {
  order: Order;
  onOrder: (order: Order) => void;
}) {
  const { order_id: id, status } = order;
  const isFinished = status === "DELIVERED" || status === "CANCELLED";

  // Listens for new stages until the order is delivered or cancelled.
  useEffect(() => {
    if (isFinished) return;
    const updates = new EventSource(`/api/orders/${id}/live`);
    updates.onmessage = (message) => onOrder(JSON.parse(message.data));
    return () => updates.close();
    // onOrder is new on every draw, and must not restart the connection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isFinished]);

  const stamp = { CANCELLED: "Cancelled", DELIVERED: "Delivered" }[
    status as string
  ];
  return (
    <Paper title={order.restaurant} stamp={stamp ?? "Placed"}>
      <Items items={order.items} />
      <Row label="Total" value={rupees(order.total)} isTotal />
      <Address text={order.deliver_to} />
      <ol aria-label="Delivery progress" className="border-t-2 border-ink">
        {STAGES.map(([stage, label]) => {
          const reached = order.timeline.find((step) => step.status === stage);
          if (!reached && status === "CANCELLED") return null;
          return (
            <li
              key={stage}
              className={`flex justify-between border-b border-rule py-2 ${reached ? "" : "text-muted opacity-60"} ${stage === status ? "font-bold" : ""}`}
            >
              <span>{label}</span>
              {reached && (
                <time dateTime={reached.at} className="tabular-nums">
                  {new Date(reached.at).toLocaleTimeString("en-IN", {
                    hour: "numeric",
                    minute: "2-digit",
                    timeZone: "Asia/Kolkata",
                  })}
                </time>
              )}
            </li>
          );
        })}
      </ol>
      {!isFinished && (
        <p className="pt-3 text-sm text-muted">
          A real order would take about {order.eta_minutes} minutes. This demo
          takes three.
        </p>
      )}
    </Paper>
  );
}

function Paper({
  title,
  stamp,
  className = "",
  children,
}: {
  title: string;
  stamp?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`torn-edge relative bg-slip px-6 pt-5 ${className}`}>
      <h2 className="border-b-2 border-ink pb-2 font-display text-lg font-bold">
        {title}
      </h2>
      {children}
      {stamp && (
        <p
          key={stamp}
          className="stamped absolute top-3 right-4 border-2 border-stamp bg-slip px-2.5 py-0.5 font-display text-lg font-bold text-stamp"
        >
          {stamp}
        </p>
      )}
    </section>
  );
}

function Items({ items }: { items: Cart["items"] }) {
  return (
    <ul>
      {items.map((item) => (
        <li
          key={item.dish_id}
          className="written flex items-start gap-2 border-b border-rule py-2.5"
        >
          <span className="pt-1">
            <DietMark
              diet={item.veg_type === "egg" ? "eggetarian" : item.veg_type}
            />
          </span>
          <span className="flex-1">
            {item.quantity} × {item.name}
          </span>
          <span className="tabular-nums">{rupees(item.line_total)}</span>
        </li>
      ))}
    </ul>
  );
}

function Address({ text }: { text: string }) {
  return (
    <p className="border-t border-rule py-3 text-sm text-muted">To {text}</p>
  );
}

function Row({
  label,
  value,
  isTotal = false,
}: {
  label: string;
  value: string;
  isTotal?: boolean;
}) {
  return (
    <p
      className={`flex justify-between py-3 ${isTotal ? "font-display text-xl font-bold" : "border-t border-rule"}`}
    >
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </p>
  );
}
