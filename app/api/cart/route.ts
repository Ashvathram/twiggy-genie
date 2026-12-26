import { z } from "zod";
import { answer } from "@/lib/api";
import { addToCart, updateCartItem, viewCart } from "@/lib/cart";

const addSchema = z.object({
  dish_id: z.string(),
  quantity: z.number().optional(),
  start_new_cart: z.boolean().optional(),
});
const updateSchema = z.object({ dish_id: z.string(), quantity: z.number() });

// GET /api/cart shows the cart.
export function GET() {
  return answer(viewCart);
}

// POST /api/cart {"dish_id": "D0001", "quantity": 2} adds a dish.
export function POST(request: Request) {
  return answer(async (user) => {
    const body = addSchema.parse(await request.json());
    return addToCart(user, body.dish_id, body.quantity, body.start_new_cart);
  });
}

// PATCH /api/cart {"dish_id": "D0001", "quantity": 0} changes or removes one.
export function PATCH(request: Request) {
  return answer(async (user) => {
    const body = updateSchema.parse(await request.json());
    return updateCartItem(user, body.dish_id, body.quantity);
  });
}
