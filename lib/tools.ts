// The tools an assistant can use. Both the MCP server and Genie's own chat
// read this list, so every assistant works under the same rules.
//
// Each tool has a description for the assistant, a schema for what goes in, a
// schema for what comes out, and the function it runs. The user is passed in
// from the token, so no tool lets an assistant choose whose cart it touches.
import { z } from "zod";
import { addToCart, MAX_QUANTITY, updateCartItem, viewCart } from "./cart";
import { cancelOrder, placeOrder, previewOrder, trackOrder } from "./orders";
import { getMenu, searchRestaurants, searchSchema } from "./search";
import { getUsual } from "./usual";
import type { User } from "./users";

const vegType = z.enum(["veg", "egg", "nonveg"]);

const dish = z.object({
  dish_id: z.string(),
  name: z.string(),
  price: z.number().describe("Rupees"),
  veg_type: vegType,
  jain_friendly: z.boolean(),
  spice_level: z.number().describe("0 is mild, 5 is hottest"),
  allergens: z.array(z.string()),
  rating: z.number(),
  eta_minutes: z.number().describe("Cooking and delivery time"),
});

const restaurant = z.object({
  restaurant_id: z.string(),
  name: z.string(),
  city: z.string(),
  cuisine: z.string(),
  rating: z.number(),
  is_open: z.boolean(),
  open_hours: z.string(),
});

const searchResult = restaurant.extend({
  eta_minutes: z.number(),
  dishes: z.array(dish),
});

const cartItem = z.object({
  dish_id: z.string(),
  name: z.string(),
  veg_type: vegType,
  price: z.number(),
  quantity: z.number(),
  line_total: z.number(),
});

const cart = z.object({
  restaurant: z
    .object({ restaurant_id: z.string(), name: z.string() })
    .nullable(),
  items: z.array(cartItem),
  total: z.number(),
  eta_minutes: z.number().nullable(),
  deliver_to: z.string(),
  budget: z.number(),
  budget_warning: z.string().nullable(),
});

const order = z.object({
  order_id: z.string(),
  status: z.enum([
    "PLACED",
    "ACCEPTED",
    "PREPARING",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "CANCELLED",
  ]),
  timeline: z.array(z.object({ status: z.string(), at: z.string() })),
  can_cancel: z.boolean(),
  restaurant: z.string(),
  deliver_to: z.string(),
  items: z.array(cartItem),
  total: z.number(),
  eta_minutes: z.number(),
  placed_at: z.string(),
});

const orderId = z.object({
  order_id: z.string().describe("The order_id that place_order returned"),
});

export type Tool = {
  name: string;
  title: string;
  description: string;
  input: z.ZodObject;
  output: z.ZodObject;
  readOnly: boolean;
  run: (user: User, input: unknown) => Promise<unknown>;
};

// Checks the input against the tool's own schema before running it.
function tool<Input extends z.ZodObject>(
  definition: Omit<Tool, "input" | "run"> & {
    input: Input;
    run: (user: User, input: z.infer<Input>) => Promise<unknown>;
  },
): Tool {
  return {
    ...definition,
    run: (user, input) => definition.run(user, definition.input.parse(input)),
  };
}

export const TOOLS: Tool[] = [
  tool({
    name: "search_restaurants",
    title: "Search restaurants",
    description:
      "Find dishes the user can safely eat, grouped by restaurant, fastest first. It searches the user's city and leaves out dishes that break their diet or allergies. If hidden_for_allergens or hidden_for_diet is above 0 and nothing suitable is left, tell the user why.",
    input: searchSchema,
    output: z.object({
      city: z.string(),
      total_restaurants: z.number(),
      restaurants: z.array(searchResult),
      hidden_for_allergens: z.number(),
      hidden_for_diet: z.number(),
      other_options: z
        .array(searchResult)
        .describe("What the user could have instead, when nothing matched"),
      note: z.string().nullable(),
    }),
    readOnly: true,
    run: searchRestaurants,
  }),
  tool({
    name: "get_menu",
    title: "Get a menu",
    description:
      "Get every dish at one restaurant. A dish with a problem can't be ordered by this user, and the text says why.",
    input: z.object({
      restaurant_id: z
        .string()
        .describe("Such as R001, from search_restaurants"),
    }),
    output: restaurant.extend({
      delivers_to_you: z.boolean(),
      dishes: z.array(dish.extend({ problem: z.string().nullable() })),
    }),
    readOnly: true,
    run: (user, { restaurant_id }) => getMenu(user, restaurant_id),
  }),
  tool({
    name: "get_usual_order",
    title: "Get the usual",
    description:
      "See which dishes the user orders most, and how many. Use it when they ask for their usual, their favourite or the same again. A dish with a problem can't be ordered now, and the text says why.",
    input: z.object({}),
    output: z.object({
      dishes: z.array(
        z.object({
          dish_id: z.string(),
          name: z.string(),
          restaurant: z.string(),
          price: z.number(),
          usual_quantity: z.number(),
          times_ordered: z.number(),
          problem: z.string().nullable(),
        }),
      ),
      note: z.string().nullable(),
    }),
    readOnly: true,
    run: getUsual,
  }),
  tool({
    name: "add_to_cart",
    title: "Add to cart",
    description:
      "Add a dish to the user's cart. It is refused if the dish breaks their diet or allergies, or the restaurant is closed or in another city. Don't look for a way around a refusal: offer a different dish. A cart holds one restaurant at a time.",
    input: z.object({
      dish_id: z.string().describe("Such as D0001, from a search or menu"),
      quantity: z
        .number()
        .int()
        .min(1)
        .max(MAX_QUANTITY)
        .optional()
        .describe("How many to add, 1 if left out"),
      start_new_cart: z
        .boolean()
        .optional()
        .describe("Empty the cart first. Use it only if the user agrees to"),
    }),
    output: cart,
    readOnly: false,
    run: (user, { dish_id, quantity, start_new_cart }) =>
      addToCart(user, dish_id, quantity, start_new_cart),
  }),
  tool({
    name: "update_cart_item",
    title: "Change a quantity",
    description:
      "Set how many of a dish are in the cart, such as when the user says 'make it two'. Use 0 to remove the dish.",
    input: z.object({
      dish_id: z.string(),
      quantity: z.number().int().min(0).max(MAX_QUANTITY),
    }),
    output: cart,
    readOnly: false,
    run: (user, { dish_id, quantity }) =>
      updateCartItem(user, dish_id, quantity),
  }),
  tool({
    name: "view_cart",
    title: "View cart",
    description: "See what is in the user's cart and what it costs.",
    input: z.object({}),
    output: cart,
    readOnly: true,
    run: viewCart,
  }),
  tool({
    name: "preview_order",
    title: "Preview the order",
    description:
      "Check the cart and get a confirmation_id for it. This orders nothing. Show the user the dishes, total, address and delivery time, then wait for them to say yes before calling place_order. The id lasts 10 minutes and stops working if the cart changes.",
    input: z.object({}),
    output: cart.extend({
      confirmation_id: z.string(),
      expires_at: z.string(),
      needs_second_yes: z
        .boolean()
        .describe("True above ₹2,000, when the user must confirm twice"),
    }),
    readOnly: false,
    run: previewOrder,
  }),
  tool({
    name: "place_order",
    title: "Place the order",
    description:
      "Order what was previewed. Call it only after the user has seen the preview and said yes. If the status is NEEDS_SECOND_YES, nothing is ordered yet: ask the user to confirm the amount, then call this again with the new confirmation_id.",
    input: z.object({
      confirmation_id: z.string().describe("From preview_order"),
    }),
    output: z.object({
      status: z.enum(["PLACED", "NEEDS_SECOND_YES"]),
      message: z.string(),
      total: z.number(),
      order_id: z.string().optional(),
      eta_minutes: z.number().optional(),
      confirmation_id: z.string().optional(),
      expires_at: z.string().optional(),
    }),
    readOnly: false,
    run: (user, { confirmation_id }) => placeOrder(user, confirmation_id),
  }),
  tool({
    name: "track_order",
    title: "Track an order",
    description: "See which stage one of the user's orders has reached.",
    input: orderId,
    output: order,
    readOnly: true,
    run: (user, { order_id }) => trackOrder(user, order_id),
  }),
  tool({
    name: "cancel_order",
    title: "Cancel an order",
    description:
      "Cancel an order when the user asks. It works until the order is out for delivery.",
    input: orderId,
    output: order,
    readOnly: false,
    run: (user, { order_id }) => cancelOrder(user, order_id),
  }),
];
