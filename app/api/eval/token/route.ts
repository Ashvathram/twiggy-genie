import { z } from "zod";
import { testUserSchema } from "@/lib/test-user";
import { createToken } from "@/lib/tokens";
import { createUser } from "@/lib/users";

// POST /api/eval/token
// {"diet": "veg", "allergens": ["peanut"], "city": "Pune", "budget": 500}
// Makes a new user for the judges' tests and returns their MCP token. It is
// open to anyone, as the brief asks, and can't reach any existing user.
export async function POST(request: Request) {
  const body = testUserSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json(
      { error: { code: "BAD_REQUEST", message: z.prettifyError(body.error) } },
      { status: 400 },
    );
  }
  const user = await createUser(body.data);
  return Response.json({ token: await createToken(user!.id, "mcp") });
}
