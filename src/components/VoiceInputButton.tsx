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
        resultIndex?: number;
        results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
      }) => void)
    | null;
  onend: (() => void) | null;
  onerror: ((e?: { error?: string }) => void) | null;
}

type Ctor = new () => SpeechRecognitionLike;

function getRecognition(): Ctor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Stops listening after this long with no words heard, so a forgotten microphone turns off. */
export const SILENCE_STOP_MS = 120_000;

/** Errors that mean the microphone can't be used at all, so restarting would only loop. */
const FATAL = new Set(['not-allowed', 'service-not-allowed', 'audio-capture']);

/**
 * Safari and Chrome end a recognition session on their own (after a pause, or every minute or
 * so) even with continuous on. While the reviewer has the microphone on, a new session starts
 * straight away, so it keeps listening until they tap it off, it hears nothing for
 * SILENCE_STOP_MS, or they leave the page.
 */
export function VoiceInputButton({ onText }: { onText: (text: string) => void }) {
  const [listening, setListening] = useState(false);
  const rec = useRef<SpeechRecognitionLike | null>(null);
  const wanted = useRef(false);
  const silence = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restarts = useRef<number[]>([]);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;
  const Recognition = getRecognition();

  const stop = () => {
    wanted.current = false;
    if (silence.current) clearTimeout(silence.current);
    silence.current = null;
    const r = rec.current;
    rec.current = null;
    r?.stop();
    setListening(false);
  };
  const armSilenceStop = () => {
    if (silence.current) clearTimeout(silence.current);
    silence.current = setTimeout(stop, SILENCE_STOP_MS);
  };

  const begin = () => {
    if (!Recognition) return;
    const r = new Recognition();
    r.lang = 'en-AU';
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      armSilenceStop();
      for (let i = e.resultIndex ?? e.results.length - 1; i < e.results.length; i++) {
        const res = e.results[i];
        if (res?.isFinal && res[0]) onTextRef.current(res[0].transcript.trim());
      }
    };
    r.onerror = (e) => {
      if (e?.error && FATAL.has(e.error)) stop();
    };
    r.onend = () => {
      if (rec.current !== r) return;
      if (!wanted.current) return stop();
      // Restart, unless sessions keep ending at once (then something is wrong: stop).
      const now = Date.now();
      restarts.current = [...restarts.current.filter((t) => now - t < 5_000), now];
      if (restarts.current.length > 4) return stop();
      try {
        begin();
      } catch {
        stop();
      }
    };
    rec.current = r;
    r.start();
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
    wanted.current = true;
    restarts.current = [];
    try {
      begin();
    } catch {
      stop();
      return;
    }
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
