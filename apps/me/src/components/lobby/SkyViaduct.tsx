import { motion, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { BulletTrain, CAR_GAP, PANTO_TOP, SLOT_W, TRAIN_H, trainWidth } from '../line/BulletTrain';
import { emitSound } from '../../lib/soundBus';

/**
 * Hero 底部的晴空高架：接触网立柱 + 导线、轨道、箱梁与桥墩，
 * 一列晴空线电车每隔一段时间从右向左驶过。
 *
 * 所有元素以同一条轨面基准线对齐，保证电车水平、受电弓贴合导线。
 */

const BOX_H = 150; // 组件总高（px）
const RAIL_Y = 100; // 轨面距组件顶部（px）
const POLE_SPACING = 300;
const CARS = 8;
const SPEED = 760; // px/s

/** 每节车两个转向架、每个转向架两根轴（车厢坐标，0–SLOT_W），给音景排“咔嗒”声用 */
function axleOffsets(cars: number, scale: number): number[] {
  const out: number[] = [];
  const pitch = (SLOT_W + CAR_GAP) * scale;
  const axle = SLOT_W * 0.032 * scale;
  for (let i = 0; i < cars; i++) {
    for (const bogie of [0.14, 0.86]) {
      const c = i * pitch + bogie * SLOT_W * scale;
      out.push(c - axle, c + axle);
    }
  }
  return out;
}

function useTrainScale() {
  const [scale, setScale] = useState(0.85);
  useEffect(() => {
    const update = () =>
      setScale(window.innerWidth < 640 ? 0.6 : window.innerWidth < 1024 ? 0.72 : 0.85);
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return scale;
}

export function SkyViaduct({ lit = false }: { lit?: boolean }) {
  const reduced = useReducedMotion();
  const scale = useTrainScale();
  const [run, setRun] = useState<{
    id: number;
    from: number;
    to: number;
    duration: number;
  } | null>(null);
  const timerRef = useRef<number | null>(null);

  const trainPxW = trainWidth(CARS) * scale;
  const trainPxH = (TRAIN_H - PANTO_TOP + 2) * scale;
  const trainTop = RAIL_Y - trainPxH;
  // 受电弓滑板（PANTO_TOP + 1）在 svg 中距顶部 3 个单位
  const wireY = trainTop + 3 * scale;

  const hasRunRef = useRef(false);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const presenceRef = useRef(1);

  // 高架滚出视口后列车声变小（仍然隐约能听见远处驶过）
  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        presenceRef.current = entry.isIntersecting ? 0.35 + 0.65 * entry.intersectionRatio : 0.18;
      },
      { threshold: [0, 0.25, 0.5, 0.75, 1] }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const idle = run === null;

  useEffect(() => {
    if (reduced || !idle) return;
    const schedule = (delay: number) => {
      timerRef.current = window.setTimeout(() => {
        hasRunRef.current = true;
        const vw = window.innerWidth;
        const from = vw + 40;
        const to = -trainPxW - 60;
        const duration = (from - to) / SPEED;
        setRun({ id: Date.now(), from, to, duration });
        emitSound({
          type: 'train-pass',
          duration,
          fromX: from,
          toX: to,
          length: trainPxW,
          axles: axleOffsets(CARS, scale),
          listenerX: vw / 2,
          viewport: vw,
          presence: presenceRef.current,
        });
      }, delay);
    };
    schedule(hasRunRef.current ? 14000 + Math.random() * 14000 : 2200);
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
    // 每次一趟跑完（run 置空）后重新排班
  }, [reduced, idle, trainPxW, scale]);

  return (
    <div
      ref={boxRef}
      aria-hidden="true"
      className="pointer-events-none absolute bottom-0 left-1/2 z-[1] w-screen -translate-x-1/2 select-none"
      style={{ height: BOX_H }}
    >
      <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
        <defs>
          <linearGradient id="vd-girder" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F8FAFC" />
            <stop offset="0.5" stopColor="#E3E9F1" />
            <stop offset="1" stopColor="#C3CEDB" />
          </linearGradient>
          <linearGradient id="vd-pier" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#B9C6D5" stopOpacity="0.95" />
            <stop offset="1" stopColor="#DCE6F0" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="vd-pier-x" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.5" />
            <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="1" stopColor="#64748B" stopOpacity="0.15" />
          </linearGradient>
          <pattern
            id="vd-piers"
            x="0"
            y="0"
            width={POLE_SPACING * 2}
            height={BOX_H}
            patternUnits="userSpaceOnUse"
          >
            <rect
              x={POLE_SPACING - 22}
              y={128}
              width={44}
              height={BOX_H - 128}
              fill="url(#vd-pier)"
            />
            <rect
              x={POLE_SPACING - 22}
              y={128}
              width={44}
              height={BOX_H - 128}
              fill="url(#vd-pier-x)"
            />
            <path d={`M${POLE_SPACING - 34} 128 h68 l-8 6 h-52 z`} fill="#AEBBCB" />
          </pattern>
          <pattern
            id="vd-poles"
            x="0"
            y="0"
            width={POLE_SPACING}
            height={BOX_H}
            patternUnits="userSpaceOnUse"
          >
            {/* 立柱 */}
            <rect
              x={POLE_SPACING / 2 - 2}
              y={wireY - 12}
              width={4}
              height={RAIL_Y + 8 - (wireY - 12)}
              fill="#8A9AAE"
            />
            <rect
              x={POLE_SPACING / 2 - 2}
              y={wireY - 12}
              width={1.4}
              height={RAIL_Y + 8 - (wireY - 12)}
              fill="#C9D4E0"
            />
            {/* 腕臂 */}
            <path
              d={`M${POLE_SPACING / 2} ${wireY - 8} H${POLE_SPACING / 2 + 34} M${POLE_SPACING / 2} ${wireY + 4} L${POLE_SPACING / 2 + 30} ${wireY - 6}`}
              stroke="#8A9AAE"
              strokeWidth={1.6}
            />
            <path
              d={`M${POLE_SPACING / 2 + 28} ${wireY - 8} v8`}
              stroke="#64748B"
              strokeWidth={1}
            />
            {/* 枕木刻度 */}
            {Array.from({ length: 12 }, (_, k) => (
              <rect
                key={k}
                x={k * (POLE_SPACING / 12)}
                y={RAIL_Y + 2}
                width={6}
                height={3}
                fill="#94A3B8"
                opacity={0.6}
              />
            ))}
          </pattern>
        </defs>

        {/* 桥墩（远景，向下溶入雾霭） */}
        <rect x="0" y="0" width="100%" height={BOX_H} fill="url(#vd-piers)" />

        {/* 承力索 + 接触线（悬链） */}
        <line
          x1="0"
          y1={wireY - 8}
          x2="100%"
          y2={wireY - 8}
          stroke="#64748B"
          strokeOpacity={0.55}
          strokeWidth={0.9}
        />
        <line
          x1="0"
          y1={wireY}
          x2="100%"
          y2={wireY}
          stroke="#334155"
          strokeOpacity={0.7}
          strokeWidth={1.1}
        />

        {/* 轨道 + 道床 */}
        <rect x="0" y={RAIL_Y + 1} width="100%" height={6} fill="#A7B4C4" />
        <rect x="0" y={RAIL_Y - 1} width="100%" height={2.4} fill="#6B7A8F" />
        <rect x="0" y={RAIL_Y - 1} width="100%" height={0.9} fill="#E2E8F0" />

        <rect x="0" y="0" width="100%" height={BOX_H} fill="url(#vd-poles)" />

        {/* 桥面板 + 箱梁 */}
        <rect x="0" y={RAIL_Y + 7} width="100%" height={5} fill="#F1F5F9" />
        <rect x="0" y={RAIL_Y + 12} width="100%" height={16} fill="url(#vd-girder)" />
        <rect x="0" y={RAIL_Y + 7} width="100%" height={1} fill="#FFFFFF" />
        <rect x="0" y={RAIL_Y + 27} width="100%" height={1.2} fill="#94A3B8" opacity={0.6} />
        {/* 晴空线标识色带 */}
        <rect x="0" y={RAIL_Y + 18} width="100%" height={2} fill="#0EA5E9" opacity={0.85} />
      </svg>

      {/* 电车：放在接触网立柱之前，轨面严格对齐 */}
      {run ? (
        <motion.div
          key={run.id}
          className="absolute left-0 will-change-transform"
          style={{ top: trainTop, width: trainPxW, height: trainPxH }}
          initial={{ x: run.from }}
          animate={{ x: run.to }}
          transition={{ duration: run.duration, ease: 'linear' }}
          onAnimationComplete={() => setRun(null)}
        >
          <BulletTrain
            cars={CARS}
            running
            lit={lit}
            style={{ width: '100%', height: '100%', display: 'block' }}
          />
        </motion.div>
      ) : reduced ? (
        <div
          className="absolute left-[58%]"
          style={{ top: trainTop, width: trainPxW, height: trainPxH }}
        >
          <BulletTrain
            cars={CARS}
            lit={lit}
            style={{ width: '100%', height: '100%', display: 'block' }}
          />
        </div>
      ) : null}
    </div>
  );
}
