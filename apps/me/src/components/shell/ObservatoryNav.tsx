import { AnimatePresence, motion, type MotionValue } from 'framer-motion';
import {
  CloudRain,
  Compass,
  Grid2x2,
  Music2,
  Search,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { DECK_META, getDeckMeta, type ObservatoryDeck } from '../../lib/router';
import {
  getSkyModeMeta,
  SKY_MODES,
  type ObservatorySkyMode,
  type SkyPreference,
} from '../../lib/skyTheme';
import { SPRING_SNAPPY } from '../fui/MotionTokens';

interface ObservatoryNavProps {
  siteName: string;
  activeDeck: ObservatoryDeck;
  onSelectDeck: (deck: ObservatoryDeck) => void;
  skyMode: ObservatorySkyMode;
  skyPreference: SkyPreference;
  onSelectSkyPreference: (pref: SkyPreference) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenSearch: () => void;
  onOpenMenu: () => void;
  scrollBarScale: MotionValue<number>;
}

export function SkyModeIcon({
  mode,
  className = 'h-3.5 w-3.5',
}: {
  mode: ObservatorySkyMode;
  className?: string;
}) {
  if (mode === 'dawn') return <Sunrise className={className} />;
  if (mode === 'sunset') return <Sunset className={className} />;
  if (mode === 'rain') return <CloudRain className={className} />;
  if (mode === 'afterschool') return <Music2 className={className} />;
  return <Sun className={className} />;
}

export function ObservatoryNav({
  siteName,
  activeDeck,
  onSelectDeck,
  skyMode,
  skyPreference,
  onSelectSkyPreference,
  soundEnabled,
  onToggleSound,
  onOpenSearch,
  onOpenMenu,
  scrollBarScale,
}: ObservatoryNavProps) {
  const [skyMenuOpen, setSkyMenuOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const deckMeta = getDeckMeta(activeDeck);
  const skyMeta = getSkyModeMeta(skyMode);

  useEffect(() => {
    if (!skyMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setSkyMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSkyMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [skyMenuOpen]);

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-3.5">
      <nav
        aria-label="观测站主控制台"
        className="obs-glass-strong relative mx-auto max-w-6xl rounded-2xl border"
      >
        <div className="flex h-13.5 items-center justify-between gap-2 px-3.5 sm:px-5">
          {/* Left: Interactive Emblem + Dynamic Deck Telemetry */}
          <button
            type="button"
            onClick={() => onSelectDeck('lobby')}
            className="group flex min-w-0 items-center gap-2.5 text-left"
          >
            <span className="anime-skew flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-sky-500 to-cyan-400 text-xs font-bold text-white shadow-xs transition-transform group-hover:scale-105">
              <span className="anime-unskew">{siteName.slice(0, 1).toUpperCase()}</span>
            </span>
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm font-bold tracking-tight text-slate-900">
                  {siteName}
                </p>
                <span className="hidden rounded-full bg-white/80 px-1.5 py-0.2 text-[9px] font-semibold text-slate-500 ring-1 ring-slate-200/80 sm:inline-block">
                  OS 3.0
                </span>
              </div>
              <p className="font-mono-tech obs-accent-text truncate text-[10px] font-semibold tracking-wider">
                DECK {deckMeta.index}
                <span className="hidden sm:inline"> · {deckMeta.enLabel}</span>
              </p>
            </div>
          </button>

          {/* Center: 5-Deck Spatial Navigation Pills (md+) */}
          <div className="hidden items-center gap-1 rounded-full border border-white/80 bg-white/60 p-1 shadow-2xs md:flex">
            {DECK_META.map((item) => {
              const isActive = activeDeck === item.deck;
              return (
                <button
                  key={item.deck}
                  type="button"
                  onClick={() => onSelectDeck(item.deck)}
                  className={`relative rounded-full px-3.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                    isActive ? 'obs-accent-text font-semibold' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isActive ? (
                    <motion.span
                      layoutId="obs-deck-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-full bg-white shadow-xs ring-1 ring-sky-200/80"
                    />
                  ) : null}
                  <span className="relative z-10 inline-flex items-center gap-1">
                    <span>{item.zhLabel}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right: Sky Switcher, Sound Toggle, Search & Fullscreen Tactical Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Sky Mode Selector Popover */}
            <div ref={popoverRef} className="relative">
              <button
                type="button"
                onClick={() => setSkyMenuOpen((prev) => !prev)}
                aria-expanded={skyMenuOpen}
                aria-label="切换观测站天象模式"
                className="font-mono-tech inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-white/90 bg-white/80 px-2.5 text-[11px] font-medium text-slate-700 shadow-2xs transition-colors hover:bg-white sm:px-3"
              >
                <span className="obs-accent-text flex items-center">
                  <SkyModeIcon mode={skyMode} className="h-3.5 w-3.5" />
                </span>
                <span className="hidden sm:inline">{skyMeta.zhLabel}</span>
                {skyPreference === 'auto' ? (
                  <span className="obs-accent-soft obs-accent-text hidden rounded px-1 py-0.2 text-[9px] font-bold lg:inline-block">
                    AUTO
                  </span>
                ) : null}
              </button>

              <AnimatePresence>
                {skyMenuOpen ? (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={SPRING_SNAPPY}
                    className="obs-glass-strong absolute right-0 mt-2.5 w-72 overflow-hidden rounded-2xl border p-2.5 shadow-xl"
                  >
                    <div className="mb-2 flex items-center justify-between px-2 pt-0.5">
                      <span className="font-mono-tech obs-accent-text inline-flex items-center gap-1 text-[10px] font-bold tracking-wider">
                        <Compass className="h-3 w-3" />
                        <span>ATMOSPHERE // 5 SKIES</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSkyPreference('auto');
                          setSkyMenuOpen(false);
                        }}
                        className={`font-mono-tech rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                          skyPreference === 'auto'
                            ? 'bg-slate-900 text-white'
                            : 'bg-white/80 text-slate-600 hover:bg-white'
                        }`}
                      >
                        AUTO 时段
                      </button>
                    </div>

                    <div className="space-y-1">
                      {SKY_MODES.map((item) => {
                        const selected = skyMode === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              onSelectSkyPreference(item.id);
                              setSkyMenuOpen(false);
                            }}
                            className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                              selected
                                ? 'bg-white shadow-2xs ring-1 ring-sky-200'
                                : 'hover:bg-white/65'
                            }`}
                          >
                            <span
                              className="h-6 w-6 shrink-0 rounded-lg border border-white shadow-2xs"
                              style={{ background: item.swatchGradient }}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-semibold text-slate-900">
                                  {item.zhLabel}
                                </span>
                                <span className="font-mono-tech text-[9px] text-slate-400">
                                  {item.autoWindow ?? item.badge}
                                </span>
                              </div>
                              <p className="truncate text-[10.5px] text-slate-500">
                                {item.description}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>

            {/* Micro-SFX Audio Toggle */}
            <button
              type="button"
              onClick={onToggleSound}
              aria-pressed={soundEnabled}
              aria-label={soundEnabled ? '关闭光学微音效' : '开启光学微音效'}
              title={soundEnabled ? '微音效：已开启' : '微音效：已静音（点击开启）'}
              className={`inline-flex h-8.5 w-8.5 items-center justify-center rounded-xl border border-white/90 shadow-2xs transition-colors ${
                soundEnabled
                  ? 'obs-accent-soft obs-accent-text bg-white'
                  : 'bg-white/75 text-slate-500 hover:bg-white hover:text-slate-800'
              }`}
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>

            {/* Spotlight Search */}
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="打开快捷指令搜索"
              className="font-mono-tech inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-white/90 bg-white/80 px-2.5 text-[11px] font-medium text-slate-700 shadow-2xs transition-colors hover:bg-white sm:px-3"
            >
              <Search className="h-3.5 w-3.5 obs-accent-text" />
              <span className="hidden lg:inline">搜索</span>
              <kbd className="hidden rounded border border-slate-200 bg-white px-1 text-[9px] text-slate-500 xl:inline-block">
                ⌘K
              </kbd>
            </button>

            {/* Fullscreen Tactical Observatory Menu Trigger */}
            <button
              type="button"
              onClick={onOpenMenu}
              aria-label="打开观测站总览菜单"
              className="anime-btn-sweep anime-skew inline-flex h-8.5 items-center rounded-xl border border-sky-300/90 bg-white/90 px-3 text-xs font-semibold text-slate-800 shadow-2xs"
            >
              <span className="anime-unskew inline-flex items-center gap-1.5">
                <Grid2x2 className="h-3.5 w-3.5 obs-accent-text" />
                <span className="hidden sm:inline">菜单</span>
                <Sparkles className="h-3 w-3 opacity-70 sm:hidden" />
              </span>
            </button>
          </div>
        </div>

        {/* Hairline scroll indicator inside bottom of floating console */}
        <div className="mx-4 overflow-hidden rounded-full bg-slate-200/40">
          <motion.div
            aria-hidden="true"
            style={{ scaleX: scrollBarScale }}
            className="h-[2px] w-full origin-left bg-gradient-to-r from-sky-400 via-cyan-400 to-amber-300"
          />
        </div>
      </nav>
    </header>
  );
}
