import { answer } from "@/lib/api";
import { previewOrder } from "@/lib/orders";

// POST /api/orders/preview returns the order and its confirmation id.
export function POST() {
  return answer(previewOrder);
}
