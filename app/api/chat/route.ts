import { z } from "zod";
import { answerMessage, clearChat } from "@/lib/genie";
import { requestUser } from "@/lib/session";

// The longest a reply may take, in seconds.
export const maxDuration = 120;

const messageSchema = z.object({
  message: z.string().trim().min(1).max(1000),
});

const notLoggedIn = () =>
  Response.json(
    { error: { code: "NOT_LOGGED_IN", message: "Log in first." } },
    { status: 401 },
  );

// POST /api/chat {"message": "a dessert under 150"}
// Replies with one JSON event per line, sent as soon as each one happens.
export async function POST(request: Request) {
  const user = await requestUser(request);
  if (!user) return notLoggedIn();

  const body = messageSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json(
      { error: { code: "BAD_REQUEST", message: z.prettifyError(body.error) } },
      { status: 400 },
    );
  }

  let isOpen = true;
  const encoder = new TextEncoder();
  const events = new ReadableStream({
    async start(controller) {
      await answerMessage(user, body.data.message, (event) => {
        if (isOpen) {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        }
      });
      if (isOpen) controller.close();
    },
    // The user closed the page. Genie still finishes and saves the chat.
    cancel() {
      isOpen = false;
    },
  });
  return new Response(events, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "no-store",
    },
  });
}

// DELETE /api/chat starts a new conversation. The cart and orders stay.
export async function DELETE(request: Request) {
  const user = await requestUser(request);
  if (!user) return notLoggedIn();
  await clearChat(user.id);
  return Response.json({ cleared: true });
}
