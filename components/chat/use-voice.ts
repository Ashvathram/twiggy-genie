import { useRef, useState, useSyncExternalStore } from "react";

// Talking to Genie and hearing the reply. Google's speech models do both well
// because we tell them the menu. The browser can also do both by itself. It is
// worse at dish names, so we use it for the words that appear while you talk,
// for noticing that you have stopped, and when the models are busy.

// The parts of the browser's speech recogniser that we use. TypeScript doesn't
// know it yet.
type Recogniser = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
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

// How long you can go quiet before Genie takes it that you have finished.
const PAUSE_MS = 1800;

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

  async function listen() {
    const Recogniser = findRecogniser();
    if (!Recogniser) return;
    stopSpeaking(); // otherwise Genie would hear itself
    setProblem(null);
    setIsListening(true);
    const recording = await startRecording();

    const current = new Recogniser();
    // Indian English also copes with Hindi words mixed in.
    current.lang = "en-IN";
    current.interimResults = true;
    // Left alone it stops at the first short breath, so we decide when to stop.
    current.continuous = true;
    let pause: ReturnType<typeof setTimeout>;
    let roughly = "";
    current.onresult = ({ results }) => {
      roughly = Array.from(results, (result) => result[0].transcript).join("");
      setHearing(roughly);
      clearTimeout(pause);
      pause = setTimeout(() => current.stop(), PAUSE_MS);
    };
    current.onerror = ({ error }) => {
      roughly = "";
      if (error === "aborted") return;
      setProblem(PROBLEMS[error] ?? "The microphone didn't work. Try typing.");
    };
    current.onend = async () => {
      clearTimeout(pause);
      const sound = await recording?.stop();
      const message =
        roughly && sound ? (await transcribe(sound)) || roughly : roughly;
      setIsListening(false);
      setHearing("");
      if (message.trim()) onHeard(message.trim());
    };
    recogniser.current = current;
    current.start();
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

// Records the microphone. Gives back nothing where that isn't possible: an
// Android phone lets only one thing listen at a time, and the recogniser needs
// it more.
async function startRecording() {
  if (/Android/.test(navigator.userAgent)) return;
  try {
    const microphone = await navigator.mediaDevices.getUserMedia({
      audio: true,
    });
    const recorder = new MediaRecorder(microphone);
    const pieces: Blob[] = [];
    recorder.ondataavailable = (event) => pieces.push(event.data);
    recorder.start();
    return {
      stop: () =>
        new Promise<Blob>((resolve) => {
          recorder.onstop = () => {
            microphone.getTracks().forEach((track) => track.stop());
            resolve(new Blob(pieces, { type: recorder.mimeType }));
          };
          recorder.stop();
        }),
    };
  } catch {
    // Blocked, or no microphone. The recogniser will tell the user.
  }
}

async function transcribe(sound: Blob) {
  try {
    const response = await fetch("/api/voice/hear", {
      method: "POST",
      headers: { "Content-Type": sound.type },
      body: sound,
    });
    if (response.ok) return (await response.json()).text as string;
  } catch {
    // No connection. The caller still has the browser's version.
  }
  return "";
}

let playing: HTMLAudioElement | null = null;
// Goes up each time Genie should start or stop talking, so that a reply which
// arrives late knows to stay quiet.
let turn = 0;

function stopSpeaking() {
  turn++;
  playing?.pause();
  playing = null;
  window.speechSynthesis?.cancel();
}

export async function speak(reply: string) {
  const text = reply.replace(/₹([\d,]+)/g, "$1 rupees");
  stopSpeaking();
  const myTurn = turn;
  try {
    const response = await fetch("/api/voice/say", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!response.ok) throw new Error("No voice");
    const sound = await response.blob();
    if (turn !== myTurn) return;
    playing = new Audio(URL.createObjectURL(sound));
    await playing.play();
  } catch {
    if (turn === myTurn) speakWithBrowser(text);
  }
}

// Computers come with a few flat voices, and some browsers add better ones.
// These are the better ones, best first.
const NICE_VOICES = [
  /Natural.*India/,
  /Natural.*English/,
  /Google UK English Female/,
];

function speakWithBrowser(text: string) {
  if (!("speechSynthesis" in window)) return;
  const speech = new SpeechSynthesisUtterance(text);
  const isHindi = /\p{Script=Devanagari}/u.test(text);
  speech.lang = isHindi ? "hi-IN" : "en-IN";
  const voices = window.speechSynthesis
    .getVoices()
    .filter((voice) => voice.lang.startsWith(isHindi ? "hi" : "en"));
  const nice = NICE_VOICES.map((name) =>
    voices.find((voice) => name.test(voice.name)),
  );
  speech.voice = nice.find(Boolean) ?? null;
  window.speechSynthesis.speak(speech);
}
