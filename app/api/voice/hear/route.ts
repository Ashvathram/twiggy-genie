import { notLoggedIn } from "@/lib/api";
import { requestUser } from "@/lib/session";
import { hear } from "@/lib/voice";

const BIGGEST_RECORDING = 2_000_000; // bytes, which is a few minutes of speech

// POST /api/voice/hear with a recording as the body. Replies {"text": "..."}.
export async function POST(request: Request) {
  if (!(await requestUser(request))) return notLoggedIn();

  // "audio/webm;codecs=opus" becomes "audio/webm".
  const [mimeType] = (request.headers.get("content-type") ?? "").split(";");
  const recording = Buffer.from(await request.arrayBuffer());
  const isUsable =
    mimeType.startsWith("audio/") &&
    recording.length > 0 &&
    recording.length <= BIGGEST_RECORDING;
  if (!isUsable) {
    return Response.json(
      { error: { code: "BAD_REQUEST", message: "Send a short recording." } },
      { status: 400 },
    );
  }

  try {
    return Response.json({ text: await hear(recording, mimeType) });
  } catch (error) {
    console.error(`hear: ${error}`);
    return Response.json(
      { error: { code: "BUSY", message: "Genie couldn't listen just now." } },
      { status: 503 },
    );
  }
}
