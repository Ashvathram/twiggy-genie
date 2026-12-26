"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { GenieEvent } from "@/lib/genie";
import type { SlipState } from "@/lib/slip";
import { CHECK_OUT, isWaitingForYes, type Entry } from "@/lib/transcript";
import { OrderSlip } from "./order-slip";
import { ToolNote } from "./tool-note";
import { speak, useVoice, type Voice } from "./use-voice";

export function Chat({
  greeting,
  starters,
  savedEntries,
  savedSlip,
}: {
  greeting: string;
  starters: string[];
  savedEntries: Entry[];
  savedSlip: SlipState;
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

  const orderSlip = (
    <OrderSlip
      slip={slip}
      isWaitingForYes={!isBusy && isWaitingForYes(entries)}
      onYes={() => send("Yes, place the order.")}
      onCheckOut={() => send(CHECK_OUT)}
      onOrder={(order) => setSlip({ cart: null, order })}
    />
  );

  return (
    <main className="mx-auto grid max-w-5xl gap-x-14 px-5 sm:px-8 lg:grid-cols-[1fr_22rem]">
      <section
        aria-label="Chat with Genie"
        className="flex min-h-[calc(100dvh-5.5rem)] flex-col"
      >
        <div className="flex-1 pb-6">
          {entries.length === 0 ? (
            <Welcome greeting={greeting} starters={starters} onPick={send} />
          ) : (
            <>
              <button
                onClick={startOver}
                disabled={isBusy}
                className="cursor-pointer text-sm text-muted hover:underline disabled:opacity-50"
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
            </>
          )}
          {isBusy && (
            <p role="status" className="mt-4 text-muted">
              Genie is on it…
            </p>
          )}
          {(problem ?? voice.problem) && (
            <p role="alert" className="mt-4 font-medium text-stamp">
              {problem ?? voice.problem}
            </p>
          )}
        </div>
        <div className="lg:hidden">{orderSlip}</div>
        {/* The margin leaves room for the text box, which floats on top. */}
        <div ref={end} className="scroll-mb-28" />
        <Composer isBusy={isBusy} onSend={send} voice={voice} />
      </section>
      <aside aria-label="Your order" className="hidden lg:block">
        <div className="sticky top-6">{orderSlip}</div>
      </aside>
    </main>
  );
}

function Welcome({
  greeting,
  starters,
  onPick,
}: {
  greeting: string;
  starters: string[];
  onPick: (message: string) => void;
}) {
  return (
    <div className="pt-4 lg:pt-14">
      <h1 className="font-display text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">
        {greeting}
      </h1>
      <ul className="mt-8 max-w-md border-t border-rule">
        {starters.map((starter) => (
          <li key={starter} className="border-b border-rule">
            <button
              onClick={() => onPick(starter)}
              className="w-full cursor-pointer py-3 text-left text-lg italic hover:text-leaf hover:underline"
            >
              “{starter}”
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Line({ entry }: { entry: Entry }) {
  if (entry.type === "tool") return <ToolNote note={entry} />;
  if (entry.type === "user") {
    return (
      <p className="mt-9 font-display text-2xl font-bold leading-snug text-balance">
        {entry.text}
      </p>
    );
  }
  return (
    <p className="mt-4 max-w-prose text-lg whitespace-pre-wrap">{entry.text}</p>
  );
}

const BUTTON =
  "cursor-pointer px-5 py-2 font-semibold text-white hover:bg-ink disabled:cursor-default disabled:opacity-50";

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
      className="sticky bottom-0 -mx-5 flex items-end gap-4 bg-slip px-5 py-4 sm:mx-0 sm:mb-6"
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
        placeholder={
          voice.isListening ? "Listening…" : "A dish, a craving or a budget"
        }
        className="ruled field-sizing-content max-h-32 resize-none text-lg"
      />
      {/* With nothing typed there is nothing to send, so offer to listen. */}
      {voice.canListen && !text.trim() ? (
        <button
          type="button"
          onClick={voice.isListening ? voice.stop : voice.listen}
          disabled={isBusy}
          className={`${BUTTON} ${voice.isListening ? "bg-stamp" : "bg-leaf"}`}
        >
          {voice.isListening ? "Done" : "Speak"}
        </button>
      ) : (
        <button
          disabled={isBusy || !text.trim()}
          className={`${BUTTON} bg-leaf`}
        >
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
