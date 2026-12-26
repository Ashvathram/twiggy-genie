import { answer } from "@/lib/api";
import { getMenu } from "@/lib/search";

// GET /api/restaurants/R001/menu
export function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return answer(async (user) => getMenu(user, (await params).id));
}
