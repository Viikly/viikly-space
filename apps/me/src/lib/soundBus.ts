/**
 * 声音事件总线（#91）：动画组件只管“发生了什么”，懒加载的音景引擎订阅后决定怎么发声。
 * 没开声音时没有订阅者，emit 只是一次空循环。
 */

export type SoundEvent =
  | {
      type: 'train-pass';
      /** 动画总时长（s），列车从 fromX 线性移到 toX */
      duration: number;
      /** 车头左缘的起止位置（px，视口坐标） */
      fromX: number;
      toX: number;
      /** 车长（px） */
      length: number;
      /** 各轮轴相对车头左缘的位置（px），用来让“咔嗒”声与画面同步 */
      axles: number[];
      /** 听者位置（px），通常是视口中线 */
      listenerX: number;
      /** 视口宽度（px） */
      viewport: number;
      /** 0–1：高架在视口里时为 1，滚走后变小 */
      presence: number;
    }
  | {
      type: 'train-transit';
      /** 换站列车穿屏的总时长（s） */
      duration: number;
    };

type Listener = (event: SoundEvent) => void;

const listeners = new Set<Listener>();

export function emitSound(event: SoundEvent): void {
  for (const listener of listeners) listener(event);
}

export function onSound(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// ===== 混音偏好（记在本机）=====

export interface SoundMix {
  /** 总音量 */
  master: number;
  /** 背景音乐 */
  music: number;
  /** 环境音与列车 */
  ambience: number;
}

const MIX_KEY = 'viikly_me_mix';
export const DEFAULT_MIX: SoundMix = { master: 0.7, music: 0.8, ambience: 0.8 };

const clamp01 = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;

export function readSoundMix(): SoundMix {
  if (typeof window === 'undefined') return DEFAULT_MIX;
  try {
    const raw = JSON.parse(window.localStorage.getItem(MIX_KEY) || 'null') as Partial<SoundMix> | null;
    if (!raw) return DEFAULT_MIX;
    return {
      master: clamp01(raw.master, DEFAULT_MIX.master),
      music: clamp01(raw.music, DEFAULT_MIX.music),
      ambience: clamp01(raw.ambience, DEFAULT_MIX.ambience),
    };
  } catch {
    return DEFAULT_MIX;
  }
}

export function persistSoundMix(mix: SoundMix): void {
  try {
    window.localStorage.setItem(MIX_KEY, JSON.stringify(mix));
  } catch {
    // ignore storage errors
  }
}
