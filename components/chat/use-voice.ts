import { useRef, useState, useSyncExternalStore } from "react";

// Talking to Genie and hearing the reply. Both are built into the browser, so
// there is no extra service to pay for. Firefox can't listen yet, so there the
// button doesn't appear and typing works as usual.

// The parts of the browser's speech recogniser that we use. TypeScript doesn't
// know it yet.
type Recogniser = {
  lang: string;
  interimResults: boolean;
  onresult: (event: {
    results: ArrayLike<
      ArrayLike<{ transcript: string }> & { isFinal: boolean }
    >;
  }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
};
type SpeechWindow = {
  SpeechRecognition?: new () => Recogniser;
  webkitSpeechRecognition?: new () => Recogniser;
};

function findRecogniser() {
  const { SpeechRecognition, webkitSpeechRecognition } =
    window as unknown as SpeechWindow;
  return SpeechRecognition ?? webkitSpeechRecognition;
}

const PROBLEMS: Record<string, string> = {
  "not-allowed":
    "Your browser is blocking the microphone. Allow it for this site, then try again.",
  "no-speech": "I didn't hear anything. Tap Speak and try again.",
};

export function useVoice(onHeard: (message: string) => void) {
  // The server can't know what the browser supports, so it says no and the
  // button appears once the page has loaded.
  const canListen = useSyncExternalStore(
    () => () => {},
    () => findRecogniser() !== undefined,
    () => false,
  );
  const [isListening, setIsListening] = useState(false);
  const [hearing, setHearing] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const recogniser = useRef<Recogniser | null>(null);

  function listen() {
    const Recogniser = findRecogniser();
    if (!Recogniser) return;
    // Otherwise Genie would hear itself.
    window.speechSynthesis?.cancel();
    setProblem(null);

    const current = new Recogniser();
    // Indian English also copes with Hindi words mixed in.
    current.lang = "en-IN";
    current.interimResults = true;
    let message = "";
    current.onresult = ({ results }) => {
      message = Array.from(results, (result) => result[0].transcript).join("");
      setHearing(message);
    };
    current.onerror = ({ error }) => {
      message = "";
      if (error === "aborted") return;
      setProblem(PROBLEMS[error] ?? "The microphone didn't work. Try typing.");
    };
    // It stops by itself after a pause, or when stop() is called.
    current.onend = () => {
      setIsListening(false);
      setHearing("");
      if (message.trim()) onHeard(message.trim());
    };
    recogniser.current = current;
    current.start();
    setIsListening(true);
  }

  return {
    canListen,
    isListening,
    hearing,
    problem,
    listen,
    stop: () => recogniser.current?.stop(),
  };
}
export type Voice = ReturnType<typeof useVoice>;

export function speak(text: string) {
  if (!("speechSynthesis" in window)) return;
  const speech = new SpeechSynthesisUtterance(
    text.replace(/₹([\d,]+)/g, "$1 rupees"),
  );
  speech.lang = /\p{Script=Devanagari}/u.test(text) ? "hi-IN" : "en-IN";
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(speech);
}
