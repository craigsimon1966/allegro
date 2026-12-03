import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';

// Microphone for the situation box and Quick Help (SPEC 10.6a). Uses the Web Speech API where
// the browser has it and renders nothing otherwise. In Chrome, speech is processed by Google's
// servers; /about-demo says so (spec-issues G11).

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult:
    | ((e: {
        results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
      }) => void)
    | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

type Ctor = new () => SpeechRecognitionLike;

function getRecognition(): Ctor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Stops listening after this long with no words heard, so a forgotten microphone turns off. */
export const SILENCE_STOP_MS = 30_000;

export function VoiceInputButton({ onText }: { onText: (text: string) => void }) {
  const [listening, setListening] = useState(false);
  const rec = useRef<SpeechRecognitionLike | null>(null);
  const silence = useRef<ReturnType<typeof setTimeout> | null>(null);
  const Recognition = getRecognition();

  const stop = () => {
    if (silence.current) clearTimeout(silence.current);
    silence.current = null;
    rec.current?.stop();
  };
  const armSilenceStop = () => {
    if (silence.current) clearTimeout(silence.current);
    silence.current = setTimeout(stop, SILENCE_STOP_MS);
  };

  useEffect(() => {
    // Also stop when the reviewer switches tab or leaves the page.
    const onHide = () => document.visibilityState === 'hidden' && stop();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      stop();
    };
  }, []);
  if (!Recognition) return null;

  const toggle = () => {
    if (listening) {
      stop();
      return;
    }
    const r = new Recognition();
    r.lang = 'en-AU';
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      armSilenceStop();
      const last = e.results[e.results.length - 1];
      if (last?.isFinal && last[0]) onText(last[0].transcript.trim());
    };
    const ended = () => {
      if (silence.current) clearTimeout(silence.current);
      silence.current = null;
      setListening(false);
    };
    r.onend = ended;
    r.onerror = ended;
    rec.current = r;
    r.start();
    armSilenceStop();
    setListening(true);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={listening}
      data-recording={listening || undefined}
      className={`inline-flex h-tap w-tap shrink-0 items-center justify-center rounded border-2 ${
        listening
          ? 'mic-recording border-error bg-error text-white'
          : 'border-plum-500 bg-surface text-plum-700 hover:bg-plum-100'
      }`}
    >
      {listening ? (
        <Square size={20} strokeWidth={1.5} aria-hidden="true" />
      ) : (
        <Mic size={20} strokeWidth={1.5} aria-hidden="true" />
      )}
      <span className="sr-only">
        {listening ? 'Recording. Tap to stop listening' : 'Speak instead of typing'}
      </span>
    </button>
  );
}
