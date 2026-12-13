import type { SoundscapePublicPayload, SoundscapePublicTrack, SoundscapeSlot } from '@viikly/shared';
import { resolveSlotBlend, SKY_SLOTS, type SkySlotId } from '../../components/sky/skyPlates';
import { apiUrl } from '../api';
import { setCueSampler, setLineAudioOutput, type CueId } from '../lineAudio';
import type { Weather } from '../skyClock';
import { onSound, setMeterReader, type SoundEvent, type SoundMix } from '../soundBus';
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

/** 面板只显示正在放哪个时段的歌单，不报曲名（#95） */
export interface NowPlaying {
  period: SkySlotId;
  /** 后台填写的统一音乐说明，如“音乐由 Gemini (Lyria) 生成” */
  credit: string;
}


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

/** 换曲交叉淡化时长（s）：同时压轻上一首的收尾与下一首的铺垫 */
const TRACK_XFADE = 7;

/** 一条正在放的曲子：独立的 <audio> + 自己的包络增益 */
class Deck {
  readonly el: HTMLAudioElement;
  readonly env: GainNode;
  index = -1;

  constructor(
    private readonly ctx: AudioContext,
    out: AudioNode
  ) {
    this.el = new Audio();
    this.el.preload = 'auto';
    this.env = ctx.createGain();
    this.env.gain.value = 0;
    ctx.createMediaElementSource(this.el).connect(this.env);
    this.env.connect(out);
  }

  load(track: SoundscapePublicTrack, index: number): void {
    this.index = index;
    const src = apiUrl(track.src);
    if (this.el.getAttribute('src') !== src) {
      this.el.src = src;
    } else {
      this.el.currentTime = 0;
    }
  }

  fadeTo(level: number, seconds: number): void {
    const now = this.ctx.currentTime;
    this.env.gain.cancelScheduledValues(now);
    this.env.gain.setValueAtTime(this.env.gain.value, now);
    this.env.gain.linearRampToValueAtTime(level, now + seconds);
  }

  get remaining(): number {
    const d = this.el.duration;
    return Number.isFinite(d) ? d - this.el.currentTime : Infinity;
  }

  dispose(): void {
    this.el.pause();
    this.el.removeAttribute('src');
    this.el.load();
    this.env.disconnect();
  }
}

/**
 * 一个时段的小歌单（#95）：整首放完，在结尾前 ~7 秒交叉淡入下一首；
 * 随机顺序、不连放同一首，只有一首时与自己交叉接回开头。
 * 时段权重（跟天空走）控制整条歌单的音量，静音一段时间后暂停省流量，再回来接着放。
 */
class PlaylistPlayer {
  readonly gain: GainNode;
  private decks: [Deck, Deck];
  private current = 0;
  private started = false;
  private wantPlay = false;
  private running = false;
  private pauseTimer: number | null = null;
  private tick: number | null = null;
  private crossing = false;
  /** 提前缓冲好的下一首（在另一个 deck 上） */
  private queued: number | null = null;
  private listeners = new Set<() => void>();

  constructor(
    private readonly ctx: AudioContext,
    readonly tracks: SoundscapePublicTrack[],
    bus: AudioNode
  ) {
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(bus);
    this.decks = [new Deck(ctx, this.gain), new Deck(ctx, this.gain)];
    for (const deck of this.decks) {
      // 元数据拿不到时长、或者曲子比预期短，结束时直接接下一首
      deck.el.addEventListener('ended', () => {
        if (deck === this.decks[this.current]) this.advance(1.5);
      });
      deck.el.addEventListener('error', () => {
        if (deck === this.decks[this.current]) this.advance(1.5);
      });
      // 后台标签页里定时器会被节流，timeupdate 仍按播放进度触发，用它来掐换曲时机
      deck.el.addEventListener('timeupdate', () => {
        if (deck === this.decks[this.current]) this.check();
      });
      // 首次 play() 被自动播放策略挡下后，数据到了 / 用户一点击就重试
      deck.el.addEventListener('canplay', () => {
        if (deck === this.decks[this.current]) this.resume();
      });
    }
  }

  onTrackChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  get nowTrack(): SoundscapePublicTrack | undefined {
    const deck = this.decks[this.current];
    return deck.index >= 0 ? this.tracks[deck.index] : undefined;
  }

  private pickNext(previous: number): number {
    const n = this.tracks.length;
    if (n <= 1) return 0;
    let next = Math.floor(Math.random() * (n - 1));
    if (next >= previous) next += 1;
    return next;
  }

  private play(deck: Deck): void {
    if (this.running && deck.el.paused && deck.index >= 0) void deck.el.play().catch(() => undefined);
  }

  /** 结尾前 30 秒把下一首装到另一个 deck 上缓冲，结尾前 ~7 秒交叉淡化 */
  private check(): void {
    if (!this.running || !this.wantPlay || this.crossing) return;
    const deck = this.decks[this.current];
    const d = deck.el.duration;
    if (!Number.isFinite(d)) return;
    const remaining = deck.remaining;
    if (this.queued === null && remaining <= 30) {
      const next = this.pickNext(deck.index);
      this.queued = next;
      const other = this.decks[1 - this.current];
      other.env.gain.setValueAtTime(0, this.ctx.currentTime);
      other.load(this.tracks[next], next);
    }
    const xfade = Math.min(TRACK_XFADE, d / 3);
    if (remaining <= xfade) this.advance(xfade);
  }

  private advance(fade: number): void {
    if (this.crossing && fade > 2) return;
    const from = this.decks[this.current];
    const toIdx = 1 - this.current;
    const to = this.decks[toIdx];
    const nextIndex = this.queued ?? this.pickNext(from.index);
    this.queued = null;
    const track = this.tracks[nextIndex];
    if (to.index !== nextIndex || to.el.ended) to.load(track, nextIndex);
    else to.el.currentTime = 0;
    to.env.gain.setValueAtTime(0, this.ctx.currentTime);
    to.fadeTo(track.gain, fade);
    from.fadeTo(0, fade);
    this.current = toIdx;
    this.crossing = true;
    this.play(to);
    window.setTimeout(() => {
      from.el.pause();
      this.crossing = false;
    }, fade * 1000 + 200);
    for (const l of this.listeners) l();
  }

  private ensureStarted(): void {
    if (this.started || this.tracks.length === 0) return;
    this.started = true;
    const first = Math.floor(Math.random() * this.tracks.length);
    const deck = this.decks[this.current];
    deck.load(this.tracks[first], first);
    deck.env.gain.setValueAtTime(0, this.ctx.currentTime);
    deck.fadeTo(this.tracks[first].gain, 1.2);
    for (const l of this.listeners) l();
    this.tick = window.setInterval(() => this.check(), 250);
  }

  setLevel(level: number, running: boolean): void {
    this.running = running;
    // 第一次进场淡入快一些，之后跟着天空慢慢变
    this.gain.gain.setTargetAtTime(level, this.ctx.currentTime, this.started ? MUSIC_FADE : 0.5);
    if (level > SILENT) {
      if (this.pauseTimer !== null) {
        window.clearTimeout(this.pauseTimer);
        this.pauseTimer = null;
      }
      this.wantPlay = true;
      this.ensureStarted();
      if (running) this.resume();
    } else if (this.wantPlay && this.pauseTimer === null) {
      // 等淡出完再暂停，省流量；下次回到这个时段接着放
      this.pauseTimer = window.setTimeout(() => {
        this.pauseTimer = null;
        this.wantPlay = false;
        this.suspend();
      }, MUSIC_FADE * 5000);
    }
  }

  suspend(): void {
    for (const d of this.decks) d.el.pause();
  }

  resume(): void {
    if (!this.wantPlay || !this.running) return;
    this.play(this.decks[this.current]);
    if (this.crossing) this.play(this.decks[1 - this.current]);
  }

  dispose(): void {
    if (this.pauseTimer !== null) window.clearTimeout(this.pauseTimer);
    if (this.tick !== null) window.clearInterval(this.tick);
    for (const d of this.decks) d.dispose();
    this.gain.disconnect();
    this.listeners.clear();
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

const CUE_IDS: CueId[] = ['click', 'depart', 'arrive'];

export class SoundscapeEngine {
  private readonly master: GainNode;
  private readonly musicBus: GainNode;
  private readonly ambBus: GainNode;
  private readonly sfxBus: GainNode;
  /** 点击/发车/到站提示音（#114），与列车音分开调节 */
  private readonly cueBus: GainNode;
  /** 已解码的提示音录音；还没解码好时这一次先用合成音 */
  private cueBuffers = new Map<CueId, AudioBuffer>();
  private payload: SoundscapePublicPayload | null = null;
  private scene: SoundScene = { hour: 12, weather: 'clear', heavyRain: false };
  private mix: SoundMix = { master: 0.7, music: 0.8, ambience: 0.8, cues: 0.8 };
  private active = false;
  private hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
  private music = new Map<SkySlotId, PlaylistPlayer>();
  private musicUnsubs: Array<() => void> = [];
  private ambience = new Map<AmbienceId, LoopVoice>();
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private nowPlaying: NowPlaying | null = null;
  private nowListeners = new Set<(now: NowPlaying | null) => void>();
  private suspendTimer: number | null = null;
  private readonly unsubscribe: () => void;
  /** 只接在音乐总线后面的分析器（#112），不改变音量 */
  private readonly analyser: AnalyserNode;
  private spectrum: Uint8Array<ArrayBuffer>;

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
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.78;
    this.spectrum = new Uint8Array(this.analyser.frequencyBinCount);
    this.musicBus.connect(this.analyser);
    setMeterReader((out) => this.readMeter(out));
    this.ambBus.connect(this.master);
    this.sfxBus.connect(this.master);
    this.cueBus = ctx.createGain();
    this.cueBus.connect(this.master);
    setLineAudioOutput(this.cueBus);
    setCueSampler((cue) => this.playCue(cue));

    this.unsubscribe = onSound((e) => this.handleEvent(e));
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  // ---------- 外部接口 ----------

  setPayload(payload: SoundscapePublicPayload | null): void {
    // 曲目换了：旧的音乐与环境音全部重建
    for (const u of this.musicUnsubs) u();
    this.musicUnsubs = [];
    for (const v of this.music.values()) v.dispose();
    for (const v of this.ambience.values()) v.dispose();
    this.music.clear();
    this.ambience.clear();
    this.buffers.clear();
    this.cueBuffers.clear();
    this.payload = payload;
    this.preloadCues();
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
    setCueSampler(null);
    setMeterReader(null);
    for (const v of this.music.values()) v.dispose();
    for (const v of this.ambience.values()) v.dispose();
    this.master.disconnect();
  }

  /**
   * 把背景音乐频谱按对数频段压成 out.length 段（0–1）。
   * 只取约 60 Hz–8 kHz，低频段权重略低，免得底鼓把整排都顶满。
   */
  private readMeter(out: Float32Array): boolean {
    if (!this.running || !this.nowPlaying || this.ctx.state !== 'running') return false;
    this.analyser.getByteFrequencyData(this.spectrum);
    const bins = this.spectrum.length;
    const nyquist = this.ctx.sampleRate / 2;
    const lo = Math.log(60);
    const hi = Math.log(8000);
    const n = out.length;
    for (let i = 0; i < n; i++) {
      const f0 = Math.exp(lo + ((hi - lo) * i) / n);
      const f1 = Math.exp(lo + ((hi - lo) * (i + 1)) / n);
      const b0 = Math.max(1, Math.floor((f0 / nyquist) * bins));
      const b1 = Math.min(bins, Math.max(b0 + 1, Math.ceil((f1 / nyquist) * bins)));
      let sum = 0;
      for (let b = b0; b < b1; b++) sum += this.spectrum[b];
      const v = sum / (b1 - b0) / 255;
      // 高频能量天然小，往上补一点；整体做个柔和的压缩
      const tilt = 0.85 + (0.5 * i) / Math.max(1, n - 1);
      out[i] = Math.min(1, Math.pow(v * tilt, 1.6) * 1.3);
    }
    return true;
  }

  // ---------- 内部 ----------

  /**
   * 桌面端切到别的标签页时音乐继续放（和音乐播放器一样）；
   * 手机切到后台时才暂停，免得锁屏 / 切应用后还在响。
   */
  private readonly pauseWhenHidden =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  private get running(): boolean {
    return this.active && !(this.hidden && this.pauseWhenHidden);
  }

  /**
   * 在用户点击 / 按键的同一调用栈里调用：恢复 AudioContext 并重试被自动播放策略挡下的 play()。
   * Safari 只认手势里的 play()，Chrome 回访时也要先有一次点击。
   */
  kick(): void {
    if (!this.running) return;
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => undefined);
    for (const v of this.music.values()) v.resume();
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
      this.sfxBus.gain.setTargetAtTime(0, now, 0.3);
      this.cueBus.gain.setTargetAtTime(this.mix.cues, now, 0.3);
      this.setNowPlaying(null);
      return;
    }

    this.musicBus.gain.setTargetAtTime(this.mix.music * (p?.musicVolume ?? 0.55), now, 0.25);
    this.ambBus.gain.setTargetAtTime(this.mix.ambience * (p?.ambienceVolume ?? 0.6), now, 0.25);
    this.sfxBus.gain.setTargetAtTime(this.mix.ambience * (p?.sfxVolume ?? 0.7), now, 0.25);
    const cuesOn = p?.cuesEnabled ?? true;
    this.cueBus.gain.setTargetAtTime(cuesOn ? this.mix.cues * (p?.cueVolume ?? 0.7) : 0, now, 0.05);

    const weights = slotWeights(this.scene.hour);
    const raining = this.scene.weather === 'rain';

    // ----- 音乐（#95：每个时段一个小歌单）-----
    const levels = new Map<SkySlotId, number>();
    for (const id of Object.keys(weights) as SkySlotId[]) {
      const w = weights[id];
      if (w <= 0) continue;
      // 某时段没有曲子时，借用气质最接近的时段
      const pick = MUSIC_FALLBACK[id].find((s) => this.playlist(s).length > 0);
      if (pick) levels.set(pick, (levels.get(pick) ?? 0) + w);
    }
    let dominant: SkySlotId | null = null;
    let best = 0;
    for (const [id, w] of levels) {
      if (w > best) {
        best = w;
        dominant = id;
      }
    }
    this.dominant = dominant;
    const duck = raining ? 0.8 : 1;
    for (const id of ['dawn', 'noon', 'dusk', 'night'] as const) {
      const list = this.playlist(id);
      const level = (levels.get(id) ?? 0) * duck;
      let player = this.music.get(id);
      if (!player && list.length > 0 && level > SILENT && running) {
        player = new PlaylistPlayer(ctx, list, this.musicBus);
        this.music.set(id, player);
        this.musicUnsubs.push(player.onTrackChange(() => this.refreshNowPlaying()));
      }
      player?.setLevel(level, running);
    }
    this.refreshNowPlaying();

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

  private dominant: SkySlotId | null = null;

  private playlist(id: SkySlotId): SoundscapePublicTrack[] {
    return this.payload?.playlists?.[id] ?? [];
  }

  private refreshNowPlaying(): void {
    const id = this.dominant;
    const t = id ? this.music.get(id)?.nowTrack : undefined;
    this.setNowPlaying(id && t ? { period: id, credit: this.payload?.musicCredit ?? '' } : null);
  }

  private setNowPlaying(next: NowPlaying | null): void {
    const prev = this.nowPlaying;
    if (prev?.period === next?.period && prev?.credit === next?.credit) return;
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

  /** 提示音录音很短，载入音景时就预先解码，点击时才能零延迟 */
  private preloadCues(): void {
    const p = this.payload;
    if (!p || !p.enabled) return;
    for (const cue of CUE_IDS) {
      const track = p.tracks[`cue-${cue}`];
      if (!track) continue;
      void this.loadBuffer(track.src).then((buffer) => {
        if (buffer && this.payload === p) this.cueBuffers.set(cue, buffer);
      });
    }
  }

  private playCue(cue: CueId): boolean {
    const p = this.payload;
    if (!p || !p.enabled) return false;
    const track = p.tracks[`cue-${cue}`];
    const buffer = this.cueBuffers.get(cue);
    if (!track || !buffer) return false;
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.value = track.gain;
    src.connect(g);
    g.connect(this.cueBus);
    src.onended = () => g.disconnect();
    src.start();
    return true;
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
