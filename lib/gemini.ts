// Talks to Gemini, the AI model behind Genie.
import { GoogleGenAI, type Interactions } from "@google/genai";
import { z } from "zod";
import { TOOLS } from "./tools";

// A conversation is a list of steps: what the user said, what the model
// thought, said or asked a tool for, and what the tool answered.
export type Step = Interactions.Step;

// One request to the model, with the tokens it read and wrote.
export type ModelCall = { model: string; input: number; output: number };

export type Model = (request: {
  instructions: string;
  steps: Step[];
  onText: (text: string) => void;
}) => Promise<{ steps: Step[]; call: ModelCall }>;

// We ask the first. If it is busy or out of free quota we ask the next, and
// leave the busy one alone for a while. The Lite models go first because they
// answer in about two seconds and their free quota is larger: 15 requests a
// minute, against 20 a day for gemini-3.8-flash when we measured it.
const MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.8-flash",
];
const SECONDS_TO_REPLY = 15;
const SECONDS_TO_REST = 30;
const restingUntil = new Map<string, number>();

const FUNCTIONS = TOOLS.map((tool) => ({
  type: "function" as const,
  name: tool.name,
  description: tool.description,
  parameters: z.toJSONSchema(tool.input),
}));

// Sends the conversation and returns the steps the model adds to it. Text is
// passed to onText as it is written, so the user isn't left waiting.
export const askGemini: Model = async (request) => {
  let hasSpoken = false;
  const onText = (text: string) => {
    hasSpoken = true;
    request.onText(text);
  };

  const isRested = (model: string) =>
    (restingUntil.get(model) ?? 0) < Date.now();
  const rested = MODELS.filter(isRested);

  let problem: unknown;
  for (const model of rested.length > 0 ? rested : MODELS) {
    try {
      return await askOne(model, { ...request, onText });
    } catch (error) {
      console.error(`${model}: ${error}`);
      restingUntil.set(model, Date.now() + SECONDS_TO_REST * 1000);
      problem = error;
      // Once the user has seen half an answer, don't start another one.
      if (hasSpoken) break;
    }
  }
  throw problem;
};

const askOne = async (
  model: string,
  { instructions, steps, onText }: Parameters<Model>[0],
) => {
  const gemini = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const stream = await gemini.interactions.create(
    {
      model,
      system_instruction: instructions,
      input: steps,
      tools: FUNCTIONS,
      generation_config: { thinking_level: "low" },
      store: false, // we keep the conversation ourselves
      stream: true,
    },
    // The library would silently retry a busy model for minutes. Give up
    // quickly, so that the next model can answer.
    { retries: { strategy: "none" }, timeout_ms: SECONDS_TO_REPLY * 1000 },
  );

  // Each step arrives in small pieces. Put them back together.
  const added: Step[] = [];
  const toolInputs: Record<number, string> = {};
  const call: ModelCall = { model, input: 0, output: 0 };

  for await (const event of stream) {
    if (event.event_type === "step.start") {
      added[event.index] = event.step;
    } else if (event.event_type === "step.delta") {
      const step = added[event.index];
      const { delta } = event;
      if (delta.type === "text" && step.type === "model_output") {
        const text = delta.text ?? "";
        const [content] = (step.content ??= []);
        if (content?.type === "text") content.text += text;
        else step.content.push({ type: "text", text });
        onText(text);
      } else if (delta.type === "arguments_delta") {
        toolInputs[event.index] =
          (toolInputs[event.index] ?? "") + (delta.arguments ?? "");
      } else if (
        delta.type === "thought_signature" &&
        step.type === "thought"
      ) {
        // Gemini signs its thoughts and wants them back unchanged.
        step.signature = (step.signature ?? "") + (delta.signature ?? "");
      }
    } else if (event.event_type === "step.stop") {
      const step = added[event.index];
      const input = toolInputs[event.index];
      if (step.type === "function_call" && input) {
        step.arguments = JSON.parse(input);
      }
    } else if (event.event_type === "interaction.completed") {
      call.input = event.interaction.usage?.total_input_tokens ?? 0;
      call.output =
        (event.interaction.usage?.total_output_tokens ?? 0) +
        (event.interaction.usage?.total_thought_tokens ?? 0);
    } else if (event.event_type === "error") {
      throw new Error(`Gemini stopped: ${event.error?.message}`);
    }
  }
  return { steps: added.filter(Boolean), call };
};
