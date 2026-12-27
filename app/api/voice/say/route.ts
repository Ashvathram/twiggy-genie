import { z } from "zod";
import { notLoggedIn } from "@/lib/api";
import { requestUser } from "@/lib/session";
import { say } from "@/lib/voice";

const schema = z.object({ text: z.string().trim().min(1).max(800) });

// POST /api/voice/say {"text": "Shall I place it?"} replies with a WAV file.
export async function POST(request: Request) {
  if (!(await requestUser(request))) return notLoggedIn();

  const body = schema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json(
      { error: { code: "BAD_REQUEST", message: z.prettifyError(body.error) } },
      { status: 400 },
    );
  }

  try {
    return new Response(await say(body.data.text), {
      headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error(`say: ${error}`);
    return Response.json(
      { error: { code: "BUSY", message: "Genie lost its voice just now." } },
      { status: 503 },
    );
  }
}
