import type { SkyTheme } from '../components/SkyWaterCanvas';

/**
 * Pure Web Audio API ambient soundscape synthesizer with 3-mood theme adaptation:
 * 1) Lakeside breeze (seamless 4s pink-noise buffer + LFO-modulated lowpass filter)
 * 2) Healing felt-piano Maj9 arpeggio (warm sine + soft triangle + stereo feedback delay)
 * Zero external audio assets; lazily initialized on explicit user click.
 */

interface ThemeAudioProfile {
  chords: number[][];
  pattern: number[];
  stepIntervalsMs: [number, number, number];
  attackSec: number;
  decaySec: number;
  toneFilterHz: number;
  warmHarmonicGain: number;
  rootVelocity: number;
  midVelocityBase: number;
  upperVelocityScale: number;
  delayTimeSec: number;
  delayFeedback: number;
  delayFilterHz: number;
  breezeFilterHz: number;
  breezeLfoHz: number;
  breezeGain: number;
  subPadOnChord: boolean;
}

const THEME_AUDIO_PROFILES: Record<SkyTheme, ThemeAudioProfile> = {
  morning: {
    // Bright open major voicings with cushioned velocity (avoids alarm-clock sharpness)
    chords: [
      [60, 64, 67, 71, 74], // Cmaj9
      [59, 62, 67, 69, 74], // Gadd9/B
      [57, 60, 64, 67, 74], // Am11
      [53, 60, 64, 67, 72], // Fmaj9
    ],
    pattern: [0, 1, 2, 3, 4, 2],
    stepIntervalsMs: [540, 560, 780],
    attackSec: 0.038,
    decaySec: 2.75,
    toneFilterHz: 1460,
    warmHarmonicGain: 0.13,
    rootVelocity: 0.102,
    midVelocityBase: 0.076,
    upperVelocityScale: 0.78,
    delayTimeSec: 0.34,
    delayFeedback: 0.21,
    delayFilterHz: 1550,
    breezeFilterHz: 490,
    breezeLfoHz: 0.14,
    breezeGain: 0.044,
    subPadOnChord: false,
  },
  clear: {
    // Relaxed unhurried daylight cadence
    chords: [
      [60, 64, 67, 71, 74], // Cmaj9
      [57, 64, 67, 71, 72], // Am9
      [53, 60, 64, 67, 69], // Fmaj9
      [55, 62, 67, 69, 71], // G6sus4
    ],
    pattern: [0, 1, 2, 4, 3, 2],
    stepIntervalsMs: [780, 820, 1140],
    attackSec: 0.052,
    decaySec: 3.4,
    toneFilterHz: 1220,
    warmHarmonicGain: 0.14,
    rootVelocity: 0.112,
    midVelocityBase: 0.08,
    upperVelocityScale: 0.9,
    delayTimeSec: 0.38,
    delayFeedback: 0.25,
    delayFilterHz: 1380,
    breezeFilterHz: 420,
    breezeLfoHz: 0.11,
    breezeGain: 0.045,
    subPadOnChord: false,
  },
  sunset: {
    // Slow emotional phrasing while keeping lowpass at 1120Hz (warm & clear, never muddy)
    chords: [
      [53, 60, 64, 67, 69], // Fmaj9
      [52, 59, 62, 67, 71], // Em9
      [50, 57, 60, 64, 69], // Dm9
      [55, 60, 64, 67, 71], // Cmaj9/G
    ],
    pattern: [0, 2, 3, 4, 2, 1],
    stepIntervalsMs: [1080, 1160, 1580],
    attackSec: 0.085,
    decaySec: 4.5,
    toneFilterHz: 1120,
    warmHarmonicGain: 0.16,
    rootVelocity: 0.105,
    midVelocityBase: 0.074,
    upperVelocityScale: 0.88,
    delayTimeSec: 0.46,
    delayFeedback: 0.32,
    delayFilterHz: 1220,
    breezeFilterHz: 340,
    breezeLfoHz: 0.075,
    breezeGain: 0.042,
    subPadOnChord: true,
  },
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class LakesideSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedbackGain: GainNode | null = null;
  private delayFilterNode: BiquadFilterNode | null = null;
  private breezeFilterNode: BiquadFilterNode | null = null;
  private breezeGainNode: GainNode | null = null;
  private breezeSource: AudioBufferSourceNode | null = null;
  private lfoOsc: OscillatorNode | null = null;
  private noteTimer: number | null = null;
  private stopTimer: number | null = null;
  private playing = false;
  private theme: SkyTheme = 'clear';
  private chordIndex = 0;
  private noteStep = 0;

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
      const profile = THEME_AUDIO_PROFILES[this.theme];

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.connect(ctx.destination);
      this.masterGain = master;

      // Gentle ambient delay bus for felt-piano resonance
      const delay = ctx.createDelay(1.0);
      delay.delayTime.setValueAtTime(profile.delayTimeSec, ctx.currentTime);
      const feedback = ctx.createGain();
      feedback.gain.setValueAtTime(profile.delayFeedback, ctx.currentTime);
      const delayFilter = ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.setValueAtTime(profile.delayFilterHz, ctx.currentTime);

      delay.connect(delayFilter);
      delayFilter.connect(feedback);
      feedback.connect(delay);
      delayFilter.connect(master);
      this.delayNode = delay;
      this.delayFeedbackGain = feedback;
      this.delayFilterNode = delayFilter;

      // Build seamless 4-second pink-noise buffer for lakeside wind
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

      const breezeSource = ctx.createBufferSource();
      breezeSource.buffer = noiseBuffer;
      breezeSource.loop = true;

      const breezeFilter = ctx.createBiquadFilter();
      breezeFilter.type = 'lowpass';
      breezeFilter.frequency.setValueAtTime(profile.breezeFilterHz, ctx.currentTime);
      breezeFilter.Q.setValueAtTime(0.7, ctx.currentTime);

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(profile.breezeLfoHz, ctx.currentTime);
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.setValueAtTime(140, ctx.currentTime);
      lfo.connect(lfoDepth);
      lfoDepth.connect(breezeFilter.frequency);

      const breezeGain = ctx.createGain();
      breezeGain.gain.setValueAtTime(profile.breezeGain, ctx.currentTime);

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

  public setTheme(nextTheme: SkyTheme): void {
    if (this.theme === nextTheme) return;
    this.theme = nextTheme;

    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const p = THEME_AUDIO_PROFILES[nextTheme];
    const glide = 0.45;

    this.delayNode?.delayTime.setTargetAtTime(p.delayTimeSec, now, glide);
    this.delayFeedbackGain?.gain.setTargetAtTime(p.delayFeedback, now, glide);
    this.delayFilterNode?.frequency.setTargetAtTime(p.delayFilterHz, now, glide);
    this.breezeFilterNode?.frequency.setTargetAtTime(p.breezeFilterHz, now, glide);
    this.breezeGainNode?.gain.setTargetAtTime(p.breezeGain, now, glide);
    this.lfoOsc?.frequency.setTargetAtTime(p.breezeLfoHz, now, glide);
  }

  private playPianoNote(midi: number, velocity: number, profile: ThemeAudioProfile) {
    if (!this.ctx || !this.masterGain || !this.delayNode || !this.playing) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const freq = midiToFreq(midi);

    const oscMain = ctx.createOscillator();
    oscMain.type = 'sine';
    oscMain.frequency.setValueAtTime(freq, now);

    const oscWarm = ctx.createOscillator();
    oscWarm.type = 'triangle';
    oscWarm.frequency.setValueAtTime(freq * 2, now);

    const warmGain = ctx.createGain();
    warmGain.gain.setValueAtTime(profile.warmHarmonicGain, now);

    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.frequency.setValueAtTime(profile.toneFilterHz, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(velocity, now + profile.attackSec);
    env.gain.exponentialRampToValueAtTime(0.0001, now + profile.decaySec);

    oscMain.connect(toneFilter);
    oscWarm.connect(warmGain);
    warmGain.connect(toneFilter);
    toneFilter.connect(env);
    env.connect(this.masterGain);
    env.connect(this.delayNode);

    oscMain.start(now);
    oscWarm.start(now);
    oscMain.stop(now + profile.decaySec + 0.12);
    oscWarm.stop(now + profile.decaySec + 0.12);
  }

  private playWarmSubPad(midi: number) {
    if (!this.ctx || !this.masterGain || !this.playing) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(midiToFreq(midi - 12), now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.032, now + 0.32);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 4.8);

    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 4.9);
  }

  private scheduleLoop = () => {
    if (!this.playing) return;
    const profile = THEME_AUDIO_PROFILES[this.theme];
    const chord = profile.chords[this.chordIndex % profile.chords.length];
    const toneIdx = profile.pattern[this.noteStep % profile.pattern.length];
    const midi = chord[toneIdx] ?? chord[0];

    const isUpperTone = toneIdx >= 3;
    let velocity =
      toneIdx === 0
        ? profile.rootVelocity
        : profile.midVelocityBase + Math.random() * 0.018;
    if (isUpperTone) {
      velocity *= profile.upperVelocityScale;
    }

    if (profile.subPadOnChord && this.noteStep % profile.pattern.length === 0) {
      this.playWarmSubPad(chord[0]);
    }
    this.playPianoNote(midi, velocity, profile);

    this.noteStep += 1;
    if (this.noteStep % profile.pattern.length === 0) {
      this.chordIndex = (this.chordIndex + 1) % profile.chords.length;
    }

    const baseInterval =
      profile.stepIntervalsMs[this.noteStep % 3 === 0 ? 2 : this.noteStep % 2];
    const humanize = (Math.random() - 0.5) * 44;
    this.noteTimer = window.setTimeout(this.scheduleLoop, Math.max(420, baseInterval + humanize));
  };

  public async start(): Promise<boolean> {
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

    if (this.noteTimer === null) {
      this.scheduleLoop();
    }
    return true;
  }

  public stop(): void {
    this.playing = false;
    if (this.noteTimer !== null) {
      window.clearTimeout(this.noteTimer);
      this.noteTimer = null;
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
      }, 390);
    }
  }

  public dispose(): void {
    this.playing = false;
    if (this.noteTimer !== null) {
      window.clearTimeout(this.noteTimer);
      this.noteTimer = null;
    }
    if (this.stopTimer !== null) {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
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
