import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { getStationMeta, type ObservatoryDeck } from '../../lib/router';
import { StationBadge } from './StationBadge';
import { TrainSweep } from './TrainGlyph';

interface StationTransitionProps {
  transition: { key: number; to: ObservatoryDeck } | null;
}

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
          transition={{ duration: prefersReducedMotion ? 0.2 : 0.14 }}
          className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center overflow-hidden bg-sky-50/30 backdrop-blur-[2px]"
        >
          {/* Sweeping 4-Car Streamlined Train across Viewport */}
          {!prefersReducedMotion ? (
            <motion.div
              initial={{ x: '85vw' }}
              animate={{ x: '-105%' }}
              transition={{ duration: 0.85, ease: [0.45, 0, 0.55, 1] }}
              className="w-[1400px] max-w-none shrink-0 drop-shadow-[0_14px_26px_rgba(14,165,233,0.34)]"
            >
              <TrainSweep className="h-[115px] w-[1400px] sm:h-[130px]" />
            </motion.div>
          ) : null}

          {/* Center Next-Station Mini Sign */}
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
            className="line-panel-wrap absolute"
          >
            <div className="line-panel flex items-center gap-3.5 rounded-xl px-5 py-3.5">
              <StationBadge number={targetStation.number} size="md" />
              <div className="min-w-0">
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
