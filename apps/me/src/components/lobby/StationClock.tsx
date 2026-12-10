import { useReducedMotion } from 'framer-motion';
import { useEffect, useRef } from 'react';

/**
 * 站台立柱钟：拉丝金属表圈、微凸玻璃反光、白色表盘与条形刻度，
 * 锥形时针 / 分针带投影，红色秒针平滑扫秒（减少动效时改为逐秒跳动）。
 */

function polygonHand(length: number, tail: number, baseW: number, tipW: number): string {
  return [
    `${100 - baseW / 2},${100 + tail}`,
    `${100 - tipW / 2},${100 - length}`,
    `${100 + tipW / 2},${100 - length}`,
    `${100 + baseW / 2},${100 + tail}`,
  ].join(' ');
}

export function StationClock({ size = 220 }: { size?: number }) {
  const reduced = useReducedMotion();
  const hourRef = useRef<SVGGElement | null>(null);
  const minRef = useRef<SVGGElement | null>(null);
  const secRef = useRef<SVGGElement | null>(null);

  useEffect(() => {
    let raf = 0;
    let timer = 0;
    const paint = () => {
      const now = new Date();
      const ms = now.getMilliseconds();
      const s = now.getSeconds() + (reduced ? 0 : ms / 1000);
      const m = now.getMinutes() + s / 60;
      const h = (now.getHours() % 12) + m / 60;
      hourRef.current?.setAttribute('transform', `rotate(${h * 30} 100 100)`);
      minRef.current?.setAttribute('transform', `rotate(${m * 6} 100 100)`);
      secRef.current?.setAttribute('transform', `rotate(${s * 6} 100 100)`);
    };
    const loop = () => {
      paint();
      raf = requestAnimationFrame(loop);
    };
    if (reduced) {
      paint();
      timer = window.setInterval(paint, 1000);
    } else {
      loop();
    }
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(timer);
    };
  }, [reduced]);

  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      aria-hidden="true"
      className="block drop-shadow-[0_14px_22px_rgba(15,40,80,0.28)]"
    >
      <defs>
        <linearGradient id="sc-bezel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.28" stopColor="#CBD5E1" />
          <stop offset="0.5" stopColor="#F1F5F9" />
          <stop offset="0.72" stopColor="#94A3B8" />
          <stop offset="1" stopColor="#E2E8F0" />
        </linearGradient>
        <linearGradient id="sc-bezel-in" x1="1" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.5" stopColor="#B8C4D2" />
          <stop offset="1" stopColor="#7C8BA0" />
        </linearGradient>
        <radialGradient id="sc-face" cx="0.5" cy="0.45" r="0.6">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.8" stopColor="#F7F9FC" />
          <stop offset="1" stopColor="#E3E9F1" />
        </radialGradient>
        <linearGradient id="sc-glass" x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.75" />
          <stop offset="0.45" stopColor="#FFFFFF" stopOpacity="0.08" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <filter id="sc-hand-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="1.6" dy="2.4" stdDeviation="1.4" floodColor="#0F172A" floodOpacity="0.28" />
        </filter>
      </defs>

      {/* 表圈 */}
      <circle cx="100" cy="100" r="97" fill="url(#sc-bezel)" />
      <circle cx="100" cy="100" r="89" fill="url(#sc-bezel-in)" />
      <circle cx="100" cy="100" r="86" fill="url(#sc-face)" />
      <circle cx="100" cy="100" r="86" fill="none" stroke="#0F172A" strokeOpacity="0.12" strokeWidth="2" />

      {/* 刻度 */}
      {Array.from({ length: 60 }, (_, i) => {
        const major = i % 5 === 0;
        return (
          <rect
            key={i}
            x={major ? 98.2 : 99.4}
            y={major ? 19 : 19}
            width={major ? 3.6 : 1.2}
            height={major ? 13 : 5}
            rx={major ? 0.6 : 0.3}
            fill="#111827"
            transform={`rotate(${i * 6} 100 100)`}
          />
        );
      })}

      {/* 铭牌 */}
      <text x="100" y="66" textAnchor="middle" fontSize="7" fontWeight={700} letterSpacing="2.2" fill="#0EA5E9" fontFamily="Plus Jakarta Sans, sans-serif">
        SEIKŪ LINE
      </text>
      <text x="100" y="140" textAnchor="middle" fontSize="5.6" letterSpacing="1.6" fill="#64748B" fontFamily="JetBrains Mono, monospace">
        VK00 · 晴空
      </text>

      {/* 时针 / 分针 */}
      <g ref={hourRef} filter="url(#sc-hand-shadow)">
        <polygon points={polygonHand(46, 12, 7.2, 4.6)} fill="#111827" />
      </g>
      <g ref={minRef} filter="url(#sc-hand-shadow)">
        <polygon points={polygonHand(70, 14, 5.6, 3)} fill="#111827" />
      </g>

      {/* 秒针：红色细针 + 圆盘 + 配重 */}
      <g ref={secRef} filter="url(#sc-hand-shadow)">
        <rect x="99.3" y="34" width="1.4" height="88" rx="0.7" fill="#E11D48" />
        <circle cx="100" cy="40" r="5" fill="#E11D48" />
        <rect x="98.2" y="110" width="3.6" height="14" rx="1.6" fill="#E11D48" />
      </g>

      {/* 中心轴 */}
      <circle cx="100" cy="100" r="4.4" fill="#111827" />
      <circle cx="100" cy="100" r="2" fill="#E11D48" />
      <circle cx="100" cy="100" r="0.8" fill="#FFFFFF" />

      {/* 玻璃反光 */}
      <path d="M30 78 A72 72 0 0 1 150 38 A90 90 0 0 0 36 96 Z" fill="url(#sc-glass)" />
      <circle cx="100" cy="100" r="86" fill="none" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="0.8" />
    </svg>
  );
}
