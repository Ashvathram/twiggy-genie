"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { GenieEvent } from "@/lib/genie";
import type { SlipState } from "@/lib/slip";
import { CHECK_OUT, isWaitingForYes, type Entry } from "@/lib/transcript";
import { DishPicture } from "../dish-picture";
import { OrderSlip } from "./order-slip";
import { ToolNote } from "./tool-note";
import { speak, useVoice, type Voice } from "./use-voice";

export function Chat({
  greeting,
  starters,
  ideas,
  savedEntries,
  savedSlip,
  children,
}: {
  greeting: string;
  starters: string[];
  ideas: string[];
  savedEntries: Entry[];
  savedSlip: SlipState;
  // Restaurants to look through before the chat starts.
  children: React.ReactNode;
}) {
  const [entries, setEntries] = useState(savedEntries);
  const [slip, setSlip] = useState(savedSlip);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const router = useRouter();
  // If they spoke, Genie speaks back.
  const voice = useVoice((message) => send(message, speak));
  const end = useRef<HTMLDivElement>(null);

  // Keeps the newest line in view.
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [entries, isBusy]);

  function handle(event: GenieEvent) {
    if (event.type === "text") {
      setEntries((before) => addText(before, event.text));
    } else if (event.type === "tool") {
      setEntries((before) => [...before, event]);
    } else if (event.type === "slip") {
      setSlip(event.slip);
    } else if (event.type === "error") {
      setProblem(event.message);
    }
  }

  async function send(message: string, onReply?: (reply: string) => void) {
    let reply = "";
    setProblem(null);
    setIsBusy(true);
    setEntries((before) => [...before, { type: "user", text: message }]);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      if (response.status === 401) return router.push("/login");
      if (!response.ok || !response.body) throw new Error("No reply");
      for await (const event of readEvents(response.body)) {
        handle(event);
        if (event.type === "text") reply += event.text;
      }
      onReply?.(reply);
    } catch {
      setProblem("The connection dropped. Check your internet and try again.");
    } finally {
      setIsBusy(false);
    }
  }

  async function startOver() {
    await fetch("/api/chat", { method: "DELETE" });
    setEntries([]);
    setProblem(null);
  }

  const isWaiting = isWaitingForYes(entries);
  const orderSlip = (
    <OrderSlip slip={slip} onOrder={(order) => setSlip({ cart: null, order })}>
      <button
        disabled={isBusy}
        onClick={() => send(isWaiting ? "Yes, place the order." : CHECK_OUT)}
        className="button mt-1 w-full"
      >
        {isWaiting ? "Yes, place the order" : "Check the order"}
      </button>
    </OrderSlip>
  );
  const composer = <Composer isBusy={isBusy} onSend={send} voice={voice} />;
  const trouble = (problem ?? voice.problem) && (
    <p role="alert" className="mt-4 font-semibold text-warning">
      {problem ?? voice.problem}
    </p>
  );

  if (entries.length === 0) {
    const hasOrder = slip.cart !== null || slip.order !== null;
    return (
      <main>
        <Hero greeting={greeting} starters={starters} onPick={send}>
          {composer}
          {trouble}
        </Hero>
        <div
          className={`mx-auto max-w-6xl px-5 pb-16 pt-10 sm:px-8 ${hasOrder ? "grid items-start gap-x-8 gap-y-10 lg:grid-cols-[1fr_21rem]" : ""}`}
        >
          {hasOrder && <aside className="lg:order-2">{orderSlip}</aside>}
          <div className="min-w-0 space-y-12">
            <Ideas dishes={ideas} onPick={send} />
            {children}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto grid max-w-6xl items-start gap-6 px-3 pb-6 pt-4 sm:px-8 sm:pt-6 lg:grid-cols-[1fr_21rem]">
      <section
        aria-label="Chat with Genie"
        className="flex min-h-[calc(100dvh-7rem)] flex-col rounded-3xl bg-slip px-5 pt-5 shadow-card sm:px-8"
      >
        <div className="flex-1 pb-6">
          <button
            onClick={startOver}
            disabled={isBusy}
            className="cursor-pointer text-sm font-semibold text-warning hover:underline disabled:opacity-50"
          >
            Start a new chat
          </button>
          <ol aria-live="polite">
            {entries.map((entry, index) => (
              <li key={index}>
                <Line entry={entry} />
              </li>
            ))}
          </ol>
          {isBusy && (
            <p role="status" className="mt-4 text-muted">
              Genie is on it…
            </p>
          )}
          {trouble}
        </div>
        <div className="mb-4 lg:hidden">{orderSlip}</div>
        {/* The margin leaves room for the text box, which floats on top. */}
        <div ref={end} className="scroll-mb-28" />
        <div className="sticky bottom-0 -mx-5 rounded-b-3xl bg-slip px-3 pb-3 sm:-mx-8 sm:px-6 sm:pb-6">
          {composer}
        </div>
      </section>
      <aside aria-label="Your order" className="sticky top-6 hidden lg:block">
        {orderSlip}
      </aside>
    </main>
  );
}

function Hero({
  greeting,
  starters,
  onPick,
  children,
}: {
  greeting: string;
  starters: string[];
  onPick: (message: string) => void;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden bg-band">
      <div className="relative mx-auto max-w-6xl px-5 pb-10 pt-6 sm:px-8 lg:pb-16 lg:pt-10">
        <div className="relative z-10 max-w-2xl">
          <h1 className="font-display text-5xl font-extrabold leading-none tracking-tight text-balance sm:text-6xl">
            {greeting}
          </h1>
          <div className="mt-7">{children}</div>
          <ul className="mt-4 flex flex-wrap gap-2">
            {starters.map((starter) => (
              <li key={starter}>
                <button
                  onClick={() => onPick(starter)}
                  className="cursor-pointer rounded-full bg-page px-4 py-2 text-left font-semibold hover:bg-ink hover:text-slip"
                >
                  {starter}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <Spread />
      </div>
    </section>
  );
}

// Three plates beside the headline. They stay inside the band, so none is cut.
export function Spread() {
  return (
    <div
      aria-hidden="true"
      className="absolute right-8 top-1/2 hidden h-80 w-80 -translate-y-1/2 lg:block"
    >
      <DishPicture
        name="Paneer Butter Masala"
        className="absolute right-0 top-0 size-44"
      />
      <DishPicture
        name="Mysore Masala Dosa"
        className="absolute left-0 top-20 size-44 rotate-6"
      />
      <DishPicture
        name="Gulab Jamun"
        className="absolute bottom-0 right-2 size-36"
      />
    </div>
  );
}

function Ideas({
  dishes,
  onPick,
}: {
  dishes: string[];
  onPick: (message: string) => void;
}) {
  return (
    <section>
      <h2 className="font-display text-2xl font-extrabold tracking-tight">
        Good at this hour
      </h2>
      <ul className="side-scroll -mx-5 mt-4 gap-5 px-5 sm:mx-0 sm:px-0">
        {dishes.map((dish) => (
          <li key={dish} className="shrink-0">
            <button
              onClick={() => onPick(dish)}
              className="group w-28 cursor-pointer text-center font-semibold leading-tight"
            >
              <DishPicture
                name={dish}
                className="mb-2 size-28 transition-transform group-hover:-rotate-12"
              />
              {dish}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Line({ entry }: { entry: Entry }) {
  if (entry.type === "tool") return <ToolNote note={entry} />;
  if (entry.type === "user") {
    return (
      <p className="ml-auto mt-7 w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-mango text-coal px-4 py-2.5 text-lg font-semibold">
        {entry.text}
      </p>
    );
  }
  return (
    <p className="mt-4 max-w-prose text-lg whitespace-pre-wrap">{entry.text}</p>
  );
}

function Composer({
  isBusy,
  onSend,
  voice,
}: {
  isBusy: boolean;
  onSend: (message: string) => void;
  voice: Voice;
}) {
  const [text, setText] = useState("");

  function submit() {
    const message = text.trim();
    if (!message || isBusy) return;
    setText("");
    onSend(message);
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="flex items-end gap-2 rounded-2xl border-2 border-ink bg-slip p-1.5"
    >
      <label htmlFor="message" className="sr-only">
        Message to Genie
      </label>
      <textarea
        id="message"
        rows={1}
        maxLength={1000}
        value={voice.isListening ? voice.hearing : text}
        readOnly={voice.isListening}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          // Enter sends and Shift+Enter starts a new line. Someone typing
          // Hindi may use Enter to pick a word, so leave that alone.
          const isPicking = event.nativeEvent.isComposing;
          if (event.key === "Enter" && !event.shiftKey && !isPicking) {
            event.preventDefault();
            submit();
          }
        }}
        placeholder={voice.isListening ? "Listening…" : "A dish or a craving"}
        className="field-sizing-content max-h-32 min-w-0 flex-1 resize-none px-3 py-2.5 text-lg outline-none"
      />
      {/* With nothing typed there is nothing to send, so offer to listen. */}
      {voice.canListen && !text.trim() ? (
        <button
          type="button"
          onClick={voice.isListening ? voice.stop : voice.listen}
          disabled={isBusy}
          className="button"
        >
          {voice.isListening ? "Done" : "Speak"}
        </button>
      ) : (
        <button disabled={isBusy || !text.trim()} className="button">
          Send
        </button>
      )}
    </form>
  );
}

// Joins new words onto Genie's current line, or starts one.
function addText(entries: Entry[], text: string): Entry[] {
  const last = entries.at(-1);
  if (last?.type !== "genie") return [...entries, { type: "genie", text }];
  return [...entries.slice(0, -1), { type: "genie", text: last.text + text }];
}

// The reply arrives in chunks that can end mid-line, so keep the unfinished
// part until the rest of it comes.
async function* readEvents(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let unfinished = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) return;
    const lines = (unfinished + decoder.decode(value, { stream: true })).split(
      "\n",
    );
    unfinished = lines.pop() ?? "";
    for (const line of lines) yield JSON.parse(line) as GenieEvent;
  }
}
