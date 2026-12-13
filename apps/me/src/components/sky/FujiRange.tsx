import { useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Weather } from '../../lib/skyClock';
import { resolveSlotBlend } from './skyPlates';

/**
 * 远景：富士山与层叠远山（Gemini 生成，白底抠成透明、裁到富士山与后面几层山脊，见 public/images/sky/fuji-range.webp）。
 *
 * 插画只画中性的白天光，时段颜色、远近雾化在这里调：
 * 底图走 CSS filter（亮度 / 饱和度），再盖一层用同一张图做遮罩的乘色层，
 * 清晨偏粉、黄昏粉橙、夜里压成深蓝剪影（保持通透，不落入暗黑）。
 * 滚动时整条山脊缓慢下沉，形成视差；减弱动效时不做视差。
 */

const SRC = '/images/sky/fuji-range.webp';
/** 插画宽高比（2400×423） */
const ASPECT = 2400 / 423;
/** 富士山在插画中的水平位置，窄屏裁切时以它为中心 */
const FOCUS_X = '63%';

/**
 * 整体调校：插画本身的“远近感”都在这里做，换图时只改这一组数。
 * - contrast / saturate：底图对比度与饱和度
 * - hazeTop / hazeBottom：空气雾化强度（山脊处 → 底部），用各时段的雾色覆盖
 * - alpha：整层不透明度
 */
export const FUJI_TUNING = {
  contrast: 0.95,
  saturate: 0.78,
  hazeTop: 0.32,
  hazeBottom: 0.6,
  alpha: 1,
};

interface FujiGrade {
  /** 底图亮度 */
  bright: number;
  /** 底图饱和度 */
  sat: number;
  /** 乘色 */
  tint: [number, number, number];
  /** 乘色强度 */
  tintAmt: number;
  /** 整体不透明度（越远越淡） */
  alpha: number;
  /** 雪顶受光色（screen 叠加，让富士山成为远景焦点） */
  glow: [number, number, number];
  glowAmt: number;
  /** 空气雾色（与该时段天空地平线一致） */
  haze: [number, number, number];
}

// 顺序与 SKY_SLOTS 一致：晨 / 午 / 薄暮 / 夜
const GRADES: FujiGrade[] = [
  {
    bright: 1.0,
    sat: 0.95,
    tint: [246, 206, 218],
    tintAmt: 0.5,
    alpha: 1,
    glow: [255, 214, 226],
    glowAmt: 0.55,
    haze: [236, 214, 226],
  },
  {
    bright: 1.03,
    sat: 1.05,
    tint: [255, 255, 255],
    tintAmt: 0,
    alpha: 1,
    glow: [255, 255, 255],
    glowAmt: 0.3,
    haze: [214, 232, 248],
  },
  {
    bright: 1.0,
    sat: 1.0,
    tint: [244, 176, 156],
    tintAmt: 0.48,
    alpha: 1,
    glow: [255, 196, 170],
    glowAmt: 0.75,
    haze: [244, 200, 184],
  },
  {
    bright: 0.76,
    sat: 0.85,
    tint: [58, 78, 140],
    tintAmt: 0.82,
    alpha: 0.9,
    glow: [150, 176, 230],
    glowAmt: 0.6,
    haze: [52, 76, 138],
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function gradeAt(hour: number): FujiGrade {
  const { a, b, mix } = resolveSlotBlend(hour);
  const A = GRADES[a];
  const B = GRADES[b];
  return {
    bright: lerp(A.bright, B.bright, mix),
    sat: lerp(A.sat, B.sat, mix),
    tint: [
      lerp(A.tint[0], B.tint[0], mix),
      lerp(A.tint[1], B.tint[1], mix),
      lerp(A.tint[2], B.tint[2], mix),
    ],
    tintAmt: lerp(A.tintAmt, B.tintAmt, mix),
    alpha: lerp(A.alpha, B.alpha, mix),
    glow: [
      lerp(A.glow[0], B.glow[0], mix),
      lerp(A.glow[1], B.glow[1], mix),
      lerp(A.glow[2], B.glow[2], mix),
    ],
    glowAmt: lerp(A.glowAmt, B.glowAmt, mix),
    haze: [
      lerp(A.haze[0], B.haze[0], mix),
      lerp(A.haze[1], B.haze[1], mix),
      lerp(A.haze[2], B.haze[2], mix),
    ],
  };
}

const PLATE: CSSProperties = {
  position: 'absolute',
  inset: 0,
  backgroundImage: `url(${SRC})`,
  backgroundSize: 'cover',
  backgroundPosition: `${FOCUS_X} top`,
  backgroundRepeat: 'no-repeat',
};

const MASK: CSSProperties = {
  position: 'absolute',
  inset: 0,
  maskImage: `url(${SRC})`,
  maskSize: 'cover',
  maskPosition: `${FOCUS_X} top`,
  maskRepeat: 'no-repeat',
  WebkitMaskImage: `url(${SRC})`,
  WebkitMaskSize: 'cover',
  WebkitMaskPosition: `${FOCUS_X} top`,
  WebkitMaskRepeat: 'no-repeat',
};

export function FujiRange({ hour, weather }: { hour: number; weather: Weather }) {
  const reduced = useReducedMotion();
  const layerRef = useRef<HTMLDivElement | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => alive && setLoaded(true);
    img.src = SRC;
    return () => {
      alive = false;
    };
  }, []);

  // 滚动视差：山脊随页面下滚缓慢下沉
  useEffect(() => {
    const el = layerRef.current;
    if (!el) return;
    if (reduced) {
      el.style.transform = '';
      return;
    }
    let raf = 0;
    const apply = () => {
      raf = 0;
      const y = Math.min(window.scrollY * 0.18, el.offsetHeight * 0.45);
      el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [reduced]);

  const g = gradeAt(hour);
  // 雨天空气更浑：更淡、更灰；雪天更白；雾天远山几乎隐去，只剩轮廓
  const rain = weather === 'rain';
  const snow = weather === 'snow';
  const fog = weather === 'fog';
  const T = FUJI_TUNING;
  const sat = g.sat * T.saturate * (rain ? 0.7 : snow ? 0.75 : fog ? 0.6 : 1);
  const alpha = g.alpha * T.alpha * (rain ? 0.8 : fog ? 0.5 : 1);
  const hazeTop = Math.min(1, T.hazeTop + (rain ? 0.2 : snow ? 0.15 : fog ? 0.35 : 0));
  const hazeBottom = Math.min(1, T.hazeBottom + (rain ? 0.25 : snow ? 0.2 : fog ? 0.45 : 0));
  const [h0, h1, h2] = g.haze.map((v) => Math.round(v));
  const [r, gr, b] = g.tint.map((v) => Math.round(v));
  const [gr0, gr1, gr2] = g.glow.map((v) => Math.round(v));

  return (
    <div
      ref={layerRef}
      className="absolute inset-x-0 bottom-0 will-change-transform"
      style={{
        height: `max(${(100 / ASPECT).toFixed(2)}vw, 26vh)`,
        // 雪顶光晕按层高（cqh）定位，宽屏 / 窄屏裁切时都贴着山顶
        containerType: 'size',
        opacity: loaded ? alpha : 0,
        transition: 'opacity 900ms ease',
      }}
    >
      <div
        style={{
          ...PLATE,
          filter: `brightness(${g.bright.toFixed(3)}) contrast(${T.contrast}) saturate(${sat.toFixed(3)})`,
        }}
      />
      {g.tintAmt > 0.01 ? (
        <div
          style={{
            ...MASK,
            mixBlendMode: 'multiply',
            backgroundColor: `rgb(${r}, ${gr}, ${b})`,
            opacity: g.tintAmt,
          }}
        />
      ) : null}
      {hazeTop > 0.01 || hazeBottom > 0.01 ? (
        <div
          style={{
            ...MASK,
            backgroundImage: `linear-gradient(180deg, rgba(${h0}, ${h1}, ${h2}, ${hazeTop}) 0%, rgba(${h0}, ${h1}, ${h2}, ${hazeBottom}) 100%)`,
          }}
        />
      ) : null}
      <div
        style={{
          ...MASK,
          mixBlendMode: 'screen',
          backgroundImage: `radial-gradient(ellipse 42cqh 16cqh at ${FOCUS_X} 9cqh, rgb(${gr0}, ${gr1}, ${gr2}) 0%, rgba(${gr0}, ${gr1}, ${gr2}, 0.35) 45%, transparent 100%)`,
          opacity: g.glowAmt * (rain || fog ? 0.5 : 1),
        }}
      />
    </div>
  );
}
