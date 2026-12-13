import type { Weather } from './skyClock';

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
/** 音景引擎接管后，提示音走它的音效总线（受总音量控制）；否则直连扬声器 */
let outputNode: AudioNode | null = null;

export function setLineAudioOutput(node: AudioNode | null): void {
  outputNode = node;
}

/** 可被后台上传录音替换的提示音（#114） */
export type CueId = 'click' | 'depart' | 'arrive';
/** 音景引擎注册：有上传录音就播录音并返回 true，否则返回 false 走合成音 */
let cueSampler: ((cue: CueId) => boolean) | null = null;

export function setCueSampler(sampler: ((cue: CueId) => boolean) | null): void {
  cueSampler = sampler;
}

function playSample(cue: CueId): boolean {
  return cueSampler ? cueSampler(cue) : false;
}

function output(ctx: AudioContext): AudioNode {
  return outputNode && outputNode.context === ctx ? outputNode : ctx.destination;
}

/**
 * 全站共用一个 AudioContext。要在用户点击的同一调用栈里先调用一次，
 * 浏览器才允许它出声（自动播放策略）。
 */
export function ensureContext(): AudioContext | null {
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
  gain.connect(output(ctx));

  osc.start(startAt);
  osc.stop(startAt + duration + 0.02);
}

/**
 * 约 1.1 秒 6 音符日式车站发车旋律（C6-E6-G6-E6-A6-G6）
 */
export function playDepartureMelody(enabled: boolean): void {
  if (!enabled) return;
  if (playSample('depart')) return;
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
  if (playSample('arrive')) return;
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
  gain.connect(output(ctx));
  src.start(now);

  playTone(1200, 0.045, 'triangle', 0.032, 0.005);
}

/**
 * 天空空白处点击涟漪音效（随天气变化音色）
 */
export function playSkyRipple(weather: Weather, enabled: boolean): void {
  if (!enabled) return;
  if (playSample('click')) return;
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
