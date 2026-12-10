import { Clock, CloudRain, Compass, Sparkles, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { interpolateSky, WEATHER_OPTIONS, type Weather } from '../../lib/skyClock';
import { TimeDial } from '../line/TimeDial';

interface TodayOperationsProps {
  hour: number;
  isLive: boolean;
  onChangeHour: (hour: number) => void;
  onRestoreLive: () => void;
  weather: Weather;
  onSelectWeather: (weather: Weather) => void;
}

function formatZoneShort(date: Date, timeZone: string): string {
  try {
    return date.toLocaleTimeString('en-GB', {
      timeZone,
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '--:--';
  }
}

export function TodayOperations({
  hour,
  isLive,
  onChangeHour,
  onRestoreLive,
  weather,
  onSelectWeather,
}: TodayOperationsProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const sky = interpolateSky(hour);

  return (
    <div className="line-panel-wrap flex h-full flex-col">
      <div className="line-panel flex flex-1 flex-col justify-between rounded-2xl p-4 sm:p-5">
        <div>
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-sky-600" />
              <span className="font-mono-tech text-xs font-bold tracking-wider text-slate-900">
                本日の運行 · 今日运行
              </span>
            </div>

            {/* Miniature Live Sky Swatch Strip */}
            <div className="flex items-center gap-2">
              <span
                className="h-4 w-12 rounded-md border border-slate-200 shadow-2xs"
                style={{
                  background: `linear-gradient(180deg, ${sky.top} 0%, ${sky.mid} 55%, ${sky.horizon} 100%)`,
                }}
              />
              <span className="text-xs font-semibold text-sky-700">{sky.phaseZh}</span>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-slate-100 bg-slate-50/75 px-3 py-2">
              <p className="font-mono-tech text-[10px] text-slate-400">DE / CN 双时区</p>
              <p className="font-mono-tech mt-0.5 flex items-center gap-1 font-bold text-slate-800">
                <Clock className="h-3 w-3 text-sky-600" />
                <span>
                  {formatZoneShort(now, 'Europe/Berlin')} · {formatZoneShort(now, 'Asia/Shanghai')}
                </span>
              </p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/75 px-3 py-2">
              <p className="font-mono-tech text-[10px] text-slate-400">日出 / 日落时刻</p>
              <p className="font-mono-tech mt-0.5 font-bold text-slate-800">
                06:00 ↑ / 19:00 ↓
              </p>
            </div>
          </div>

          {/* Quick Weather Selector */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {WEATHER_OPTIONS.map((wOpt) => {
              const selected = weather === wOpt.id;
              return (
                <button
                  key={wOpt.id}
                  type="button"
                  onClick={() => onSelectWeather(wOpt.id)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    selected
                      ? 'border-sky-500 bg-sky-500 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-sky-300'
                  }`}
                >
                  {wOpt.id === 'rain' ? (
                    <CloudRain className="h-3 w-3" />
                  ) : wOpt.id === 'petals' ? (
                    <Sparkles className="h-3 w-3" />
                  ) : (
                    <Sun className="h-3 w-3" />
                  )}
                  <span>{wOpt.zhLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mini TimeDial Linked to Global State */}
        <div className="mt-4 border-t border-slate-100 pt-3">
          <TimeDial
            hour={hour}
            isLive={isLive}
            onChange={onChangeHour}
            onLive={onRestoreLive}
            compact
          />
        </div>
      </div>
    </div>
  );
}
