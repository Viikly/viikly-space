import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Clock,
  CloudRain,
  Compass,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { LINE, STATIONS } from '../../lib/lineConfig';
import type { ObservatoryDeck } from '../../lib/router';
import {
  buildPortalReturnUrl,
  interpolateSky,
  WEATHER_OPTIONS,
  type Weather,
} from '../../lib/skyClock';
import { SPRING_SNAPPY } from '../fui/MotionTokens';
import type { StampRecord } from '../../lib/stampRally';
import { StampBook } from './StampBook';
import { StationBadge } from './StationBadge';
import { TimeDial } from './TimeDial';

interface RouteMapOverlayProps {
  open: boolean;
  onClose: () => void;
  activeDeck: ObservatoryDeck;
  onSelectDeck: (deck: ObservatoryDeck) => void;
  hour: number;
  isLive: boolean;
  onChangeHour: (hour: number) => void;
  onRestoreLive: () => void;
  weather: Weather;
  onSelectWeather: (weather: Weather) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  showOpenSourceLinks: boolean;
  openSourceUrl?: string;
  /** 印章本（#33） */
  stamps: StampRecord;
  counts: {
    projects: number;
    notes: number;
    skills: number;
    timeline: number;
  };
}

function formatZoneClock(date: Date, timeZone: string): string {
  try {
    return date.toLocaleTimeString('en-GB', {
      timeZone,
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '--:--:--';
  }
}

export function RouteMapOverlay({
  open,
  onClose,
  activeDeck,
  onSelectDeck,
  hour,
  isLive,
  onChangeHour,
  onRestoreLive,
  weather,
  onSelectWeather,
  soundEnabled,
  onToggleSound,
  showOpenSourceLinks,
  openSourceUrl,
  stamps,
  counts,
}: RouteMapOverlayProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    if (!open) return;
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearInterval(timer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const sky = interpolateSky(hour);
  const weatherLabel =
    WEATHER_OPTIONS.find((item) => item.id === weather)?.zhLabel ?? '晴';

  const countLabels: Record<ObservatoryDeck, string> = {
    lobby: '始发档案',
    works: `${counts.projects} 件作品`,
    notes: `${counts.notes} 篇手记`,
    radar: `${counts.skills} 项技能`,
    guestbook: '駅ノート',
    log: `${counts.timeline} 段历程`,
  };

  // 干线从 x=210 铺到 x=790，按站点数均分
  const stationXs = STATIONS.map(
    (_, idx) => 210 + (580 * idx) / Math.max(STATIONS.length - 1, 1)
  );

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-slate-900/20 px-4 py-6 backdrop-blur-sm sm:px-6 sm:py-10"
        >
          <div className="line-panel-wrap mx-auto max-w-5xl" onClick={(e) => e.stopPropagation()}>
            <motion.div
              initial={{ opacity: 0, y: -14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              transition={SPRING_SNAPPY}
              role="dialog"
              aria-modal="true"
              aria-label="晴空线 全线车站路线图"
              className="line-panel overflow-hidden rounded-2xl p-5 sm:p-8"
            >
              {/* Poster Header */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div className="flex items-center gap-3">
                  <StationBadge number={LINE.code} size="md" />
                  <div>
                    <p className="font-mono-tech text-[11px] font-bold tracking-[0.2em] text-sky-600">
                      {LINE.en} · ROUTE DIAGRAM // 路线案内図
                    </p>
                    <h2 className="font-editorial text-2xl font-bold text-slate-900 sm:text-3xl">
                      {LINE.zh} 全线车站路线图
                    </h2>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭路线图"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:border-sky-400 hover:text-sky-700"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>

              {/* Upper Half: Large Poster SVG Railway Map */}
              <div className="mt-5 overflow-x-auto rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <svg
                  viewBox="0 0 1000 260"
                  className="min-w-[640px] w-full"
                  role="img"
                  aria-label={`晴空线 ${STATIONS[0].code} 至 ${STATIONS[STATIONS.length - 1].code} 车站与换乘路线图`}
                >
                  {/* Branch VS: Transfer to viikly.com stepping horizontally clear before diagonal */}
                  <path
                    d="M 210 120 L 130 120 L 84 196 L 36 196"
                    fill="none"
                    stroke="#64748B"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <a href={buildPortalReturnUrl(hour)}>
                    <circle cx="36" cy="196" r="8" fill="#FFFFFF" stroke="#64748B" strokeWidth="3.5" />
                    <text x="36" y="222" textAnchor="start" fontSize="12" fontWeight="700" fill="#475569">
                      VS 主站线 → viikly.com
                    </text>
                  </a>

                  {/* Branch OS: Open Source Line stepping horizontally clear before diagonal */}
                  {showOpenSourceLinks && openSourceUrl ? (
                    <>
                      <path
                        d="M 790 120 L 870 120 L 916 196 L 964 196"
                        fill="none"
                        stroke="#10B981"
                        strokeWidth="5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <a href={openSourceUrl} target="_blank" rel="noopener noreferrer">
                        <circle
                          cx="964"
                          cy="196"
                          r="8"
                          fill="#FFFFFF"
                          stroke="#10B981"
                          strokeWidth="3.5"
                        />
                        <text
                          x="964"
                          y="222"
                          textAnchor="end"
                          fontSize="12"
                          fontWeight="700"
                          fill="#059669"
                        >
                          开源线 → GitHub
                        </text>
                      </a>
                    </>
                  ) : null}

                  {/* Main Trunk Line（首站 → 终点） */}
                  <line
                    x1="210"
                    y1="120"
                    x2="790"
                    y2="120"
                    stroke={LINE.color}
                    strokeWidth="8"
                    strokeLinecap="round"
                  />

                  {/* Clickable Station Nodes */}
                  {STATIONS.map((st, idx) => {
                    const x = stationXs[idx];
                    const isCurrent = st.deck === activeDeck;

                    return (
                      <g
                        key={st.deck}
                        onClick={() => {
                          onSelectDeck(st.deck);
                          onClose();
                        }}
                        className="cursor-pointer"
                      >
                        {isCurrent ? (
                          <circle cx={x} cy="120" r="21" fill="rgba(14,165,233,0.18)" />
                        ) : null}
                        <circle
                          cx={x}
                          cy="120"
                          r={isCurrent ? 14 : 11}
                          fill={isCurrent ? '#0EA5E9' : '#FFFFFF'}
                          stroke={isCurrent ? '#0369A1' : '#0EA5E9'}
                          strokeWidth="4"
                        />

                        {/* Top Code */}
                        <text
                          x={x}
                          y="84"
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="700"
                          fontFamily="JetBrains Mono, monospace"
                          fill="#0369A1"
                        >
                          {st.code}
                        </text>
                        <text
                          x={x}
                          y="64"
                          textAnchor="middle"
                          fontSize="10"
                          fontFamily="sans-serif"
                          fill="#64748B"
                        >
                          {countLabels[st.deck]}
                        </text>

                        {/* Bottom Station Name & Kana */}
                        <text
                          x={x}
                          y="156"
                          textAnchor="middle"
                          fontSize="16"
                          fontWeight="800"
                          fill={isCurrent ? '#0369A1' : '#0F172A'}
                        >
                          {st.zh}
                        </text>
                        <text
                          x={x}
                          y="174"
                          textAnchor="middle"
                          fontSize="11"
                          fill="#64748B"
                        >
                          {st.kana} · {st.romaji}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Lower Half: Operations Info (Left) + TimeDial & Weather Controls (Right) */}
              <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Left: Operations Telemetry */}
                <div className="rounded-2xl border border-slate-200 bg-white/80 p-5 lg:col-span-5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <span className="font-mono-tech inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-sky-700">
                      <Compass className="h-3.5 w-3.5" />
                      <span>運行情報 · 运行情报</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      <span>平常运转中</span>
                    </span>
                  </div>

                  <dl className="mt-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-500">当前时段</dt>
                      <dd className="font-semibold text-slate-900">
                        {sky.phaseZh} · {sky.phaseEn}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-500">沿线天气</dt>
                      <dd className="font-semibold text-slate-900">{weatherLabel}</dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="flex items-center gap-1 text-slate-500">
                        <Clock className="h-3.5 w-3.5 text-sky-600" />
                        <span>DE / CN 双时区</span>
                      </dt>
                      <dd className="font-mono-tech font-semibold text-slate-800">
                        {formatZoneClock(now, 'Europe/Berlin')} / {formatZoneClock(now, 'Asia/Shanghai')}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-500">快捷键指南</dt>
                      <dd className="font-mono-tech text-[11px] text-slate-600">
                        1-{STATIONS.length} 切站 · ←→ 邻站 · M 路线图 · ⌘K
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Right: TimeDial + Weather + Sound + Portal Link */}
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white/80 p-5 lg:col-span-7">
                  <div>
                    <p className="font-mono-tech mb-2 text-[11px] font-bold tracking-wider text-slate-500">
                      SKY TIMETABLE // 晴空时刻表调节
                    </p>
                    <TimeDial
                      hour={hour}
                      isLive={isLive}
                      onChange={onChangeHour}
                      onLive={onRestoreLive}
                    />
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      {WEATHER_OPTIONS.map((wOpt) => {
                        const selected = weather === wOpt.id;
                        return (
                          <button
                            key={wOpt.id}
                            type="button"
                            onClick={() => onSelectWeather(wOpt.id)}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                              selected
                                ? 'border-sky-500 bg-sky-500 text-white shadow-2xs'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300'
                            }`}
                          >
                            {wOpt.id === 'rain' ? (
                              <CloudRain className="h-3.5 w-3.5" />
                            ) : wOpt.id === 'petals' ? (
                              <Sparkles className="h-3.5 w-3.5" />
                            ) : (
                              <Sun className="h-3.5 w-3.5" />
                            )}
                            <span>{wOpt.zhLabel}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={onToggleSound}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-sky-300"
                      >
                        {soundEnabled ? (
                          <Volume2 className="h-3.5 w-3.5 text-sky-600" />
                        ) : (
                          <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                        )}
                        <span>{soundEnabled ? '音景：开' : '音景：关'}</span>
                      </button>

                      <a
                        href={buildPortalReturnUrl(hour)}
                        className="anime-btn-sweep anime-skew inline-flex items-center rounded-lg border border-sky-400 bg-sky-50/75 px-3.5 py-1.5 text-xs font-semibold text-sky-700"
                      >
                        <span className="anime-unskew inline-flex items-center gap-1">
                          <span>返回 viikly.com</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              <StampBook stamps={stamps} />
            </motion.div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
