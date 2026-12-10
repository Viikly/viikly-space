import type { ObservatorySkyMode } from './skyTheme';

let audioCtx: AudioContext | null = null;

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;

  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType,
  gainPeak: number,
  delay = 0
): void {
  const ctx = ensureContext();
  if (!ctx) return;

  const startAt = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, startAt);

  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(gainPeak, startAt + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startAt);
  osc.stop(startAt + duration + 0.02);
}

const MODE_PENTATONIC: Record<ObservatorySkyMode, number[]> = {
  dawn: [659.25, 783.99, 987.77, 1174.66], // E5, G5, B5, D6 (crystal dawn chime)
  clear: [523.25, 659.25, 783.99, 1046.5], // C5, E5, G5, C6 (bright sky chime)
  sunset: [440, 523.25, 659.25, 783.99], // A4, C5, E5, G5 (warm dusk seventh)
  rain: [587.33, 739.99, 880, 1174.66], // D5, F#5, A5, D6 (droplet marimba)
  afterschool: [329.63, 440, 554.37, 659.25], // E4, A4, C#5, E5 (warm acoustic guitar harmonics)
};

export function playDeckSwitch(mode: ObservatorySkyMode, enabled: boolean): void {
  if (!enabled) return;
  const notes = MODE_PENTATONIC[mode];
  const oscType: OscillatorType = mode === 'afterschool' ? 'triangle' : 'sine';
  playTone(notes[0], 0.18, oscType, 0.032, 0);
  playTone(notes[2], 0.24, oscType, 0.024, 0.045);
}

export function playMenuToggle(enabled: boolean): void {
  if (!enabled) return;
  playTone(587.33, 0.14, 'sine', 0.025, 0);
  playTone(880, 0.22, 'sine', 0.02, 0.04);
}

export function playSkyRipple(mode: ObservatorySkyMode, enabled: boolean): void {
  if (!enabled) return;
  const notes = MODE_PENTATONIC[mode];
  const pick = notes[Math.floor(Math.random() * notes.length)];
  if (mode === 'rain') {
    playTone(pick * 1.25, 0.26, 'sine', 0.028, 0);
    playTone(pick * 1.5, 0.3, 'sine', 0.016, 0.07);
    return;
  }
  if (mode === 'afterschool') {
    playTone(pick, 0.42, 'triangle', 0.034, 0);
    playTone(pick * 2, 0.32, 'sine', 0.014, 0.03);
    return;
  }
  playTone(pick, 0.34, 'sine', 0.026, 0);
}

export function playMascotChime(mode: ObservatorySkyMode, enabled: boolean): void {
  if (!enabled) return;
  const notes = MODE_PENTATONIC[mode];
  const oscType: OscillatorType = mode === 'afterschool' ? 'triangle' : 'sine';
  playTone(notes[1], 0.2, oscType, 0.03, 0);
  playTone(notes[2], 0.22, oscType, 0.025, 0.055);
  playTone(notes[3], 0.28, oscType, 0.02, 0.11);
}
