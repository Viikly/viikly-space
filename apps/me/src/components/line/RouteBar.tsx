import { motion } from 'framer-motion';
import { CloudFog, CloudRain, Map, Moon, Search, Snowflake, Sparkles, Sun, Volume2, VolumeX } from 'lucide-react';
import { LINE, STATIONS } from '../../lib/lineConfig';
import type { ObservatoryDeck } from '../../lib/router';
import { interpolateSky, type Weather } from '../../lib/skyClock';
import type { NowPlaying } from '../../lib/soundscape/engine';
import type { SoundMix } from '../../lib/soundBus';
import { useRef, useState } from 'react';
import { SoundMeter } from './SoundMeter';
import { SoundPanel } from './SoundPanel';
import { StationBadge } from './StationBadge';
import { TrainGlyph } from './TrainGlyph';

/** 轨道两端落在首末站节点中心：每站占 1/N 宽，节点居中 */
const TRACK_EDGE = 50 / STATIONS.length;

interface RouteBarProps {
  activeDeck: ObservatoryDeck;
  onSelectDeck: (deck: ObservatoryDeck) => void;
  hour: number;
  weather: Weather;
  soundEnabled: boolean;
  onToggleSound: () => void;
  soundMix: SoundMix;
  onChangeSoundMix: (mix: SoundMix) => void;
  nowPlaying: NowPlaying | null;
  onOpenSearch: () => void;
  onOpenRouteMap: () => void;
}

function SkyClockIcon({ hour, weather }: { hour: number; weather: Weather }) {
  if (weather === 'rain') return <CloudRain className="h-3.5 w-3.5 text-cyan-600" />;
  if (weather === 'petals') return <Sparkles className="h-3.5 w-3.5 text-pink-500" />;
  if (weather === 'snow') return <Snowflake className="h-3.5 w-3.5 text-sky-500" />;
  if (weather === 'fog') return <CloudFog className="h-3.5 w-3.5 text-slate-500" />;
  if (hour >= 19 || hour < 5.5) return <Moon className="h-3.5 w-3.5 text-indigo-500" />;
  return <Sun className="h-3.5 w-3.5 text-amber-500" />;
}

export function RouteBar({
  activeDeck,
  onSelectDeck,
  hour,
  weather,
  soundEnabled,
  onToggleSound,
  soundMix,
  onChangeSoundMix,
  nowPlaying,
  onOpenSearch,
  onOpenRouteMap,
}: RouteBarProps) {
  const [soundPanelOpen, setSoundPanelOpen] = useState(false);
  const soundBtnRef = useRef<HTMLButtonElement | null>(null);
  const activeIdx = Math.max(
    0,
    STATIONS.findIndex((s) => s.deck === activeDeck)
  );
  const currentStation = STATIONS[activeIdx] ?? STATIONS[0];
  const skyMeta = interpolateSky(hour);

  return (
    <header className="sticky top-0 z-40 px-3 pt-2.5 sm:px-6 sm:pt-3">
      <div className="line-panel-wrap mx-auto max-w-6xl">
        <nav
          aria-label="晴空线车站导航"
          className="line-panel flex h-16 items-center justify-between gap-2 rounded-xl px-3 sm:gap-3 sm:px-5"
        >
          {/* Left: Station Brand Badge */}
          <button
            type="button"
            onClick={() => onSelectDeck('lobby')}
            className="group flex min-w-0 shrink-0 items-center gap-2 text-left sm:gap-2.5"
          >
            <StationBadge number={LINE.code} topCode={currentStation.number} size="sm" />
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold tracking-tight text-slate-900">
                  {LINE.zh}
                </span>
                <span className="text-xs font-semibold text-sky-600 md:hidden">
                  · {currentStation.zh}
                </span>
              </div>
              <p className="font-mono-tech text-[9.5px] font-medium tracking-wider text-slate-500 sm:text-[10px]">
                {LINE.en}
                <span className="hidden sm:inline"> · {LINE.kana}</span>
              </p>
            </div>
          </button>

          {/* Center: Horizontal Railway Track Map (md+) */}
          <div className="relative mx-4 hidden h-full flex-1 items-center justify-center md:flex">
            <div className="relative flex w-full max-w-lg items-center justify-between">
              {/* Base 4px track spanning first-to-last node centers */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-[15px] h-1 rounded-full bg-sky-200"
                style={{ left: `${TRACK_EDGE}%`, right: `${TRACK_EDGE}%` }}
              />
              {/* Passed progress track */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-[15px] h-1 rounded-full bg-sky-500 transition-all duration-500"
                style={{
                  left: `${TRACK_EDGE}%`,
                  width: `${(activeIdx / Math.max(STATIONS.length - 1, 1)) * (100 - TRACK_EDGE * 2)}%`,
                }}
              />

              {STATIONS.map((station, idx) => {
                const isCurrent = idx === activeIdx;
                const isPassed = idx < activeIdx;

                return (
                  <button
                    key={station.deck}
                    style={{ width: `${100 / STATIONS.length}%` }}
                    type="button"
                    onClick={() => onSelectDeck(station.deck)}
                    aria-current={isCurrent ? 'page' : undefined}
                    className="group/node relative z-10 flex flex-col items-center pt-1 pb-0.5 focus:outline-none"
                  >
                    {/* Train hovering above active station */}
                    <div className="mb-0.5 flex h-4 items-center justify-center">
                      {isCurrent ? (
                        <motion.div
                          layoutId="route-train-desktop"
                          transition={{ type: 'spring', stiffness: 220, damping: 24 }}
                        >
                          <TrainGlyph />
                        </motion.div>
                      ) : null}
                    </div>

                    {/* Station Node */}
                    <span className="relative flex h-3.5 w-3.5 items-center justify-center">
                      {isCurrent ? (
                        <span
                          aria-hidden="true"
                          className="animate-node-pulse absolute inset-0 rounded-full bg-sky-400"
                        />
                      ) : null}
                      <span
                        className={`relative block h-3.5 w-3.5 rounded-full border-[3px] transition-transform duration-200 group-hover/node:scale-115 ${
                          isCurrent || isPassed
                            ? 'border-sky-600 bg-sky-500'
                            : 'border-sky-500 bg-white'
                        }`}
                      />
                    </span>

                    {/* Label + Station Number */}
                    <span
                      className={`mt-1 text-[12px] leading-none font-semibold transition-colors ${
                        isCurrent ? 'text-sky-700' : 'text-slate-700 group-hover/node:text-sky-600'
                      }`}
                    >
                      {station.zh}
                    </span>
                    <span className="font-mono-tech mt-0.5 text-[9px] leading-none text-slate-400">
                      {station.code}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Sky Phase Button, Sound, Search, Route Map */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={onOpenRouteMap}
              title="调节时刻表与天气"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 transition-colors hover:border-sky-300 hover:text-sky-700 sm:h-8.5 sm:px-2.5"
            >
              <SkyClockIcon hour={hour} weather={weather} />
              <span className="hidden sm:inline">{skyMeta.phaseZh}</span>
            </button>

            <div className="relative">
              <button
                ref={soundBtnRef}
                type="button"
                data-sound-toggle
                onClick={() => {
                  // 静音时：一键开启并展开面板；已开启时：开关面板
                  if (!soundEnabled) {
                    onToggleSound();
                    setSoundPanelOpen(true);
                  } else {
                    setSoundPanelOpen((v) => !v);
                  }
                }}
                aria-pressed={soundEnabled}
                aria-expanded={soundPanelOpen}
                aria-label={soundEnabled ? '音景设置' : '开启音景'}
                title={soundEnabled ? '音景：开（点击调节音量）' : '音景：静音（点击开启）'}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors sm:h-8.5 sm:w-8.5 ${
                  soundEnabled
                    ? 'border-sky-300 bg-sky-50 text-sky-700'
                    : 'border-slate-200 bg-white text-slate-500 hover:border-sky-300 hover:text-sky-700'
                }`}
              >
                {soundEnabled ? (
                  // 放音乐时喇叭变成 5 根随节拍起伏的信号灯竖条（#112）
                  <SoundMeter
                    bars={5}
                    active={soundEnabled}
                    className="h-3.5 gap-[2px]"
                    barClassName="w-[2px] rounded-full bg-sky-500"
                    idle={<Volume2 className="h-3.5 w-3.5" />}
                  />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
              </button>
              <SoundPanel
                open={soundPanelOpen}
                onClose={() => setSoundPanelOpen(false)}
                anchor={soundBtnRef.current}
                soundEnabled={soundEnabled}
                onToggleSound={onToggleSound}
                mix={soundMix}
                onChangeMix={onChangeSoundMix}
                nowPlaying={nowPlaying}
              />
            </div>

            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="打开全站指令搜索"
              className="font-mono-tech inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 transition-colors hover:border-sky-300 hover:text-sky-700 sm:h-8.5 sm:px-2.5"
            >
              <Search className="h-3.5 w-3.5 text-sky-600" />
              <kbd className="hidden rounded border border-slate-200 bg-slate-50 px-1 text-[9px] text-slate-500 lg:inline-block">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={onOpenRouteMap}
              aria-label="打开晴空线全线车站路线图"
              className="anime-btn-sweep anime-skew inline-flex h-8 items-center rounded-lg border border-sky-400 bg-sky-50/75 px-2.5 text-xs font-semibold text-sky-700 sm:h-8.5 sm:px-3"
            >
              <span className="anime-unskew inline-flex items-center gap-1.5">
                <Map className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">路线图</span>
              </span>
            </button>
          </div>
        </nav>
      </div>
    </header>
  );
}
