import type { SoundscapePublicPayload, SoundscapePublicTrack, SoundscapeSlot } from '@viikly/shared';
import { resolveSlotBlend, SKY_SLOTS, type SkySlotId } from '../../components/sky/skyPlates';
import { apiUrl } from '../api';
import { setLineAudioOutput } from '../lineAudio';
import type { Weather } from '../skyClock';
import { onSound, type SoundEvent, type SoundMix } from '../soundBus';
import {
  buildDayBuffer,
  buildNightBuffer,
  buildRainBuffer,
  buildTrainPassBuffer,
  buildTransitBuffer,
} from './voices';

/**
 * 晴空线音景引擎（#91），懒加载。
 *
 *   music bus ─┐
 *   amb bus  ──┼─ master ─ compressor ─ speakers
 *   sfx bus  ──┘   （发车旋律、报站提示音也走 sfx bus）
 *
 * - 背景音乐：四个时段各一首，权重直接取天空底图的混合比例（resolveSlotBlend），
 *   所以拖动时刻盘时音乐和天空一起交叉淡化。
 * - 环境音：雨 / 白天 / 夜晚三条循环，按天气与时段权重混合。
 * - 事件音：订阅 soundBus 的列车事件。
 * 页面隐藏时淡出并挂起 AudioContext，回来再淡入。
 */

export interface SoundScene {
  hour: number;
  weather: Weather;
  /** 实况大雨时雨声更密 */
  heavyRain: boolean;
}

export interface NowPlaying {
  slot: SoundscapeSlot;
  title: string;
  credit: string;
  license: string;
  sourceUrl: string;
}

const MUSIC_SLOT: Record<SkySlotId, SoundscapeSlot> = {
  dawn: 'music-dawn',
  noon: 'music-noon',
  dusk: 'music-dusk',
  night: 'music-night',
};

/** 某时段没上传曲子时，借用气质最接近的那首 */
const MUSIC_FALLBACK: Record<SkySlotId, SkySlotId[]> = {
  dawn: ['dawn', 'noon', 'dusk', 'night'],
  noon: ['noon', 'dawn', 'dusk', 'night'],
  dusk: ['dusk', 'night', 'noon', 'dawn'],
  night: ['night', 'dusk', 'dawn', 'noon'],
};

type AmbienceId = 'amb-rain' | 'amb-day' | 'amb-night';

const SILENT = 0.0005;
const MUSIC_FADE = 1.4; // setTargetAtTime 时间常数（s）
const AMB_FADE = 1.8;

function slotWeights(hour: number): Record<SkySlotId, number> {
  const w: Record<SkySlotId, number> = { dawn: 0, noon: 0, dusk: 0, night: 0 };
  const { a, b, mix } = resolveSlotBlend(hour);
  w[SKY_SLOTS[a].id] += 1 - mix;
  w[SKY_SLOTS[b].id] += mix;
  return w;
}

class MusicVoice {
  readonly el: HTMLAudioElement;
  readonly gain: GainNode;
  private wantPlay = false;
  private pauseTimer: number | null = null;

  constructor(
    private readonly ctx: AudioContext,
    readonly track: SoundscapePublicTrack,
    bus: AudioNode
  ) {
    this.el = new Audio();
    this.el.src = apiUrl(track.src);
    this.el.loop = true;
    this.el.preload = 'none';
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    ctx.createMediaElementSource(this.el).connect(this.gain);
    this.gain.connect(bus);
  }

  setLevel(level: number, running: boolean): void {
    const target = level * this.track.gain;
    this.gain.gain.setTargetAtTime(target, this.ctx.currentTime, MUSIC_FADE);
    const audible = target > SILENT;
    if (audible) {
      if (this.pauseTimer !== null) {
        window.clearTimeout(this.pauseTimer);
        this.pauseTimer = null;
      }
      this.wantPlay = true;
      if (running && this.el.paused) void this.el.play().catch(() => undefined);
    } else if (this.wantPlay && this.pauseTimer === null) {
      // 等淡出完再暂停，省流量
      this.pauseTimer = window.setTimeout(() => {
        this.pauseTimer = null;
        this.wantPlay = false;
        this.el.pause();
      }, MUSIC_FADE * 5000);
    }
  }

  suspend(): void {
    this.el.pause();
  }

  resume(): void {
    if (this.wantPlay && this.el.paused) void this.el.play().catch(() => undefined);
  }

  dispose(): void {
    if (this.pauseTimer !== null) window.clearTimeout(this.pauseTimer);
    this.el.pause();
    this.el.removeAttribute('src');
    this.el.load();
    this.gain.disconnect();
  }
}

class LoopVoice {
  readonly gain: GainNode;
  private source: AudioBufferSourceNode | null = null;
  private level = 0;
  private loading = false;

  constructor(
    private readonly ctx: AudioContext,
    bus: AudioNode,
    private readonly load: () => Promise<AudioBuffer | null>,
    readonly trim = 1
  ) {
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(bus);
  }

  setLevel(level: number): void {
    this.level = level;
    this.gain.gain.setTargetAtTime(level * this.trim, this.ctx.currentTime, AMB_FADE);
    if (level > SILENT && !this.source && !this.loading) {
      this.loading = true;
      void this.load()
        .then((buffer) => {
          if (!buffer || this.source) return;
          const src = this.ctx.createBufferSource();
          src.buffer = buffer;
          src.loop = true;
          src.connect(this.gain);
          // 每条循环从随机位置开始，避免每次打开都一模一样
          src.start(0, Math.random() * buffer.duration);
          this.source = src;
        })
        .catch(() => undefined)
        .finally(() => {
          this.loading = false;
        });
    }
  }

  get audible(): boolean {
    return this.level > SILENT;
  }

  dispose(): void {
    try {
      this.source?.stop();
    } catch {
      // already stopped
    }
    this.source?.disconnect();
    this.gain.disconnect();
  }
}

export class SoundscapeEngine {
  private readonly master: GainNode;
  private readonly musicBus: GainNode;
  private readonly ambBus: GainNode;
  private readonly sfxBus: GainNode;
  private payload: SoundscapePublicPayload | null = null;
  private scene: SoundScene = { hour: 12, weather: 'clear', heavyRain: false };
  private mix: SoundMix = { master: 0.7, music: 0.8, ambience: 0.8 };
  private active = false;
  private hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
  private music = new Map<string, MusicVoice>();
  private ambience = new Map<AmbienceId, LoopVoice>();
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private nowPlaying: NowPlaying | null = null;
  private nowListeners = new Set<(now: NowPlaying | null) => void>();
  private suspendTimer: number | null = null;
  private readonly unsubscribe: () => void;

  constructor(private readonly ctx: AudioContext) {
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 12;
    comp.ratio.value = 3;
    this.master.connect(comp);
    comp.connect(ctx.destination);

    this.musicBus = ctx.createGain();
    this.ambBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.musicBus.connect(this.master);
    this.ambBus.connect(this.master);
    this.sfxBus.connect(this.master);
    setLineAudioOutput(this.sfxBus);

    this.unsubscribe = onSound((e) => this.handleEvent(e));
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  // ---------- 外部接口 ----------

  setPayload(payload: SoundscapePublicPayload | null): void {
    // 曲目换了：旧的音乐与环境音全部重建
    for (const v of this.music.values()) v.dispose();
    for (const v of this.ambience.values()) v.dispose();
    this.music.clear();
    this.ambience.clear();
    this.buffers.clear();
    this.payload = payload;
    this.update();
  }

  setScene(scene: SoundScene): void {
    this.scene = scene;
    this.update();
  }

  setMix(mix: SoundMix): void {
    this.mix = mix;
    this.update();
  }

  setActive(active: boolean): void {
    this.active = active;
    this.update();
  }

  onNowPlaying(listener: (now: NowPlaying | null) => void): () => void {
    this.nowListeners.add(listener);
    listener(this.nowPlaying);
    return () => {
      this.nowListeners.delete(listener);
    };
  }

  dispose(): void {
    this.unsubscribe();
    document.removeEventListener('visibilitychange', this.onVisibility);
    setLineAudioOutput(null);
    for (const v of this.music.values()) v.dispose();
    for (const v of this.ambience.values()) v.dispose();
    this.master.disconnect();
  }

  // ---------- 内部 ----------

  private get running(): boolean {
    return this.active && !this.hidden;
  }

  private onVisibility = (): void => {
    this.hidden = document.visibilityState === 'hidden';
    this.update();
  };

  private track(slot: SoundscapeSlot): SoundscapePublicTrack | undefined {
    return this.payload?.tracks[slot];
  }

  private get fallbackVoices(): boolean {
    // 接口拿不到时也用兜底音色
    return this.payload ? this.payload.fallbackVoices : true;
  }

  private update(): void {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const p = this.payload;
    const running = this.running;

    if (this.suspendTimer !== null) {
      window.clearTimeout(this.suspendTimer);
      this.suspendTimer = null;
    }
    if (running) {
      if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
      this.master.gain.setTargetAtTime(this.mix.master, now, 0.25);
      for (const v of this.music.values()) v.resume();
    } else {
      this.master.gain.setTargetAtTime(0, now, 0.12);
      this.suspendTimer = window.setTimeout(() => {
        this.suspendTimer = null;
        for (const v of this.music.values()) v.suspend();
        if (!this.running && ctx.state === 'running') void ctx.suspend().catch(() => undefined);
      }, 700);
    }

    if (p && !p.enabled) {
      this.musicBus.gain.setTargetAtTime(0, now, 0.3);
      this.ambBus.gain.setTargetAtTime(0, now, 0.3);
      this.sfxBus.gain.setTargetAtTime(this.mix.ambience, now, 0.3);
      this.setNowPlaying(null);
      return;
    }

    this.musicBus.gain.setTargetAtTime(this.mix.music * (p?.musicVolume ?? 0.55), now, 0.25);
    this.ambBus.gain.setTargetAtTime(this.mix.ambience * (p?.ambienceVolume ?? 0.6), now, 0.25);
    this.sfxBus.gain.setTargetAtTime(this.mix.ambience * (p?.sfxVolume ?? 0.7), now, 0.25);

    const weights = slotWeights(this.scene.hour);
    const raining = this.scene.weather === 'rain';

    // ----- 音乐 -----
    const levels = new Map<SoundscapeSlot, number>();
    for (const id of Object.keys(weights) as SkySlotId[]) {
      const w = weights[id];
      if (w <= 0) continue;
      const pick = MUSIC_FALLBACK[id].map((s) => MUSIC_SLOT[s]).find((s) => this.track(s));
      if (pick) levels.set(pick, (levels.get(pick) ?? 0) + w);
    }
    let dominant: SoundscapeSlot | null = null;
    let best = 0;
    for (const [slot, w] of levels) {
      if (w > best) {
        best = w;
        dominant = slot;
      }
    }
    const duck = raining ? 0.8 : 1;
    for (const slot of ['music-dawn', 'music-noon', 'music-dusk', 'music-night'] as const) {
      const track = this.track(slot);
      const level = (levels.get(slot) ?? 0) * duck;
      let voice = this.music.get(slot);
      if (!voice && track && level > SILENT && running) {
        voice = new MusicVoice(ctx, track, this.musicBus);
        this.music.set(slot, voice);
      }
      voice?.setLevel(level, running);
    }
    const t = dominant ? this.track(dominant) : undefined;
    this.setNowPlaying(
      dominant && t
        ? { slot: dominant, title: t.title, credit: t.credit, license: t.license, sourceUrl: t.sourceUrl }
        : null
    );

    // ----- 环境音 -----
    const rain = raining ? (this.scene.heavyRain ? 1 : 0.75) : 0;
    const dry = 1 - rain * 0.75;
    const amb: Record<AmbienceId, number> = {
      'amb-rain': rain,
      'amb-day': (weights.dawn + weights.noon + weights.dusk * 0.5) * dry,
      'amb-night': (weights.night + weights.dusk * 0.5) * dry,
    };
    for (const id of Object.keys(amb) as AmbienceId[]) {
      let voice = this.ambience.get(id);
      if (!voice && amb[id] > SILENT && running) {
        const loader = this.ambienceLoader(id);
        if (!loader) continue;
        // 兜底音色比录音“干净”，压低一点
        const trim = this.track(id) ? this.track(id)!.gain : 0.7;
        voice = new LoopVoice(ctx, this.ambBus, loader, trim);
        this.ambience.set(id, voice);
      }
      voice?.setLevel(amb[id]);
    }
  }

  private setNowPlaying(next: NowPlaying | null): void {
    const prev = this.nowPlaying;
    if (prev?.slot === next?.slot && prev?.title === next?.title) return;
    this.nowPlaying = next;
    for (const l of this.nowListeners) l(next);
  }

  private ambienceLoader(id: AmbienceId): (() => Promise<AudioBuffer | null>) | null {
    const track = this.track(id);
    if (track) return () => this.loadBuffer(track.src);
    if (!this.fallbackVoices) return null;
    const build = id === 'amb-rain' ? buildRainBuffer : id === 'amb-day' ? buildDayBuffer : buildNightBuffer;
    return () => {
      const key = `fallback:${id}`;
      let pending = this.buffers.get(key);
      if (!pending) {
        // 让出主线程一帧再算，避免点击喇叭时卡顿
        pending = new Promise<AudioBuffer | null>((resolve) =>
          window.setTimeout(() => {
            try {
              resolve(build(this.ctx));
            } catch {
              resolve(null);
            }
          }, 30)
        );
        this.buffers.set(key, pending);
      }
      return pending;
    };
  }

  private loadBuffer(src: string): Promise<AudioBuffer | null> {
    let pending = this.buffers.get(src);
    if (!pending) {
      pending = fetch(apiUrl(src))
        .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(String(res.status)))))
        .then((data) => this.ctx.decodeAudioData(data))
        .catch(() => null);
      this.buffers.set(src, pending);
    }
    return pending;
  }

  private handleEvent(e: SoundEvent): void {
    if (!this.running) return;
    if (this.payload && !this.payload.enabled) return;
    if (e.type === 'train-pass') {
      if (e.presence <= 0.02) return;
      const track = this.track('sfx-train-pass');
      if (track) {
        void this.loadBuffer(track.src).then((buffer) => {
          if (buffer) this.playRecordedPass(buffer, e, track.gain);
        });
      } else if (this.fallbackVoices) {
        const buffer = buildTrainPassBuffer(this.ctx, e);
        this.playBuffer(buffer, 0.55 * e.presence);
      }
      return;
    }
    // 换站穿屏
    const track = this.track('sfx-train-arrive');
    if (track) {
      void this.loadBuffer(track.src).then((buffer) => {
        if (buffer) this.playBuffer(buffer, track.gain * 0.9);
      });
    } else if (this.fallbackVoices) {
      this.playBuffer(buildTransitBuffer(this.ctx, e.duration), 0.45);
    }
  }

  private playBuffer(buffer: AudioBuffer, gain: number, pan?: StereoPannerNode): AudioBufferSourceNode {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    if (pan) {
      g.connect(pan);
      pan.connect(this.sfxBus);
    } else {
      g.connect(this.sfxBus);
    }
    src.onended = () => {
      g.disconnect();
      pan?.disconnect();
    };
    src.start();
    return src;
  }

  /**
   * 上传的列车录音：把录音中点对齐到“列车正好在面前”的时刻，
   * 声像在列车可见的这段时间里从右扫到左。
   */
  private playRecordedPass(buffer: AudioBuffer, e: Extract<SoundEvent, { type: 'train-pass' }>, trim: number): void {
    const speed = (e.fromX - e.toX) / e.duration;
    const centreAt = (e.fromX + e.length / 2 - e.listenerX) / speed;
    const delay = Math.max(0, centreAt - buffer.duration / 2);
    const startAt = this.ctx.currentTime + delay;
    const pan = this.ctx.createStereoPanner();
    pan.pan.setValueAtTime(0.85, startAt);
    pan.pan.linearRampToValueAtTime(-0.85, startAt + buffer.duration);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.value = trim * e.presence;
    src.connect(g);
    g.connect(pan);
    pan.connect(this.sfxBus);
    src.onended = () => {
      g.disconnect();
      pan.disconnect();
    };
    src.start(startAt);
  }
}
