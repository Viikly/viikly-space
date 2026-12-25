import type { SkyTheme } from '../components/SkyWaterCanvas';

/**
 * Pure Web Audio API three-track ambient soundtrack synthesizer:
 * 1) Independent persistent lakeside breeze (pink noise + LFO-modulated lowpass filter)
 * 2) Three distinct 8-bar compositions with unique keys, meters/tempos & acoustic-inspired voices:
 *    - Morning   (D Major, 4/4, 112 BPM): 《朝露晴风》 Celesta Bell + Nylon Pluck + Acoustic Bass
 *    - Clear Sky (F Major, 4/4,  86 BPM, gentle 54% swing): 《白昼水镜》 Felt Piano + Warm Rhodes
 *    - Sunset    (Eb Major / C Minor, 3/4 Waltz, 74 BPM): 《暮色微澜》 Upright Felt Piano + Pedal Halo
 * 3) Per-session audio bus with fixed delayTime & anti-overlap fast teardown on rapid theme switches.
 */

interface BreezeProfile {
  filterHz: number;
  lfoHz: number;
  gain: number;
}

const BREEZE_PROFILES: Record<SkyTheme, BreezeProfile> = {
  morning: { filterHz: 510, lfoHz: 0.14, gain: 0.04 },
  clear: { filterHz: 420, lfoHz: 0.11, gain: 0.042 },
  sunset: { filterHz: 330, lfoHz: 0.075, gain: 0.038 },
};

interface TrackSession {
  id: number;
  theme: SkyTheme;
  busGain: GainNode;
  delayNode: DelayNode;
  delayFeedback: GainNode;
  delayFilter: BiquadFilterNode;
  schedulerTimer: number | null;
  cleanupTimer: number | null;
  activeSources: Set<OscillatorNode>;
  disposed: boolean;
  nextNoteTime: number;
  stepIndex: number;
}

const TRACK_DELAY_CONFIG: Record<
  SkyTheme,
  { delayTimeSec: number; feedback: number; filterHz: number }
> = {
  morning: { delayTimeSec: 0.268, feedback: 0.18, filterHz: 1850 },
  clear: { delayTimeSec: 0.349, feedback: 0.24, filterHz: 1450 },
  sunset: { delayTimeSec: 0.405, feedback: 0.29, filterHz: 1200 },
};

// ============================================================================
// 1. Morning — 《朝露晴风》 (D Major, 4/4, 112 BPM, 8 bars = 64 eighth steps)
// ============================================================================
const MORNING_EIGHTH_SEC = 60 / 112 / 2; // ~0.26786s

const MORNING_CHORDS: number[][] = [
  [50, 62, 66, 69, 73], // Dmaj7 (D3 bass + D4 F#4 A4 C#5)
  [49, 61, 64, 69, 73], // A/C#  (C#3 bass + C#4 E4 A4 C#5)
  [47, 59, 62, 66, 69], // Bm7   (B2 bass + B3 D4 F#4 A4)
  [43, 59, 62, 66, 71], // Gmaj7 (G2 bass + B3 D4 F#4 B4)
  [52, 64, 67, 71, 74], // Em7   (E3 bass + E4 G4 B4 D5)
  [45, 62, 64, 69, 71], // A7sus4(A2 bass + D4 E4 A4 B4)
  [50, 62, 66, 69, 73], // Dmaj7
  [45, 59, 62, 66, 69], // G/A
];

// Uplifting celesta bell melody (MIDI notes, null = rest/sustain)
const MORNING_MELODY: (number | null)[] = [
  // Bar 1 (Dmaj7)
  74, null, 78, 81, 78, null, 74, null,
  // Bar 2 (A/C#)
  73, null, 76, 81, 78, null, 76, null,
  // Bar 3 (Bm7)
  74, null, 78, 83, 81, null, 78, 76,
  // Bar 4 (Gmaj7)
  74, null, 71, null, 74, null, null, null,
  // Bar 5 (Em7)
  76, null, 79, 83, 81, null, 79, null,
  // Bar 6 (A7sus4)
  78, null, 76, 74, 76, null, 81, null,
  // Bar 7 (Dmaj7)
  86, null, 85, 81, 78, null, 74, 76,
  // Bar 8 (G/A)
  78, null, 74, null, 73, null, null, null,
];

// ============================================================================
// 2. Clear Sky — 《白昼水镜》 (F Major, 4/4, 86 BPM + 54% afternoon swing)
// ============================================================================
const CLEAR_EIGHTH_BASE = 60 / 86 / 2; // ~0.34884s

const CLEAR_CHORDS: number[][] = [
  [53, 65, 69, 72, 76], // Fmaj9  (F3 + F4 A4 C5 E5)
  [50, 62, 65, 69, 72], // Dm9    (D3 + D4 F4 A4 C5)
  [46, 58, 62, 65, 69], // Bbmaj7 (Bb2 + Bb3 D4 F4 A4)
  [48, 60, 65, 67, 70], // C9sus4 (C3 + C4 F4 G4 Bb4)
  [45, 60, 64, 67, 72], // Am7    (A2 + C4 E4 G4 C5)
  [50, 62, 65, 69, 72], // Dm9
  [43, 58, 62, 65, 69], // Gm9    (G2 + Bb3 D4 F4 A4)
  [48, 60, 64, 67, 70], // C13    (C3 + C4 E4 G4 Bb4)
];

// Relaxed conversational Rhodes melody with spacious breathing rests
const CLEAR_MELODY: (number | null)[] = [
  // Bar 1 (Fmaj9)
  77, null, 76, 77, 81, null, null, null,
  // Bar 2 (Dm9)
  79, null, 77, 74, 72, null, null, null,
  // Bar 3 (Bbmaj7)
  74, null, 77, 81, 79, null, 77, null,
  // Bar 4 (C9sus4)
  76, null, 72, null, null, null, 74, null,
  // Bar 5 (Am7)
  76, null, 79, null, 81, 84, 81, null,
  // Bar 6 (Dm9)
  77, null, 74, null, 72, null, 74, null,
  // Bar 7 (Gm9)
  77, null, 79, 81, 79, null, 77, null,
  // Bar 8 (C13)
  76, null, 72, null, 74, null, null, null,
];

// ============================================================================
// 3. Sunset — 《暮色微澜》 (Eb Major / C Minor, 3/4 Waltz, 74 BPM, 48 eighth steps)
// ============================================================================
const SUNSET_EIGHTH_SEC = 60 / 74 / 2; // ~0.40541s

const SUNSET_CHORDS: number[][] = [
  [44, 56, 60, 63, 67], // Abmaj7   (Ab2 + Ab3 C4 Eb4 G4)
  [44, 58, 62, 65, 70], // Bb/Ab    (Ab2 + Bb3 D4 F4 Bb4)
  [43, 55, 58, 62, 65], // Gm7      (G2  + G3 Bb3 D4 F4)
  [48, 60, 63, 67, 70], // Cm9      (C3  + C4 Eb4 G4 Bb4)
  [41, 56, 60, 63, 67], // Fm9      (F2  + Ab3 C4 Eb4 G4)
  [46, 56, 60, 62, 67], // Bb13     (Bb2 + Ab3 C4 D4 G4)
  [51, 58, 62, 63, 67], // Ebmaj9   (Eb3 + Bb3 D4 Eb4 G4)
  [43, 58, 62, 63, 67], // Ebmaj7/G (G2  + Bb3 D4 Eb4 G4)
];

// Lyrical 3/4 singing upper melody (6 eighths per bar)
const SUNSET_MELODY: (number | null)[] = [
  // Bar 1 (Abmaj7)
  79, null, 77, 75, null, null,
  // Bar 2 (Bb/Ab)
  77, null, 75, 74, null, null,
  // Bar 3 (Gm7)
  75, null, 74, 70, null, null,
  // Bar 4 (Cm9)
  72, null, 75, 79, null, null,
  // Bar 5 (Fm9)
  80, null, 79, 77, null, null,
  // Bar 6 (Bb13)
  79, null, 77, 75, null, 74,
  // Bar 7 (Ebmaj9)
  75, null, 70, 74, null, null,
  // Bar 8 (Ebmaj7/G)
  75, null, null, null, null, null,
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class LakesideSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private breezeFilterNode: BiquadFilterNode | null = null;
  private breezeGainNode: GainNode | null = null;
  private breezeSource: AudioBufferSourceNode | null = null;
  private lfoOsc: OscillatorNode | null = null;

  private currentSession: TrackSession | null = null;
  private fadingSessions = new Set<TrackSession>();
  private nextSessionId = 1;
  private stopTimer: number | null = null;
  private playing = false;
  private theme: SkyTheme = 'clear';

  constructor(initialTheme: SkyTheme = 'clear') {
    this.theme = initialTheme;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.connect(ctx.destination);
      this.masterGain = master;

      // Persistent seamless 4s pink-noise lakeside wind
      const durationSec = 4;
      const sampleCount = ctx.sampleRate * durationSec;
      const noiseBuffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < sampleCount; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
        b6 = white * 0.115926;
        const edge = Math.min(i / 4000, (sampleCount - 1 - i) / 4000, 1);
        data[i] = sample * edge;
      }

      const breezeProfile = BREEZE_PROFILES[this.theme];
      const breezeSource = ctx.createBufferSource();
      breezeSource.buffer = noiseBuffer;
      breezeSource.loop = true;

      const breezeFilter = ctx.createBiquadFilter();
      breezeFilter.type = 'lowpass';
      breezeFilter.frequency.setValueAtTime(breezeProfile.filterHz, ctx.currentTime);
      breezeFilter.Q.setValueAtTime(0.7, ctx.currentTime);

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(breezeProfile.lfoHz, ctx.currentTime);
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.setValueAtTime(130, ctx.currentTime);
      lfo.connect(lfoDepth);
      lfoDepth.connect(breezeFilter.frequency);

      const breezeGain = ctx.createGain();
      breezeGain.gain.setValueAtTime(breezeProfile.gain, ctx.currentTime);

      breezeSource.connect(breezeFilter);
      breezeFilter.connect(breezeGain);
      breezeGain.connect(master);

      breezeSource.start();
      lfo.start();
      this.breezeSource = breezeSource;
      this.breezeFilterNode = breezeFilter;
      this.breezeGainNode = breezeGain;
      this.lfoOsc = lfo;
    }

    return this.ctx;
  }

  private registerOsc(session: TrackSession, osc: OscillatorNode, stopTime: number) {
    session.activeSources.add(osc);
    osc.onended = () => {
      session.activeSources.delete(osc);
    };
    osc.stop(stopTime);
  }

  private createSession(theme: SkyTheme): TrackSession | null {
    if (!this.ctx || !this.masterGain) return null;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const delayCfg = TRACK_DELAY_CONFIG[theme];

    const busGain = ctx.createGain();
    busGain.gain.setValueAtTime(0.0001, now);
    busGain.connect(this.masterGain);

    // Fixed delay time per session — NEVER mutated after creation (eliminates pitch bend)
    const delayNode = ctx.createDelay(1.0);
    delayNode.delayTime.setValueAtTime(delayCfg.delayTimeSec, now);

    const delayFeedback = ctx.createGain();
    delayFeedback.gain.setValueAtTime(delayCfg.feedback, now);

    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.setValueAtTime(delayCfg.filterHz, now);

    delayNode.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(delayNode);
    delayFilter.connect(busGain);

    return {
      id: this.nextSessionId++,
      theme,
      busGain,
      delayNode,
      delayFeedback,
      delayFilter,
      schedulerTimer: null,
      cleanupTimer: null,
      activeSources: new Set(),
      disposed: false,
      nextNoteTime: now + 0.06,
      stepIndex: 0,
    };
  }

  private teardownSession(session: TrackSession) {
    if (session.disposed) return;
    session.disposed = true;

    if (session.schedulerTimer !== null) {
      window.clearInterval(session.schedulerTimer);
      session.schedulerTimer = null;
    }
    if (session.cleanupTimer !== null) {
      window.clearTimeout(session.cleanupTimer);
      session.cleanupTimer = null;
    }

    for (const osc of session.activeSources) {
      try {
        osc.onended = null;
        osc.stop();
        osc.disconnect();
      } catch {
        // ignore already-stopped oscillator
      }
    }
    session.activeSources.clear();

    try {
      session.delayNode.disconnect();
      session.delayFeedback.disconnect();
      session.delayFilter.disconnect();
      session.busGain.disconnect();
    } catch {
      // ignore disconnect cleanup errors
    }

    this.fadingSessions.delete(session);
    if (this.currentSession === session) {
      this.currentSession = null;
    }
  }

  private fadeOutSession(session: TrackSession, durationSec: number) {
    if (session.disposed) return;
    if (session.schedulerTimer !== null) {
      window.clearInterval(session.schedulerTimer);
      session.schedulerTimer = null;
    }
    if (session.cleanupTimer !== null) {
      window.clearTimeout(session.cleanupTimer);
      session.cleanupTimer = null;
    }

    this.fadingSessions.add(session);

    if (this.ctx) {
      const now = this.ctx.currentTime;
      try {
        const currentVal = Math.max(session.busGain.gain.value, 0.0001);
        session.busGain.gain.cancelScheduledValues(now);
        session.busGain.gain.setValueAtTime(currentVal, now);
        session.busGain.gain.linearRampToValueAtTime(0.0001, now + durationSec);
      } catch {
        // ignore if AudioContext is closed
      }
    }

    session.cleanupTimer = window.setTimeout(() => {
      this.teardownSession(session);
    }, Math.ceil(durationSec * 1000) + 90);
  }

  // ============================================================================
  // Translucent Acoustic-Inspired Web Audio Voices (Zero saw/square harshness)
  // ============================================================================

  private playCelestaBell(
    session: TrackSession,
    time: number,
    midi: number,
    velocity: number
  ) {
    if (!this.ctx || session.disposed) return;
    const ctx = this.ctx;
    const freq = midiToFreq(midi);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, time);

    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, time);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.16, time);
    g2.gain.exponentialRampToValueAtTime(0.005, time + 0.45);

    const g3 = ctx.createGain();
    g3.gain.setValueAtTime(0.035, time);
    g3.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2500, time);

    const env = ctx.createGain();
    const decaySec = 1.65;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(velocity, time + 0.009);
    env.gain.exponentialRampToValueAtTime(0.0001, time + decaySec);

    osc1.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    osc3.connect(g3);
    g3.connect(filter);

    filter.connect(env);
    env.connect(session.busGain);
    env.connect(session.delayNode);

    osc1.start(time);
    osc2.start(time);
    osc3.start(time);
    const stopAt = time + decaySec + 0.08;
    this.registerOsc(session, osc1, stopAt);
    this.registerOsc(session, osc2, stopAt);
    this.registerOsc(session, osc3, stopAt);
  }

  private playNylonPluck(
    session: TrackSession,
    time: number,
    midi: number,
    velocity: number,
    sendWet = 0.5
  ) {
    if (!this.ctx || session.disposed) return;
    const ctx = this.ctx;
    const freq = midiToFreq(midi);

    const oscBody = ctx.createOscillator();
    oscBody.type = 'sine';
    oscBody.frequency.setValueAtTime(freq, time);

    const oscString = ctx.createOscillator();
    oscString.type = 'triangle';
    oscString.frequency.setValueAtTime(freq, time);

    const stringGain = ctx.createGain();
    stringGain.gain.setValueAtTime(0.42, time);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1850, time);
    filter.frequency.exponentialRampToValueAtTime(480, time + 0.17);

    const env = ctx.createGain();
    const decaySec = 1.15;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(velocity, time + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, time + decaySec);

    oscBody.connect(filter);
    oscString.connect(stringGain);
    stringGain.connect(filter);
    filter.connect(env);
    env.connect(session.busGain);

    if (sendWet > 0) {
      const wetGain = ctx.createGain();
      wetGain.gain.setValueAtTime(sendWet, time);
      env.connect(wetGain);
      wetGain.connect(session.delayNode);
    }

    oscBody.start(time);
    oscString.start(time);
    const stopAt = time + decaySec + 0.08;
    this.registerOsc(session, oscBody, stopAt);
    this.registerOsc(session, oscString, stopAt);
  }

  private playFeltPiano(
    session: TrackSession,
    time: number,
    midi: number,
    velocity: number,
    brightHz: number,
    decaySec: number,
    attackSec = 0.032,
    sendWet = 0.65
  ) {
    if (!this.ctx || session.disposed) return;
    const ctx = this.ctx;
    const freq = midiToFreq(midi);

    const oscMain = ctx.createOscillator();
    oscMain.type = 'sine';
    oscMain.frequency.setValueAtTime(freq, time);

    const oscWarm = ctx.createOscillator();
    oscWarm.type = 'triangle';
    oscWarm.frequency.setValueAtTime(freq * 2, time);

    const warmGain = ctx.createGain();
    warmGain.gain.setValueAtTime(0.1, time);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(brightHz, time);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(velocity, time + attackSec);
    env.gain.exponentialRampToValueAtTime(0.0001, time + decaySec);

    oscMain.connect(filter);
    oscWarm.connect(warmGain);
    warmGain.connect(filter);
    filter.connect(env);
    env.connect(session.busGain);

    if (sendWet > 0) {
      const wetGain = ctx.createGain();
      wetGain.gain.setValueAtTime(sendWet, time);
      env.connect(wetGain);
      wetGain.connect(session.delayNode);
    }

    oscMain.start(time);
    oscWarm.start(time);
    const stopAt = time + decaySec + 0.08;
    this.registerOsc(session, oscMain, stopAt);
    this.registerOsc(session, oscWarm, stopAt);
  }

  private playWarmRhodes(
    session: TrackSession,
    time: number,
    midi: number,
    velocity: number
  ) {
    if (!this.ctx || session.disposed) return;
    const ctx = this.ctx;
    const freq = midiToFreq(midi);

    const oscBody = ctx.createOscillator();
    oscBody.type = 'sine';
    oscBody.frequency.setValueAtTime(freq, time);

    const oscTine = ctx.createOscillator();
    oscTine.type = 'sine';
    oscTine.frequency.setValueAtTime(freq * 4, time);

    const tineGain = ctx.createGain();
    tineGain.gain.setValueAtTime(0.045, time);
    tineGain.gain.exponentialRampToValueAtTime(0.0008, time + 0.085);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1750, time);

    const env = ctx.createGain();
    const decaySec = 2.1;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(velocity, time + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0001, time + decaySec);

    oscBody.connect(filter);
    oscTine.connect(tineGain);
    tineGain.connect(filter);
    filter.connect(env);
    env.connect(session.busGain);
    env.connect(session.delayNode);

    oscBody.start(time);
    oscTine.start(time);
    const stopAt = time + decaySec + 0.08;
    this.registerOsc(session, oscBody, stopAt);
    this.registerOsc(session, oscTine, stopAt);
  }

  private playPedalHalo(
    session: TrackSession,
    time: number,
    rootMidi: number,
    velocity = 0.02
  ) {
    if (!this.ctx || session.disposed) return;
    const ctx = this.ctx;
    const notes = [rootMidi, rootMidi + 7];
    for (const m of notes) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(m), time);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(660, time);

      const env = ctx.createGain();
      const decaySec = 4.5;
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(velocity, time + 0.85);
      env.gain.exponentialRampToValueAtTime(0.0001, time + decaySec);

      osc.connect(filter);
      filter.connect(env);
      env.connect(session.busGain);

      osc.start(time);
      this.registerOsc(session, osc, time + decaySec + 0.08);
    }
  }

  // ============================================================================
  // Per-Track Step Schedulers
  // ============================================================================

  private scheduleMorningStep(session: TrackSession, time: number, step: number) {
    const bar = Math.floor(step / 8) % MORNING_CHORDS.length;
    const beat = step % 8;
    const chord = MORNING_CHORDS[bar];

    // Warm fingerpicked nylon accompaniment + acoustic bass root
    if (beat === 0) {
      this.playFeltPiano(session, time, chord[0], 0.072, 920, 1.85, 0.014, 0.25);
      this.playNylonPluck(session, time, chord[1], 0.046, 0.42);
    } else if (beat === 2 || beat === 5 || beat === 7) {
      const toneIdx = beat === 2 ? 2 : beat === 5 ? 3 : 4;
      this.playNylonPluck(session, time, chord[toneIdx], 0.036, 0.48);
    } else if (beat === 4) {
      this.playNylonPluck(session, time, chord[1], 0.038, 0.42);
    }

    // Uplifting morning celesta melody
    const mel = MORNING_MELODY[step % MORNING_MELODY.length];
    if (mel !== null) {
      this.playCelestaBell(session, time, mel, 0.052 + (beat % 2 === 0 ? 0.008 : 0));
    }
  }

  private scheduleClearStep(session: TrackSession, time: number, step: number) {
    const bar = Math.floor(step / 8) % CLEAR_CHORDS.length;
    const beat = step % 8;
    const chord = CLEAR_CHORDS[bar];

    // Felt piano rolling chord accompaniment
    if (beat === 0) {
      this.playFeltPiano(session, time, chord[0], 0.088, 1250, 2.85, 0.028, 0.45);
      this.playFeltPiano(session, time + 0.022, chord[1], 0.044, 1320, 2.4, 0.032, 0.55);
    } else if (beat === 2 || beat === 6) {
      this.playFeltPiano(session, time, chord[2], 0.042, 1360, 2.2, 0.03, 0.65);
    } else if (beat === 4) {
      this.playFeltPiano(session, time, chord[3], 0.038, 1380, 2.1, 0.032, 0.65);
      this.playFeltPiano(session, time + 0.025, chord[4], 0.032, 1400, 1.9, 0.032, 0.65);
    }

    // Relaxed afternoon warm Rhodes melody
    const mel = CLEAR_MELODY[step % CLEAR_MELODY.length];
    if (mel !== null) {
      this.playWarmRhodes(session, time, mel, 0.056 + (beat % 2 === 0 ? 0.008 : 0));
    }
  }

  private scheduleSunsetStep(session: TrackSession, time: number, step: number) {
    const bar = Math.floor(step / 6) % SUNSET_CHORDS.length;
    const beat = step % 6;
    const chord = SUNSET_CHORDS[bar];

    // 3/4 tender waltz accompaniment + whisper pedal resonance on downbeat
    if (beat === 0) {
      this.playPedalHalo(session, time, chord[0], 0.019);
      this.playFeltPiano(session, time, chord[0], 0.084, 980, 3.6, 0.044, 0.45);
    } else if (beat === 2) {
      this.playFeltPiano(session, time, chord[1], 0.042, 1140, 2.8, 0.04, 0.65);
      this.playFeltPiano(session, time + 0.028, chord[2], 0.036, 1160, 2.7, 0.042, 0.7);
    } else if (beat === 4) {
      this.playFeltPiano(session, time, chord[3], 0.038, 1180, 2.6, 0.042, 0.72);
      this.playFeltPiano(session, time + 0.024, chord[4], 0.032, 1200, 2.5, 0.044, 0.72);
    }

    // Singing lyrical solo melody on upright felt piano
    const mel = SUNSET_MELODY[step % SUNSET_MELODY.length];
    if (mel !== null) {
      this.playFeltPiano(session, time, mel, 0.068, 1340, 3.3, 0.036, 0.78);
    }
  }

  private getStepDurationSec(theme: SkyTheme, step: number): number {
    if (theme === 'morning') return MORNING_EIGHTH_SEC;
    if (theme === 'sunset') return SUNSET_EIGHTH_SEC;
    // Gentle 54% afternoon swing on Clear Sky eighths
    return step % 2 === 0 ? CLEAR_EIGHTH_BASE * 1.08 : CLEAR_EIGHTH_BASE * 0.92;
  }

  private startSessionScheduler(session: TrackSession) {
    const scheduleAheadSec = 0.18;
    const lookaheadMs = 75;

    const tick = () => {
      if (!this.ctx || !this.playing || session.disposed || this.currentSession !== session) {
        return;
      }
      if (this.ctx.state !== 'running') return;

      // After a main-thread stall, skip missed steps instead of firing them all at once.
      if (session.nextNoteTime < this.ctx.currentTime - 0.05) {
        session.nextNoteTime = this.ctx.currentTime + 0.02;
      }

      while (session.nextNoteTime < this.ctx.currentTime + scheduleAheadSec) {
        const step = session.stepIndex;
        const time = session.nextNoteTime;
        if (session.theme === 'morning') {
          this.scheduleMorningStep(session, time, step);
        } else if (session.theme === 'clear') {
          this.scheduleClearStep(session, time, step);
        } else {
          this.scheduleSunsetStep(session, time, step);
        }
        session.nextNoteTime += this.getStepDurationSec(session.theme, step);
        session.stepIndex += 1;
      }
    };

    tick();
    session.schedulerTimer = window.setInterval(tick, lookaheadMs);
  }

  private launchSession(theme: SkyTheme, fadeInSec: number) {
    if (!this.ctx) return;
    const session = this.createSession(theme);
    if (!session) return;

    this.currentSession = session;
    const now = this.ctx.currentTime;
    session.busGain.gain.setValueAtTime(0.0001, now);
    session.busGain.gain.linearRampToValueAtTime(1.0, now + fadeInSec);
    this.startSessionScheduler(session);
  }

  public setTheme(nextTheme: SkyTheme): void {
    if (this.theme === nextTheme) return;
    this.theme = nextTheme;

    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const breeze = BREEZE_PROFILES[nextTheme];
    this.breezeFilterNode?.frequency.setTargetAtTime(breeze.filterHz, now, 0.45);
    this.breezeGainNode?.gain.setTargetAtTime(breeze.gain, now, 0.45);
    this.lfoOsc?.frequency.setTargetAtTime(breeze.lfoHz, now, 0.45);

    if (!this.playing) return;

    // Rapid-switch anti-overlap guard: collapse any already-fading tracks in 0.15s
    for (const stale of Array.from(this.fadingSessions)) {
      this.fadeOutSession(stale, 0.15);
    }

    if (this.currentSession) {
      const prev = this.currentSession;
      this.currentSession = null;
      this.fadeOutSession(prev, 0.95);
    }

    this.launchSession(nextTheme, 0.95);
  }

  public async start(): Promise<boolean> {
    // iOS Safari mutes Web Audio under the ring/silent switch unless the session is "playback".
    const audioSession = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (audioSession) {
      try {
        audioSession.type = 'playback';
      } catch {
        // ignore unsupported session types
      }
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;

    if (this.stopTimer !== null) {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }

    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => undefined);
    }

    this.playing = true;
    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(this.masterGain.gain.value, 0.0001), now);
    this.masterGain.gain.linearRampToValueAtTime(0.85, now + 0.35);

    for (const stale of Array.from(this.fadingSessions)) {
      this.teardownSession(stale);
    }
    if (this.currentSession && this.currentSession.theme !== this.theme) {
      this.teardownSession(this.currentSession);
    }
    if (!this.currentSession) {
      this.launchSession(this.theme, 0.6);
    }

    return true;
  }

  public stop(): void {
    this.playing = false;

    if (this.currentSession) {
      const prev = this.currentSession;
      this.currentSession = null;
      this.fadeOutSession(prev, 0.32);
    }
    for (const stale of Array.from(this.fadingSessions)) {
      this.fadeOutSession(stale, 0.25);
    }

    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(this.masterGain.gain.value, 0.0001), now);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.35);

      this.stopTimer = window.setTimeout(() => {
        if (!this.playing && this.ctx && this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => undefined);
        }
      }, 420);
    }
  }

  /**
   * 标签页切到后台时立刻静音并挂起（#121）：iOS Safari 从首页开新标签去个人站时，
   * 后台标签的 Web Audio 会继续出声。这里不改 playing，回到前台再 resumeAfterHidden()。
   */
  public pauseForHidden(): void {
    if (!this.ctx || !this.masterGain || !this.playing) return;
    if (this.stopTimer !== null) {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(0.0001, now);
    if (this.ctx.state === 'running') this.ctx.suspend().catch(() => undefined);
  }

  /** 回到前台：恢复播放；浏览器不让恢复时返回 false。 */
  public async resumeAfterHidden(): Promise<boolean> {
    if (!this.ctx || !this.masterGain || !this.playing) return false;
    if (this.ctx.state !== 'running') await this.ctx.resume().catch(() => undefined);
    if ((this.ctx.state as AudioContextState) !== 'running') return false;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(0.0001, now);
    this.masterGain.gain.linearRampToValueAtTime(0.85, now + 0.35);
    return true;
  }

  public dispose(): void {
    this.playing = false;
    if (this.stopTimer !== null) {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }

    if (this.currentSession) {
      this.teardownSession(this.currentSession);
    }
    for (const stale of Array.from(this.fadingSessions)) {
      this.teardownSession(stale);
    }

    try {
      this.breezeSource?.stop();
    } catch {
      // ignore already stopped source
    }
    try {
      this.lfoOsc?.stop();
    } catch {
      // ignore already stopped osc
    }
    if (this.ctx) {
      this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }
}
