/**
 * Pure Web Audio API ambient soundscape synthesizer:
 * 1) Lakeside breeze (seamless 4s pink-noise buffer + LFO-modulated lowpass filter)
 * 2) Healing felt-piano Maj9 arpeggio (warm sine + soft triangle + stereo feedback delay)
 * Zero external audio assets; lazily initialized on explicit user click.
 */

const CHORD_PROGRESSIONS: number[][] = [
  // Cmaj9: C4, E4, G4, B4, D5
  [60, 64, 67, 71, 74],
  // Am9: A3, E4, G4, B4, C5
  [57, 64, 67, 71, 72],
  // Fmaj9: F3, C4, E4, G4, A4
  [53, 60, 64, 67, 69],
  // G6sus4: G3, D4, G4, A4, B4
  [55, 62, 67, 69, 71],
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class LakesideSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private breezeSource: AudioBufferSourceNode | null = null;
  private lfoOsc: OscillatorNode | null = null;
  private noteTimer: number | null = null;
  private stopTimer: number | null = null;
  private playing = false;
  private chordIndex = 0;
  private noteStep = 0;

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

      // Gentle ambient delay bus for felt-piano resonance
      const delay = ctx.createDelay(1.0);
      delay.delayTime.setValueAtTime(0.38, ctx.currentTime);
      const feedback = ctx.createGain();
      feedback.gain.setValueAtTime(0.24, ctx.currentTime);
      const delayFilter = ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.setValueAtTime(1400, ctx.currentTime);

      delay.connect(delayFilter);
      delayFilter.connect(feedback);
      feedback.connect(delay);
      delayFilter.connect(master);
      this.delayNode = delay;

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
        // Crossfade ends gently for click-free loop
        const edge = Math.min(i / 4000, (sampleCount - 1 - i) / 4000, 1);
        data[i] = sample * edge;
      }

      const breezeSource = ctx.createBufferSource();
      breezeSource.buffer = noiseBuffer;
      breezeSource.loop = true;

      const breezeFilter = ctx.createBiquadFilter();
      breezeFilter.type = 'lowpass';
      breezeFilter.frequency.setValueAtTime(420, ctx.currentTime);
      breezeFilter.Q.setValueAtTime(0.7, ctx.currentTime);

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.11, ctx.currentTime);
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.setValueAtTime(160, ctx.currentTime);
      lfo.connect(lfoDepth);
      lfoDepth.connect(breezeFilter.frequency);

      const breezeGain = ctx.createGain();
      breezeGain.gain.setValueAtTime(0.045, ctx.currentTime);

      breezeSource.connect(breezeFilter);
      breezeFilter.connect(breezeGain);
      breezeGain.connect(master);

      breezeSource.start();
      lfo.start();
      this.breezeSource = breezeSource;
      this.lfoOsc = lfo;
    }

    return this.ctx;
  }

  private playPianoNote(midi: number, velocity = 0.11) {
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
    warmGain.gain.setValueAtTime(0.16, now);

    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.frequency.setValueAtTime(1180, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(velocity, now + 0.045);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);

    oscMain.connect(toneFilter);
    oscWarm.connect(warmGain);
    warmGain.connect(toneFilter);
    toneFilter.connect(env);
    env.connect(this.masterGain);
    env.connect(this.delayNode);

    oscMain.start(now);
    oscWarm.start(now);
    oscMain.stop(now + 3.5);
    oscWarm.stop(now + 3.5);
  }

  private scheduleLoop = () => {
    if (!this.playing) return;
    const chord = CHORD_PROGRESSIONS[this.chordIndex % CHORD_PROGRESSIONS.length];
    const patternOrder = [0, 1, 2, 4, 3, 2];
    const toneIdx = patternOrder[this.noteStep % patternOrder.length];
    const midi = chord[toneIdx] ?? chord[0];
    const velocity = toneIdx === 0 ? 0.125 : 0.08 + Math.random() * 0.03;

    this.playPianoNote(midi, velocity);

    this.noteStep += 1;
    if (this.noteStep % patternOrder.length === 0) {
      this.chordIndex = (this.chordIndex + 1) % CHORD_PROGRESSIONS.length;
    }

    const nextInterval = this.noteStep % 3 === 0 ? 1150 : 780;
    this.noteTimer = window.setTimeout(this.scheduleLoop, nextInterval);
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
