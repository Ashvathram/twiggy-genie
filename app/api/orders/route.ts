import { z } from "zod";
import { answer } from "@/lib/api";
import { listOrders, placeOrder } from "@/lib/orders";

const placeSchema = z.object({ confirmation_id: z.string() });

// GET /api/orders lists the user's latest orders.
export function GET() {
  return answer(listOrders);
}

// POST /api/orders {"confirmation_id": "confirm_..."} places the order.
export function POST(request: Request) {
  return answer(async (user) => {
    const body = placeSchema.parse(await request.json());
    return placeOrder(user, body.confirmation_id);
  });
}
