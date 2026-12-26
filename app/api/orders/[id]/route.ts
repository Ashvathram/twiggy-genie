import { answer } from "@/lib/api";
import { trackOrder } from "@/lib/orders";

// GET /api/orders/order_... shows where an order has got to.
export function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return answer(async (user) => trackOrder(user, (await params).id));
}
