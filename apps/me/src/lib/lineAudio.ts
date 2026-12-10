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

/**
 * 一记扫弦：各弦依次拨响（下扫低→高，上扫高→低），经过模拟木箱共鸣的滤波，
 * 听感更接近木吉他而不是单根弦的拨奏。
 */
function strum(
  ctx: AudioContext,
  freqs: readonly number[],
  gain: number,
  spread: number,
  up = false
) {
  const out = ctx.createGain();
  out.gain.value = gain;
  // 木箱共鸣：低频两个共振峰 + 柔化高频
  const body1 = ctx.createBiquadFilter();
  body1.type = 'peaking';
  body1.frequency.value = 110;
  body1.Q.value = 1.2;
  body1.gain.value = 5;
  const body2 = ctx.createBiquadFilter();
  body2.type = 'peaking';
  body2.frequency.value = 240;
  body2.Q.value = 1.4;
  body2.gain.value = 3.5;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = up ? 3000 : 3800;
  body1.connect(body2);
  body2.connect(tone);
  tone.connect(out);
  out.connect(ctx.destination);
  const order = up ? [...freqs].reverse() : freqs;
  order.forEach((freq, i) => {
    const src = ctx.createBufferSource();
    src.buffer = pluckBuffer(ctx, freq);
    // 轻微失谐，避免过于“电子”
    src.playbackRate.value = 1 + (Math.random() - 0.5) * 0.004;
    const g = ctx.createGain();
    g.gain.value = (up ? 0.7 : 0.9) * (1 - i * 0.05);
    src.connect(g);
    g.connect(body1);
    src.start(ctx.currentTime + i * spread * (0.85 + Math.random() * 0.3));
  });
}

/** 常见开放和弦把位（低→高） */
const CHORDS = {
  C: [130.81, 164.81, 196.0, 261.63, 329.63],
  G: [98.0, 123.47, 146.83, 196.0, 246.94, 392.0],
  Am: [110.0, 164.81, 220.0, 261.63, 329.63],
  Em: [82.41, 123.47, 164.81, 196.0, 246.94, 329.63],
  F: [87.31, 130.81, 174.61, 220.0, 261.63, 349.23],
} as const;

/** 八拍一轮：C – G – Am – Em – F – C – F – G，下扫为主，偶数拍后接一记轻上扫 */
const PROGRESSION: ReadonlyArray<readonly number[]> = [
  CHORDS.C,
  CHORDS.G,
  CHORDS.Am,
  CHORDS.Em,
  CHORDS.F,
  CHORDS.C,
  CHORDS.F,
  CHORDS.G,
];
let progressionStep = 0;
let lastStrumAt = 0;

/**
 * 看板娘互动：连续点击按和弦进行依次扫弦（全部是吉他），
 * 停顿超过 2.5 秒从第一个和弦重新开始。
 */
export function playGuitarChord(enabled: boolean): void {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const nowMs = performance.now();
  if (nowMs - lastStrumAt > 2500) progressionStep = 0;
  lastStrumAt = nowMs;

  const chord = PROGRESSION[progressionStep % PROGRESSION.length];
  strum(ctx, chord, 0.075, 0.024);
  if (progressionStep % 2 === 0) {
    // 下-上的扫弦节奏：轻轻带一记只扫高音弦的上扫
    window.setTimeout(() => strum(ctx, chord.slice(-4), 0.045, 0.018, true), 230);
  }
  progressionStep += 1;
}
