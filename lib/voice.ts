// Genie's ears and voice. Both use Google models made for speech, which have
// their own free quota, so talking doesn't use up the one for ordering.
import { GoogleGenAI } from "@google/genai";
import dishes from "@/data/dishes.json";

const HEARING_MODEL = "gemini-3.5-transcribe";
const SPEAKING_MODEL = "gemini-3.8-flash-lite-tts";
const SECONDS_TO_HEAR = 8;
const SECONDS_TO_SPEAK = 12;

// The words it should expect. Without them "idli" comes back as "Italy".
// "Masala Dosa (Large)" is listed once, as "Masala Dosa".
const MENU_WORDS = [
  ...new Set(dishes.map((dish) => dish.name.replace(/ \(.*/, ""))),
];

// The speech models are only in the beta version of the API for now.
const gemini = () =>
  new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    apiVersion: "v1beta",
  });
const within = (seconds: number) => ({
  retries: { strategy: "none" as const },
  timeout_ms: seconds * 1000,
});

// Turns a recording into text.
export async function hear(recording: Buffer, mimeType: string) {
  const { output_text } = await gemini().interactions.create(
    {
      model: HEARING_MODEL,
      input: [
        {
          type: "audio",
          data: recording.toString("base64"),
          mime_type: mimeType,
        },
      ],
      generation_config: {
        transcription_config: {
          custom_vocabulary: MENU_WORDS,
          language_codes: ["en-IN", "hi-IN"],
        },
      },
      store: false,
    },
    within(SECONDS_TO_HEAR),
  );
  return output_text?.trim() ?? "";
}

// Turns text into a WAV file.
export async function say(text: string) {
  const { output_audio } = await gemini().interactions.create(
    {
      model: SPEAKING_MODEL,
      input: [
        {
          type: "user_input",
          content: [
            {
              type: "text",
              text,
              annotations: [
                {
                  type: "speech_metadata",
                  style:
                    "A friendly waiter in Bengaluru with an Indian accent. Relaxed and quick, not a radio advert.",
                },
              ],
            },
          ],
        },
      ],
      response_format: { type: "audio" },
      generation_config: { speech_config: [{ voice: "Sulafat" }] },
      store: false,
    },
    within(SECONDS_TO_SPEAK),
  );
  if (!output_audio?.data) throw new Error("The model sent no sound.");
  return Buffer.from(output_audio.data, "base64");
}
