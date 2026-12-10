import { Moon, Radio, Sun } from 'lucide-react';
import { formatHourDisplay, interpolateSky } from '../../lib/skyClock';

interface TimeDialProps {
  hour: number;
  isLive: boolean;
  onChange: (hour: number) => void;
  onLive: () => void;
  compact?: boolean;
}

const PREVIEW_HOURS = [0, 4, 7, 10, 14, 17, 19];

export function TimeDial({
  hour,
  isLive,
  onChange,
  onLive,
  compact = false,
}: TimeDialProps) {
  const sky = interpolateSky(hour);
  const isNight = hour >= 19 || hour < 5.5;
  const pct = Math.min(Math.max((hour / 24) * 100, 0), 100);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono-tech text-xs font-bold text-slate-800">
            {formatHourDisplay(hour)}
          </span>
          <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
            {sky.phaseZh} · {sky.phaseEn}
          </span>
        </div>

        <button
          type="button"
          onClick={onLive}
          className={`font-mono-tech inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold transition-colors ${
            isLive
              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
              : 'bg-sky-500 text-white shadow-xs hover:bg-sky-600'
          }`}
        >
          <Radio className="h-3 w-3" />
          <span>{isLive ? 'LIVE 实时' : '回到实时'}</span>
        </button>
      </div>

      {/* Custom Track + 7-Segment Sky Color Strip */}
      <div className="relative pt-1 pb-2">
        <div className="relative flex h-6 items-center">
          {/* Background 7-segment gradient preview bar */}
          <div className="grid h-2.5 w-full grid-cols-7 overflow-hidden rounded-full border border-slate-200">
            {PREVIEW_HOURS.map((sampleH) => {
              const seg = interpolateSky(sampleH);
              return (
                <span
                  key={sampleH}
                  style={{
                    background: `linear-gradient(180deg, ${seg.top} 0%, ${seg.horizon} 100%)`,
                  }}
                />
              );
            })}
          </div>

          {/* Native Accessible Range Input overlaid cleanly */}
          <input
            type="range"
            min={0}
            max={24}
            step={0.5}
            value={hour}
            onChange={(e) => onChange(Number(e.target.value))}
            aria-label="拨动晴空线观测时刻"
            className="absolute inset-0 z-20 h-full w-full cursor-pointer opacity-0"
          />

          {/* Sun / Moon Visual Thumb */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 z-10 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-sky-500 bg-white shadow-sm"
            style={{ left: `${pct}%` }}
          >
            {isNight ? (
              <Moon className="h-3.5 w-3.5 text-indigo-500" />
            ) : (
              <Sun className="h-3.5 w-3.5 text-amber-500" />
            )}
          </div>
        </div>

        {/* Scale Ticks every 3 hours */}
        {!compact ? (
          <div className="font-mono-tech mt-1 flex justify-between text-[9px] text-slate-400">
            {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((tick) => (
              <span key={tick}>{String(tick).padStart(2, '0')}</span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
