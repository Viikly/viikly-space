import { motion } from 'framer-motion';
import { ArrowLeftRight, Sun, Sunrise, Sunset } from 'lucide-react';
import { useEffect, useState } from 'react';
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

export function DualClockCapsule({ skyTheme }: DualClockCapsuleProps) {
  const [now, setNow] = useState(() => new Date());
  const [showCompare, setShowCompare] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const bjTime = formatTimeInZone(now, 'Asia/Shanghai');
  const localTime = formatTimeInZone(now);
  const localUtc = getLocalUtcLabel(now);
  const dotStyle = THEME_ACCENT_DOT[skyTheme];

  return (
    <button
      type="button"
      onClick={() => setShowCompare((prev) => !prev)}
      aria-pressed={showCompare}
      title={showCompare ? '点击切换回北京时间单显' : '点击对比访客本地时区'}
      className="font-mono-tech group inline-flex min-h-[34px] items-center gap-2 rounded-full border border-white/85 bg-white/78 px-3.5 py-1.5 text-xs text-sky-950/85 shadow-xs backdrop-blur-md transition-colors hover:border-sky-200 hover:bg-white/92"
    >
      <span className="relative flex h-2 w-2 shrink-0">
        <span
          className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${dotStyle.ping}`}
        />
        <span className={`relative inline-flex h-2 w-2 rounded-full ${dotStyle.dot}`} />
      </span>

      {showCompare ? (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span className="text-sky-700">BJ {bjTime}</span>
          <span className="text-slate-300">/</span>
          <span className="text-slate-700">
            {localUtc} {localTime}
          </span>
        </span>
      ) : (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span>UTC+8 · {bjTime}</span>
        </span>
      )}

      <ArrowLeftRight className="h-3 w-3 shrink-0 text-sky-500/75 transition-transform group-hover:scale-110" />
    </button>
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
      className="inline-flex items-center gap-0.5 rounded-full border border-white/85 bg-white/72 p-1 shadow-xs backdrop-blur-md"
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
            className={`font-mono-tech relative inline-flex min-h-[28px] items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[10px] font-semibold tracking-wider transition-colors sm:px-3 ${
              isActive ? 'text-white' : 'text-sky-900/75 hover:text-sky-950'
            }`}
          >
            {isActive ? (
              <motion.span
                layoutId="sky-theme-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className={`absolute inset-0 rounded-full shadow-xs ${
                  id === 'sunset'
                    ? 'bg-gradient-to-r from-amber-500 to-rose-400'
                    : id === 'morning'
                      ? 'bg-gradient-to-r from-cyan-500 to-sky-400'
                      : 'bg-sky-500'
                }`}
              />
            ) : null}
            <Icon className="relative z-10 h-3 w-3 shrink-0" />
            <span className="relative z-10 hidden sm:inline">{label}</span>
            <span className="relative z-10 sm:hidden">{zhLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
