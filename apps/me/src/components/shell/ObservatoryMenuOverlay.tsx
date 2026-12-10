import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Clock,
  Compass,
  Keyboard,
  Search,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { DECK_META, type ObservatoryDeck } from '../../lib/router';
import {
  buildPortalReturnUrl,
  SKY_MODES,
  type ObservatorySkyMode,
  type SkyPreference,
} from '../../lib/skyTheme';
import { SPRING_SNAPPY } from '../fui/MotionTokens';
import { SkyModeIcon } from './ObservatoryNav';

interface ObservatoryMenuOverlayProps {
  open: boolean;
  onClose: () => void;
  activeDeck: ObservatoryDeck;
  onSelectDeck: (deck: ObservatoryDeck) => void;
  skyMode: ObservatorySkyMode;
  skyPreference: SkyPreference;
  onSelectSkyPreference: (pref: SkyPreference) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenSearch: () => void;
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

export function ObservatoryMenuOverlay({
  open,
  onClose,
  activeDeck,
  onSelectDeck,
  skyMode,
  skyPreference,
  onSelectSkyPreference,
  soundEnabled,
  onToggleSound,
  onOpenSearch,
  counts,
}: ObservatoryMenuOverlayProps) {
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

  const deckCountMap: Record<ObservatoryDeck, string> = {
    lobby: 'CORE',
    works: `${counts.projects} WORKS`,
    notes: `${counts.notes} NOTES`,
    radar: `${counts.skills} SKILLS`,
    log: `${counts.timeline} LOGS`,
  };

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={onClose}
          className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-sky-950/22 px-4 py-6 backdrop-blur-md sm:px-6 sm:py-10"
        >
          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={SPRING_SNAPPY}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="晴空观测站战术总览菜单"
            className="obs-glass-strong mx-auto max-w-5xl overflow-hidden rounded-3xl border p-5 shadow-2xl sm:p-8"
          >
            {/* Header Row */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/70 pb-5">
              <div>
                <div className="font-mono-tech obs-accent-text inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.22em]">
                  <Compass className="h-3.5 w-3.5" />
                  <span>DAYLIGHT OBSERVATORY // TACTICAL DIRECTORY</span>
                </div>
                <h2 className="font-editorial mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
                  观测站空间总览
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {/* Live Dual-Timezone Telemetry */}
                <div className="font-mono-tech flex items-center gap-3 rounded-2xl border border-white/90 bg-white/80 px-3.5 py-2 text-xs text-slate-700 shadow-2xs">
                  <Clock className="h-3.5 w-3.5 obs-accent-text" />
                  <span>DE {formatZoneClock(now, 'Europe/Berlin')}</span>
                  <span className="h-3 w-px bg-slate-300" />
                  <span>CN {formatZoneClock(now, 'Asia/Shanghai')}</span>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭总览菜单"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-white bg-white/90 text-slate-600 shadow-xs transition-colors hover:text-slate-950"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>
            </div>

            {/* 5 Observatory Decks Navigation Grid */}
            <div className="mt-6">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-mono-tech text-[11px] font-bold tracking-[0.18em] text-slate-500">
                  01 · DECK TELEPORT // 舱室传送门
                </span>
                <span className="font-mono-tech hidden items-center gap-1.5 text-[11px] text-slate-400 sm:inline-flex">
                  <Keyboard className="h-3 w-3" />
                  <span>按数字键 1–5 快速直达</span>
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {DECK_META.map((item, idx) => {
                  const selected = activeDeck === item.deck;
                  return (
                    <button
                      key={item.deck}
                      type="button"
                      onClick={() => {
                        onSelectDeck(item.deck);
                        onClose();
                      }}
                      className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition-all ${
                        selected
                          ? 'border-sky-400 bg-white shadow-md ring-2 ring-sky-200/70'
                          : 'border-white/90 bg-white/70 hover:-translate-y-0.5 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tech obs-accent-text text-xs font-bold">
                          {item.index}
                        </span>
                        <span className="font-mono-tech rounded-full bg-slate-100/90 px-2 py-0.5 text-[9.5px] font-semibold text-slate-600">
                          {deckCountMap[item.deck]}
                        </span>
                      </div>

                      <div className="mt-4">
                        <div className="flex items-baseline justify-between gap-1">
                          <span className="font-editorial text-lg font-bold text-slate-900">
                            {item.zhLabel}
                          </span>
                          <span className="font-mono-tech text-[10px] text-slate-400">
                            [{idx + 1}]
                          </span>
                        </div>
                        <p className="font-mono-tech obs-accent-text mt-0.5 text-[10px] font-semibold tracking-wider">
                          {item.enLabel}
                        </p>
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-500">
                          {item.tagline}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 5-Sky Atmosphere Switcher */}
            <div className="mt-7">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tech text-[11px] font-bold tracking-[0.18em] text-slate-500">
                  02 · ATMOSPHERE MATRIX // 天象调光（按 S 轮换）
                </span>
                <button
                  type="button"
                  onClick={() => onSelectSkyPreference('auto')}
                  className={`font-mono-tech inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                    skyPreference === 'auto'
                      ? 'bg-slate-900 text-white'
                      : 'border border-white bg-white/80 text-slate-600 hover:bg-white'
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  <span>Auto（按访客当地时间自动切换）</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                {SKY_MODES.map((item) => {
                  const selected = skyMode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectSkyPreference(item.id)}
                      className={`flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-all ${
                        selected
                          ? 'border-sky-400 bg-white shadow-sm ring-1 ring-sky-200'
                          : 'border-white/85 bg-white/65 hover:bg-white/95'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="h-7 w-7 rounded-xl border border-white shadow-xs"
                          style={{ background: item.swatchGradient }}
                        />
                        <span className="font-mono-tech text-[10px] font-semibold text-slate-400">
                          {item.autoWindow ?? 'MANUAL'}
                        </span>
                      </div>

                      <div className="mt-3">
                        <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                          <SkyModeIcon mode={item.id} className="h-3.5 w-3.5 obs-accent-text" />
                          <span>{item.zhLabel}</span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
                          {item.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Footer Controls Row */}
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 pt-5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleSound}
                  className="inline-flex items-center gap-2 rounded-xl border border-white bg-white/85 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-white"
                >
                  {soundEnabled ? (
                    <Volume2 className="h-3.5 w-3.5 obs-accent-text" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                  )}
                  <span>{soundEnabled ? '光学微音效：开' : '光学微音效：关'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSearch();
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-white bg-white/85 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-white"
                >
                  <Search className="h-3.5 w-3.5 obs-accent-text" />
                  <span>打开 Spotlight 搜索 (⌘K)</span>
                </button>
              </div>

              <a
                href={buildPortalReturnUrl(skyMode)}
                className="anime-btn-sweep anime-skew inline-flex items-center rounded-xl border border-sky-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 shadow-2xs"
              >
                <span className="anime-unskew inline-flex items-center gap-1.5">
                  <span>携带当前天光返回 viikly.com</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </a>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
