import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { getStationMeta, type ObservatoryDeck } from '../../lib/router';
import { BulletTrain } from './BulletTrain';
import { StationBadge } from './StationBadge';

/**
 * 换站转场：一列新干线从右向左穿过画面，车身拖着一道晴空色的雾帘。
 * 车头先把旧站台遮住，雾帘完全覆盖的那一刻切换内容，
 * 车尾的羽化边缘再从右往左把新站台“擦”出来。
 *
 * 雾帘几何（相对自身左缘）：0–8vw 渐入（车头位置），8vw–(100% − 30vw) 实心，
 * 最后 30vw 羽化。整段从 x = 100vw 平移到 x = −VEIL_W。
 */

const VEIL_W = 180; // vw
const TRAVEL_FROM = 100; // vw
const TRAVEL_TO = -VEIL_W; // vw
const DURATION = 1.25; // s

/** HomePage 按这个节奏切内容和收尾。 */
export const STATION_TRANSITION_TIMING = {
  full: {
    // 车头抵达左缘 (x = 0) 时雾帘恰好盖满整屏
    navigateMs: Math.round((TRAVEL_FROM / (TRAVEL_FROM - TRAVEL_TO)) * DURATION * 1000),
    doneMs: Math.round(DURATION * 1000),
  },
  reduced: { navigateMs: 220, doneMs: 620 },
} as const;

const STREAKS = [
  { top: '22%', left: '14vw', width: '46vw', opacity: 0.9 },
  { top: '31%', left: '30vw', width: '64vw', opacity: 0.6 },
  { top: '38%', left: '9vw', width: '36vw', opacity: 0.75 },
  { top: '63%', left: '22vw', width: '58vw', opacity: 0.7 },
  { top: '71%', left: '40vw', width: '72vw', opacity: 0.55 },
  { top: '80%', left: '12vw', width: '40vw', opacity: 0.8 },
] as const;

const VEIL_MASK = `linear-gradient(to right, transparent 0, #000 8vw, #000 calc(100% - 30vw), transparent 100%)`;

interface StationTransitionProps {
  transition: { key: number; to: ObservatoryDeck } | null;
}

export function StationTransition({ transition }: StationTransitionProps) {
  const reduced = useReducedMotion();
  const target = transition ? getStationMeta(transition.to) : null;
  const navAt = STATION_TRANSITION_TIMING.full.navigateMs / 1000 / DURATION;

  return (
    <AnimatePresence>
      {transition && target ? (
        <motion.div
          key={transition.key}
          aria-hidden="true"
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
          className="pointer-events-none fixed inset-0 z-[70] overflow-hidden"
        >
          {reduced ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 1, 0] }}
              transition={{ duration: 0.62, times: [0, 0.3, 0.6, 1] }}
              className="absolute inset-0 bg-sky-50/85 backdrop-blur-md"
            />
          ) : (
            <motion.div
              data-transition-veil="true"
              initial={{ x: `${TRAVEL_FROM}vw` }}
              animate={{ x: `${TRAVEL_TO}vw` }}
              transition={{ duration: DURATION, ease: [0.42, 0.05, 0.58, 0.95] }}
              className="absolute inset-y-0 left-0 will-change-transform"
              style={{ width: `${VEIL_W}vw` }}
            >
              {/* 雾帘：磨砂 + 晴空渐变，左右羽化 */}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(255,255,255,0.86) 0%, rgba(224,242,254,0.82) 46%, rgba(240,249,255,0.9) 54%, rgba(255,255,255,0.86) 100%)',
                  backdropFilter: 'blur(14px) saturate(1.15)',
                  WebkitBackdropFilter: 'blur(14px) saturate(1.15)',
                  maskImage: VEIL_MASK,
                  WebkitMaskImage: VEIL_MASK,
                }}
              />

              {/* 风痕 */}
              {STREAKS.map((s) => (
                <span
                  key={s.top}
                  className="absolute h-px rounded-full"
                  style={{
                    top: s.top,
                    left: s.left,
                    width: s.width,
                    opacity: s.opacity,
                    background:
                      'linear-gradient(90deg, rgba(56,189,248,0), rgba(56,189,248,0.55) 20%, rgba(255,255,255,0.95) 60%, rgba(255,255,255,0))',
                  }}
                />
              ))}

              {/* 轨道光线 */}
              <div
                className="absolute h-[2px]"
                style={{
                  left: '1vw',
                  right: '30vw',
                  top: 'calc(50% + var(--train-h) / 2)',
                  background:
                    'linear-gradient(90deg, rgba(14,165,233,0.9), rgba(14,165,233,0.35) 40%, rgba(14,165,233,0))',
                  ['--train-h' as string]: 'clamp(56px, 8.5vw, 96px)',
                }}
              />

              {/* 列车：车头贴着雾帘前缘 */}
              <div
                data-transition-train="true"
                className="absolute"
                style={{
                  left: '1.5vw',
                  top: 'calc(50% - clamp(56px, 8.5vw, 96px) / 2)',
                  height: 'clamp(56px, 8.5vw, 96px)',
                  filter: 'drop-shadow(0 14px 22px rgba(14,165,233,0.28))',
                }}
              >
                <BulletTrain
                  cars={3}
                  running
                  destination={`${target.zh} ${target.code}`}
                  style={{ height: '100%', width: 'auto', display: 'block' }}
                />
              </div>
            </motion.div>
          )}

          {/* 下一站站牌：雾帘盖满时出现，揭开新站时淡出 */}
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{
              opacity: [0, 0, 1, 1, 0],
              y: [10, 10, 0, 0, -6],
              scale: [0.96, 0.96, 1, 1, 0.99],
            }}
            transition={
              reduced
                ? { duration: 0.62, times: [0, 0.1, 0.3, 0.7, 1] }
                : {
                    duration: DURATION,
                    times: [0, navAt - 0.05, navAt + 0.06, navAt + 0.3, Math.min(navAt + 0.48, 1)],
                    ease: 'easeOut',
                  }
            }
            className="absolute inset-x-0 top-[24%] flex justify-center sm:top-[26%]"
          >
            <div className="line-panel-wrap">
              <div className="line-panel flex items-center gap-3.5 rounded-xl px-5 py-3.5 whitespace-nowrap">
                <StationBadge number={target.number} size="md" />
                <div>
                  <p className="font-mono-tech text-[10px] font-bold tracking-[0.2em] text-sky-600">
                    次は / 下一站 · NEXT STATION
                  </p>
                  <p className="font-editorial text-lg font-bold text-slate-900">
                    {target.code} {target.zh} · {target.romaji}
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
