import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeftRight, Clock, Sun, Sunrise, Sunset } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { SkyTheme } from './SkyWaterCanvas';

interface DualClockCapsuleProps {
  skyTheme: SkyTheme;
}

const THEME_ACCENT_DOT: Record<SkyTheme, { ping: string; dot: string }> = {
  morning: { ping: 'bg-teal-300', dot: 'bg-teal-400' },
  clear: { ping: 'bg-sky-400', dot: 'bg-sky-500' },
  sunset: { ping: 'bg-amber-400', dot: 'bg-amber-500' },
};

function formatTimeInZone(date: Date, timeZone?: string): string {
  return date.toLocaleTimeString('zh-CN', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    ...(timeZone ? { timeZone } : {}),
  });
}

function getLocalUtcLabel(date: Date): string {
  const offsetMin = -date.getTimezoneOffset();
  const sign = offsetMin >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMin);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m === 0 ? `UTC${sign}${h}` : `UTC${sign}${h}:${String(m).padStart(2, '0')}`;
}

function getBeijingOffsetDiffLabel(date: Date): string {
  // Beijing is UTC+8 (+480 min)
  const localOffsetMin = -date.getTimezoneOffset();
  const diffMin = localOffsetMin - 480;
  if (diffMin === 0) return '同属东八区';
  const sign = diffMin > 0 ? '+' : '-';
  const abs = Math.abs(diffMin);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m === 0 ? `时差 ${sign}${h}h` : `时差 ${sign}${h}h${m}m`;
}

export function DualClockCapsule({ skyTheme }: DualClockCapsuleProps) {
  const [now, setNow] = useState(() => new Date());
  const [showCompare, setShowCompare] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!showCompare) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowCompare(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowCompare(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showCompare]);

  const bjTime = formatTimeInZone(now, 'Asia/Shanghai');
  const localTime = formatTimeInZone(now);
  const localUtc = getLocalUtcLabel(now);
  const diffLabel = getBeijingOffsetDiffLabel(now);
  const dotStyle = THEME_ACCENT_DOT[skyTheme];

  return (
    <div ref={wrapperRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setShowCompare((prev) => !prev)}
        aria-expanded={showCompare}
        aria-controls="dual-timezone-panel"
        title={showCompare ? '收起双时区对比面板' : '点击展开双时区实时对比'}
        className={`font-mono-tech tabular-nums group inline-flex h-[34px] w-[162px] shrink-0 items-center justify-between gap-1.5 rounded-full border px-3 text-xs whitespace-nowrap shadow-xs backdrop-blur-md transition-colors sm:w-[172px] lg:w-[180px] lg:px-3.5 ${
          showCompare
            ? 'border-sky-300 bg-white/95 text-sky-950'
            : 'border-white/85 bg-white/78 text-sky-950/85 hover:border-sky-200 hover:bg-white/92'
        }`}
      >
        <span className="inline-flex items-center gap-2">
          <span className="relative flex h-2 w-2 shrink-0">
            <span
              className={`absolute inline-flex h-full w-full rounded-full motion-safe:animate-ping opacity-75 ${dotStyle.ping}`}
            />
            <span className={`relative inline-flex h-2 w-2 rounded-full ${dotStyle.dot}`} />
          </span>
          <span className="tabular-nums">UTC+8 · {bjTime}</span>
        </span>

        <ArrowLeftRight
          className={`h-3 w-3 shrink-0 text-sky-500/80 transition-transform duration-200 ${
            showCompare ? 'rotate-180 text-sky-600' : 'group-hover:scale-110'
          }`}
        />
      </button>

      <AnimatePresence>
        {showCompare ? (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            id="dual-timezone-panel"
            role="region"
            aria-label="双时区实时对比"
            className="absolute top-[calc(100%+10px)] right-0 z-50 w-64 rounded-2xl border border-white/95 bg-white/94 p-3.5 text-left shadow-[0_24px_48px_-16px_rgba(14,116,184,0.36)] backdrop-blur-xl"
          >
            <div className="flex items-center justify-between border-b border-sky-100/90 pb-2">
              <span className="font-mono-tech inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-sky-700">
                <Clock className="h-3 w-3" />
                <span>DUAL TIMEZONE</span>
              </span>
              <span className="font-mono-tech rounded-full border border-sky-200/80 bg-sky-50 px-2 py-0.5 text-[10px] font-medium text-sky-700">
                {diffLabel}
              </span>
            </div>

            <div className="mt-2.5 space-y-2">
              <div className="flex items-center justify-between rounded-xl bg-sky-50/75 px-3 py-2">
                <div>
                  <p className="text-[11px] font-semibold text-slate-700">北京时间</p>
                  <p className="font-mono-tech text-[10px] text-sky-600/85">Asia/Shanghai · UTC+8</p>
                </div>
                <span className="font-mono-tech tabular-nums text-sm font-bold text-sky-800">
                  {bjTime}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-white/90 px-3 py-2">
                <div>
                  <p className="text-[11px] font-semibold text-slate-700">访客本地</p>
                  <p className="font-mono-tech text-[10px] text-slate-400">Local · {localUtc}</p>
                </div>
                <span className="font-mono-tech tabular-nums text-sm font-bold text-slate-800">
                  {localTime}
                </span>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

interface SkyThemeSwitcherProps {
  value: SkyTheme;
  onChange: (theme: SkyTheme) => void;
}

const SKY_OPTIONS: Array<{
  id: SkyTheme;
  label: string;
  zhLabel: string;
  Icon: typeof Sun;
}> = [
  { id: 'morning', label: 'MORNING', zhLabel: '晨光', Icon: Sunrise },
  { id: 'clear', label: 'CLEAR SKY', zhLabel: '晴空', Icon: Sun },
  { id: 'sunset', label: 'SUNSET', zhLabel: '暮霞', Icon: Sunset },
];

export function SkyThemeSwitcher({ value, onChange }: SkyThemeSwitcherProps) {
  return (
    <div
      role="group"
      aria-label="时辰光影切换"
      className="inline-flex h-[34px] shrink-0 items-center gap-0.5 rounded-full border border-white/85 bg-white/75 px-1 shadow-xs backdrop-blur-md"
    >
      {SKY_OPTIONS.map(({ id, label, zhLabel, Icon }) => {
        const isActive = value === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={isActive}
            title={`切换至${zhLabel} (${label})`}
            className={`font-mono-tech relative inline-flex h-[26px] items-center gap-1.5 rounded-full px-2.5 text-[10px] font-semibold tracking-wider whitespace-nowrap transition-colors xl:px-3 ${
              isActive ? 'text-white' : 'text-sky-900/75 hover:text-sky-950'
            }`}
          >
            {isActive ? (
              <motion.span
                layoutId="sky-theme-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className={`absolute inset-0 rounded-full shadow-xs ${
                  // Deeper stops keep white 10px labels at WCAG AA (≥4.5:1)
                  id === 'sunset'
                    ? 'bg-gradient-to-r from-orange-700 to-rose-600'
                    : id === 'morning'
                      ? 'bg-gradient-to-r from-cyan-700 to-sky-700'
                      : 'bg-gradient-to-r from-sky-600 to-sky-700'
                }`}
              />
            ) : null}
            <Icon className="relative z-10 h-3 w-3 shrink-0" />
            <span className="relative z-10 hidden xl:inline">{label}</span>
            <span className="relative z-10 xl:hidden">{zhLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
