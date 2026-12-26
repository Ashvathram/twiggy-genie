import { answer } from "@/lib/api";
import { searchRestaurants, searchSchema } from "@/lib/search";

// GET /api/restaurants?query=dosa&max_price=300&max_eta_minutes=40
export function GET(request: Request) {
  return answer((user) => {
    const { searchParams } = new URL(request.url);
    const filters: Record<string, unknown> = {};
    // A web address only carries text, so turn numbers and yes/no back.
    for (const [name, value] of searchParams) {
      if (name === "avoid_allergens") filters[name] = value.split(",");
      else if (/^(min|max)_|^limit$/.test(name)) filters[name] = Number(value);
      else if (/_only$|_closed$/.test(name)) filters[name] = value === "true";
      else filters[name] = value;
    }
    return searchRestaurants(user, searchSchema.parse(filters));
  });
}
