import { answer } from "@/lib/api";
import { cancelOrder } from "@/lib/orders";

// POST /api/orders/order_.../cancel
export function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return answer(async (user) => cancelOrder(user, (await params).id));
}
