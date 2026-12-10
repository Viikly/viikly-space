import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { getStationMeta, type ObservatoryDeck } from '../../lib/router';
import { StationBadge } from './StationBadge';
import { TrainSweep } from './TrainGlyph';

interface StationTransitionProps {
  transition: { key: number; to: ObservatoryDeck } | null;
}

const SPEED_LINES = [
  { top: 'calc(50% - 44px)', width: '34vw', duration: 0.56, delay: 0.02 },
  { top: 'calc(50% - 26px)', width: '44vw', duration: 0.62, delay: 0.08 },
  { top: 'calc(50% - 8px)', width: '38vw', duration: 0.52, delay: 0.0 },
  { top: 'calc(50% + 10px)', width: '45vw', duration: 0.68, delay: 0.11 },
  { top: 'calc(50% + 26px)', width: '30vw', duration: 0.58, delay: 0.05 },
  { top: 'calc(50% + 42px)', width: '40vw', duration: 0.64, delay: 0.14 },
] as const;

export function StationTransition({ transition }: StationTransitionProps) {
  const prefersReducedMotion = useReducedMotion();
  const targetStation = transition ? getStationMeta(transition.to) : null;

  return (
    <AnimatePresence>
      {transition && targetStation ? (
        <motion.div
          key={transition.key}
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.2 : 0.12 }}
          className="pointer-events-none fixed inset-0 z-[70] overflow-hidden bg-white/10"
        >
          {/* 6 Speed Streaks Sweeping Behind the Express Train */}
          {!prefersReducedMotion
            ? SPEED_LINES.map((line, idx) => (
                <motion.span
                  key={idx}
                  initial={{ x: '110vw' }}
                  animate={{ x: '-50vw' }}
                  transition={{
                    duration: line.duration,
                    delay: line.delay,
                    ease: [0.45, 0, 0.55, 1],
                  }}
                  style={{ top: line.top, width: line.width }}
                  className="pointer-events-none absolute left-0 h-0.5 rounded-full bg-white/80"
                />
              ))
            : null}

          {/* Sweeping 4-Car Streamlined Train across Viewport */}
          {!prefersReducedMotion ? (
            <motion.div
              data-transition-train="true"
              initial={{ x: '100vw' }}
              animate={{ x: '-1500px' }}
              transition={{ duration: 0.85, ease: [0.45, 0, 0.55, 1] }}
              className="pointer-events-none absolute top-1/2 left-0 z-10 -translate-y-1/2 drop-shadow-[0_14px_26px_rgba(14,165,233,0.34)]"
            >
              <TrainSweep className="h-[115px] w-[1400px] sm:h-[130px]" />
            </motion.div>
          ) : null}

          {/* Next-Station Mini Sign Positioned Above the Train */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 8 }}
            animate={{
              opacity: [0, 1, 1, 0],
              scale: [0.94, 1, 1, 0.98],
              y: [8, 0, 0, -4],
            }}
            transition={{
              duration: prefersReducedMotion ? 0.2 : 0.85,
              times: prefersReducedMotion ? undefined : [0, 0.14, 0.82, 1],
              ease: 'easeOut',
            }}
            className="line-panel-wrap absolute top-[30%] left-1/2 z-20 -translate-x-1/2"
          >
            <div className="line-panel flex items-center gap-3.5 rounded-xl px-5 py-3.5 whitespace-nowrap">
              <StationBadge number={targetStation.number} size="md" />
              <div>
                <p className="font-mono-tech text-[10px] font-bold tracking-[0.2em] text-sky-600">
                  次は / 下一站 · NEXT STATION
                </p>
                <p className="font-editorial text-lg font-bold text-slate-900">
                  {targetStation.code} {targetStation.zh} · {targetStation.romaji}
                </p>
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
