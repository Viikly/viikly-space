import { motion } from 'framer-motion';
import { STATIONS } from '../../lib/lineConfig';
import type { ObservatoryDeck } from '../../lib/router';
import { TrainGlyph } from './TrainGlyph';

/** 轨道两端落在首末站节点中心：每站占 1/N 宽，节点居中 */
const TRACK_EDGE = 50 / STATIONS.length;

interface MobileRouteBarProps {
  activeDeck: ObservatoryDeck;
  onSelectDeck: (deck: ObservatoryDeck) => void;
}

export function MobileRouteBar({ activeDeck, onSelectDeck }: MobileRouteBarProps) {
  const activeIdx = Math.max(
    0,
    STATIONS.findIndex((s) => s.deck === activeDeck)
  );

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(env(safe-area-inset-bottom,0px)+10px)] md:hidden">
      <div className="line-panel-wrap mx-auto max-w-md">
        <nav
          aria-label="移动端晴空线导航"
          className="line-panel pointer-events-auto relative rounded-xl px-2 pt-1.5 pb-2"
        >
          <div className="relative flex items-end justify-between">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-[21px] h-1 rounded-full bg-sky-200"
              style={{ left: `${TRACK_EDGE}%`, right: `${TRACK_EDGE}%` }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-[21px] h-1 rounded-full bg-sky-500 transition-all duration-500"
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
                  className="relative z-10 flex flex-col items-center focus:outline-none"
                >
                  <div className="mb-0.5 flex h-4 items-center justify-center">
                    {isCurrent ? (
                      <motion.div
                        layoutId="route-train-mobile"
                        transition={{ type: 'spring', stiffness: 240, damping: 26 }}
                      >
                        <TrainGlyph className="scale-75" />
                      </motion.div>
                    ) : null}
                  </div>

                  <span
                    className={`block h-3 w-3 rounded-full border-2 ${
                      isCurrent || isPassed
                        ? 'border-sky-600 bg-sky-500'
                        : 'border-sky-500 bg-white'
                    }`}
                  />

                  <span
                    className={`mt-1 text-[10px] leading-none font-semibold ${
                      isCurrent ? 'text-sky-700' : 'text-slate-600'
                    }`}
                  >
                    {station.zh}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
