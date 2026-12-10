import type { Weather } from './skyClock';

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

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

/**
 * 约 1.1 秒 6 音符日式车站发车旋律（C6-E6-G6-E6-A6-G6）
 */
export function playDepartureMelody(enabled: boolean): void {
  if (!enabled) return;
  const sequence = [1046.5, 1318.51, 1567.98, 1318.51, 1760.0, 1567.98];
  sequence.forEach((freq, idx) => {
    playTone(freq, 0.24, 'sine', 0.028, idx * 0.16);
  });
}

/**
 * 车站报站双音提示（ピンポン 784Hz -> 659Hz）
 */
export function playArrivalChime(enabled: boolean): void {
  if (!enabled) return;
  playTone(783.99, 0.2, 'sine', 0.028, 0);
  playTone(659.25, 0.34, 'sine', 0.026, 0.14);
}

/**
 * 40ms 白噪声高通滤波 + 清脆剪票咔嗒声
 */
export function playTicketPunch(enabled: boolean): void {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;

  if (!noiseBuffer) {
    const length = Math.floor(ctx.sampleRate * 0.045);
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
  }

  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(2000, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.06, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);

  playTone(1200, 0.045, 'triangle', 0.032, 0.005);
}

/**
 * 天空空白处点击涟漪音效（随天气变化音色）
 */
export function playSkyRipple(weather: Weather, enabled: boolean): void {
  if (!enabled) return;
  if (weather === 'rain') {
    const droplets = [880, 1046.5, 1174.66, 1318.51];
    const base = droplets[Math.floor(Math.random() * droplets.length)];
    playTone(base, 0.22, 'sine', 0.026, 0);
    playTone(base * 1.25, 0.28, 'sine', 0.015, 0.065);
    return;
  }
  if (weather === 'petals') {
    const chords = [440, 554.37, 659.25, 880];
    const pick = chords[Math.floor(Math.random() * chords.length)];
    playTone(pick, 0.4, 'triangle', 0.03, 0);
    playTone(pick * 2, 0.28, 'sine', 0.012, 0.03);
    return;
  }
  const clearNotes = [659.25, 783.99, 987.77, 1174.66];
  const pick = clearNotes[Math.floor(Math.random() * clearNotes.length)];
  playTone(pick, 0.3, 'sine', 0.024, 0);
}

/**
 * 看板娘/车内广播互动提示音
 */
export function playMascotChime(enabled: boolean): void {
  if (!enabled) return;
  playTone(783.99, 0.18, 'sine', 0.026, 0);
  playTone(987.77, 0.2, 'sine', 0.022, 0.06);
  playTone(1318.51, 0.26, 'sine', 0.018, 0.12);
}

const pluckCache = new Map<number, AudioBuffer>();

/** Karplus-Strong 拨弦：一段噪声在一个周期的延迟线里反复平均衰减，得到吉他弦的音色 */
function pluckBuffer(ctx: AudioContext, freq: number): AudioBuffer {
  const key = Math.round(freq * 100);
  const cached = pluckCache.get(key);
  if (cached) return cached;
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * 1.8);
  const buffer = ctx.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);
  const period = Math.max(2, Math.round(rate / freq));
  const ring = new Float32Array(period);
  for (let i = 0; i < period; i++) ring[i] = Math.random() * 2 - 1;
  let idx = 0;
  for (let i = 0; i < length; i++) {
    const next = (idx + 1) % period;
    const v = ring[idx];
    ring[idx] = 0.4985 * (v + ring[next]);
    data[i] = v;
    idx = next;
  }
  pluckCache.set(key, buffer);
  return buffer;
}

function strum(ctx: AudioContext, freqs: number[], gain: number, spread: number) {
  const out = ctx.createGain();
  out.gain.value = gain;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 3200;
  tone.connect(out);
  out.connect(ctx.destination);
  freqs.forEach((freq, i) => {
    const src = ctx.createBufferSource();
    src.buffer = pluckBuffer(ctx, freq);
    const g = ctx.createGain();
    g.gain.value = 0.9 - i * 0.08;
    src.connect(g);
    g.connect(tone);
    src.start(ctx.currentTime + i * spread);
  });
}

const N = {
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  G5: 783.99,
  A5: 880.0,
} as const;

/** I–vi–IV–V（Cmaj7 · Am7 · Fmaj7 · G6），每小节开头轻扫一次和弦 */
const PHRASE_CHORDS: number[][] = [
  [130.81, 196.0, N.B3, N.E4],
  [110.0, 164.81, 196.0, N.C4],
  [87.31, 130.81, 164.81, N.A4 / 2],
  [98.0, 146.83, N.B3, N.E4],
];
/** 原创短旋律，16 拍一轮 */
const PHRASE_MELODY: number[] = [
  N.E5,
  N.G5,
  N.A5,
  N.G5,
  N.E5,
  N.D5,
  N.C5,
  N.D5,
  N.C5,
  N.D5,
  N.E5,
  N.G5,
  N.D5,
  N.E5,
  N.D5,
  N.B4,
];
let phraseStep = 0;
let lastPluckAt = 0;

/**
 * 看板娘互动：连续点击时按顺序弹出一段旋律，
 * 每小节第一拍带一记轻柔的和弦；停顿超过 2.5 秒从头开始。
 */
export function playGuitarChord(enabled: boolean): void {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const nowMs = performance.now();
  if (nowMs - lastPluckAt > 2500) phraseStep = 0;
  lastPluckAt = nowMs;

  const step = phraseStep % PHRASE_MELODY.length;
  if (step % 4 === 0) strum(ctx, PHRASE_CHORDS[step / 4], 0.05, 0.022);
  strum(ctx, [PHRASE_MELODY[step]], 0.085, 0);
  phraseStep += 1;
}
