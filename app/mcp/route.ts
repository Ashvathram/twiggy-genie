import { createMcpHandler } from "@modelcontextprotocol/server";
import { createMcpServer } from "@/lib/mcp";
import { findUserId } from "@/lib/tokens";
import { getUser } from "@/lib/users";

// The address other AI assistants connect to. Each request carries the user's
// token in its header: "Authorization: Bearer <token>".
async function handle(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.match(/^Bearer +(\S+)$/i)?.[1];
  const userId = token && (await findUserId(token, "mcp"));
  const user = userId && (await getUser(userId));
  if (!user) {
    return Response.json(
      { error: "invalid_token", error_description: "Send a valid token." },
      { status: 401, headers: { "WWW-Authenticate": "Bearer" } },
    );
  }

  // Nothing is kept between requests, so any server can answer the next one.
  const handler = createMcpHandler(() => createMcpServer(user), {
    responseMode: "json",
  });
  return handler.fetch(request);
}

export { handle as GET, handle as POST, handle as DELETE };
