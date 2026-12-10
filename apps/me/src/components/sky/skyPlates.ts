import { wrapHour } from '../../lib/skyClock';

/**
 * 天空底图（插画 plate）配置。
 *
 * 每个时段一张手绘天空插画，着色器在相邻两张之间按时刻交叉淡化，
 * 再叠加调色（grade）、云层流动、光束、星光与流星。
 *
 * 四张插画为 Gemini 生成（晨 / 午 / 薄暮 / 夜，2560×1440 WebP），
 * grade 用来做细微的曝光与色彩统一。
 */

export type SkySlotId = 'dawn' | 'noon' | 'dusk' | 'night';

export interface SkyGrade {
  /** 乘色（白平衡 / 曝光） */
  mul: [number, number, number];
  /** 加色（抬黑位 / 染色） */
  add: [number, number, number];
  /** 饱和度倍率 */
  sat: number;
  /** 高光到阴影的分离染色：阴影色 */
  shadow: [number, number, number];
}

export interface SkySlot {
  id: SkySlotId;
  /** 该底图“最纯”的时刻 */
  anchor: number;
  src: string;
  /** 插画至少覆盖视口高度的比例（宽幅占位图 < 1，正式 16:9 插画用 1） */
  cover: number;
  /** 光源在插画中的位置（0–1，原点左上），用于丁达尔光束 */
  light: [number, number];
  lightColor: [number, number, number];
  /** 光束强度 */
  rays: number;
  /** 夜色权重（星光 / 流星） */
  night: number;
  grade: SkyGrade;
}

export const SKY_SLOTS: SkySlot[] = [
  {
    id: 'dawn',
    anchor: 6.8,
    src: '/images/sky/plate-dawn.webp',
    cover: 1,
    light: [0.97, 0.42],
    lightColor: [1.0, 0.9, 0.74],
    rays: 0.5,
    night: 0.0,
    grade: {
      mul: [1.0, 1.0, 1.0],
      add: [0.0, 0.0, 0.0],
      sat: 1.0,
      shadow: [0.62, 0.62, 0.62],
    },
  },
  {
    id: 'noon',
    anchor: 12.5,
    src: '/images/sky/plate-noon.webp',
    cover: 1,
    light: [0.85, 0.0],
    lightColor: [1.0, 0.97, 0.9],
    rays: 0.45,
    night: 0.0,
    grade: {
      mul: [1.0, 1.0, 1.0],
      add: [0.0, 0.0, 0.0],
      sat: 1.0,
      shadow: [0.62, 0.62, 0.62],
    },
  },
  {
    id: 'dusk',
    anchor: 18.6,
    src: '/images/sky/plate-dusk.webp',
    cover: 1,
    light: [0.97, 0.45],
    lightColor: [1.0, 0.78, 0.6],
    rays: 0.5,
    night: 0.12,
    grade: {
      mul: [1.0, 1.0, 1.0],
      add: [0.0, 0.0, 0.0],
      sat: 1.0,
      shadow: [0.62, 0.62, 0.62],
    },
  },
  {
    id: 'night',
    anchor: 23.5,
    src: '/images/sky/plate-night.webp',
    cover: 1,
    light: [0.74, 0.14],
    lightColor: [0.8, 0.88, 1.0],
    rays: 0.16,
    night: 1.0,
    grade: {
      // 稍微提亮，保持“通透的夜”，不落入暗黑
      mul: [1.08, 1.1, 1.12],
      add: [0.035, 0.045, 0.07],
      sat: 0.95,
      shadow: [0.7, 0.75, 0.9],
    },
  },
];

/** 一天中的过渡窗口（小时）：两个 anchor 之间只在靠近中点的这段时间内交叉淡化 */
const BLEND_WINDOW = 2.2;

export interface SlotBlend {
  a: number;
  b: number;
  mix: number;
}

function smooth(t: number): number {
  const c = Math.min(Math.max(t, 0), 1);
  return c * c * (3 - 2 * c);
}

/**
 * 根据时刻得到相邻两张底图及混合比例。
 * 夜 (23.5) → 晨 (6.8) 跨越午夜，用 +24 展开计算。
 */
export function resolveSlotBlend(hour: number): SlotBlend {
  const h = wrapHour(hour);
  const n = SKY_SLOTS.length;
  for (let i = 0; i < n; i++) {
    const a = SKY_SLOTS[i];
    const b = SKY_SLOTS[(i + 1) % n];
    let start = a.anchor;
    let end = b.anchor;
    if (end <= start) end += 24;
    let x = h;
    if (x < start) x += 24;
    if (x >= start && x < end) {
      const mid = (start + end) / 2;
      const t = (x - (mid - BLEND_WINDOW / 2)) / BLEND_WINDOW;
      return { a: i, b: (i + 1) % n, mix: smooth(t) };
    }
  }
  return { a: 1, b: 1, mix: 0 };
}
