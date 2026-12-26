import { setTimeout as wait } from "node:timers/promises";
import { trackOrder, type Order } from "@/lib/orders";
import { currentUser } from "@/lib/session";

export const maxDuration = 240;

// GET /api/orders/order_.../live
// Keeps the connection open and sends the order each time its status changes,
// until it is delivered or cancelled (server-sent events).
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user) return new Response("Log in first.", { status: 401 });
  const { id } = await params;

  const encoder = new TextEncoder();
  const updates = new ReadableStream({
    async start(controller) {
      let last: Order["status"] | null = null;
      while (!request.signal.aborted) {
        const order = await trackOrder(user, id).catch(() => null);
        if (!order || request.signal.aborted) break;
        if (order.status !== last) {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(order)}\n\n`),
          );
          last = order.status;
        }
        if (last === "DELIVERED" || last === "CANCELLED") break;
        await wait(2000);
      }
      if (!request.signal.aborted) controller.close();
    },
  });
  return new Response(updates, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store",
    },
  });
}
