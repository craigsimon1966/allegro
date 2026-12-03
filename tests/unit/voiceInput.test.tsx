import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { SILENCE_STOP_MS, VoiceInputButton } from '@/components/VoiceInputButton';

class FakeRecognition {
  static last: FakeRecognition | null = null;
  lang = '';
  continuous = false;
  interimResults = false;
  onresult = null;
  onend: (() => void) | null = null;
  onerror = null;
  stopped = false;
  constructor() {
    FakeRecognition.last = this;
  }
  start() {}
  stop() {
    this.stopped = true;
    this.onend?.();
  }
}

describe('VoiceInputButton', () => {
  afterEach(() => {
    vi.useRealTimers();
    delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
  });

  it('shows red while recording and stops itself after a silence', () => {
    vi.useFakeTimers();
    (window as unknown as { SpeechRecognition: unknown }).SpeechRecognition = FakeRecognition;
    render(<VoiceInputButton onText={() => {}} />);
    const button = screen.getByRole('button', { name: 'Speak instead of typing' });
    fireEvent.click(button);
    expect(button).toHaveAttribute('data-recording', 'true');
    expect(button.className).toContain('mic-recording');
    act(() => vi.advanceTimersByTime(SILENCE_STOP_MS + 10));
    expect(FakeRecognition.last?.stopped).toBe(true);
    expect(button).not.toHaveAttribute('data-recording');
  });
});
