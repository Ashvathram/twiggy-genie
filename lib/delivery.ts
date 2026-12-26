// Delivery times, and the simulator that moves an order along.
import { CITY_CENTRE, PLACES } from "./places";

type Position = { lat: number; lng: number };

// The brief gives no speed, so we assume a scooter in city traffic.
const SPEED_KMH = 20;

export function positionOf(user: { city: string; area: string }): Position {
  const areas = PLACES[user.city];
  return areas[user.area] ?? areas[CITY_CENTRE];
}

// The straight-line distance over the curve of the earth (haversine formula).
export function distanceKm(from: Position, to: Position) {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const a =
    Math.sin(radians(to.lat - from.lat) / 2) ** 2 +
    Math.cos(radians(from.lat)) *
      Math.cos(radians(to.lat)) *
      Math.sin(radians(to.lng - from.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

// Delivery time = cooking time + travel time.
export function etaMinutes(prepMinutes: number, km: number) {
  return prepMinutes + Math.ceil((km / SPEED_KMH) * 60);
}

export type OrderStatus =
  | "PLACED"
  | "ACCEPTED"
  | "PREPARING"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";

// Seconds after ordering at which each stage starts. A real order takes the
// whole ETA, but a demo has to finish while someone is watching.
const STAGES: [OrderStatus, number][] = [
  ["PLACED", 0],
  ["ACCEPTED", 20],
  ["PREPARING", 45],
  ["OUT_FOR_DELIVERY", 105],
  ["DELIVERED", 180],
];

type OrderTimes = { placed_at: Date; cancelled_at: Date | null };

// We store when an order was placed and work out its stage from the clock.
// Nothing has to run in the background, and the stage is never out of date.
export function orderStatus(order: OrderTimes, now = new Date()): OrderStatus {
  if (order.cancelled_at) return "CANCELLED";
  const seconds = (now.getTime() - order.placed_at.getTime()) / 1000;
  const reached = STAGES.filter(([, startsAt]) => startsAt <= seconds);
  return reached.at(-1)?.[0] ?? "PLACED";
}

// The stages this order has reached, with the time of each.
export function orderTimeline(order: OrderTimes, now = new Date()) {
  const until = order.cancelled_at ?? now;
  const timeline = STAGES.map(([status, seconds]) => ({
    status,
    at: new Date(order.placed_at.getTime() + seconds * 1000),
  })).filter((stage) => stage.at <= until || stage.status === "PLACED");
  if (order.cancelled_at) {
    timeline.push({ status: "CANCELLED", at: order.cancelled_at });
  }
  return timeline.map(({ status, at }) => ({ status, at: at.toISOString() }));
}

// An order can be cancelled until it leaves the restaurant.
export function canCancel(status: OrderStatus) {
  return ["PLACED", "ACCEPTED", "PREPARING"].includes(status);
}
