import { useId } from 'react';

/**
 * 晴空线 · 高速列车（新干线风格，原创涂装）。
 *
 * 长鼻流线车头 + 驾驶舱风挡，白色车体、晴空青下裙与金色细线，
 * 一排小方窗、每节车端部单开塞拉门、低矮导流罩受电弓，
 * 转向架大部分被裙板遮住，只露出车轮下沿。
 *
 * 坐标：每节车 CAR_W × TRAIN_H，轨面在 y = TRAIN_H。头车车头朝左。
 */

export const CAR_W = 300;
export const CAR_GAP = 4;
export const TRAIN_H = 80;
export const PANTO_TOP = -10;

interface BulletTrainProps {
  cars?: number;
  running?: boolean;
  lit?: boolean;
  destination?: string;
  className?: string;
  style?: React.CSSProperties;
}

export function trainWidth(cars: number): number {
  return cars * CAR_W + (cars - 1) * CAR_GAP;
}

const NOSE_PATH =
  `M${CAR_W} 12 L132 12 C100 12 74 15 50 26 C30 35 14 44 6 52 Q1 57 6 60.5 L16 63 L${CAR_W} 63 Z`;
const MID_PATH = `M0 16 Q0 12 6 12 L${CAR_W - 6} 12 Q${CAR_W} 12 ${CAR_W} 16 L${CAR_W} 63 L0 63 Z`;

function Wheels({ xs, running }: { xs: number[]; running: boolean }) {
  return (
    <g>
      {xs.map((x) => (
        <g key={x}>
          <rect x={x - 26} y={62} width={52} height={9} rx={3} fill="#334155" />
          {[-15, 15].map((dx) => (
            <g key={dx} transform={`translate(${x + dx} 73.5)`}>
              <g className={running ? 'train-wheel-spin' : undefined}>
                <circle r={6} fill="#1E293B" />
                <circle r={4.2} fill="#5B6B82" />
                <path d="M-3.8 0 H3.8 M0 -3.8 V3.8" stroke="#1E293B" strokeWidth={1} />
              </g>
            </g>
          ))}
        </g>
      ))}
    </g>
  );
}

export function BulletTrain({
  cars = 6,
  running = false,
  lit = false,
  destination = '晴空 VK00',
  className,
  style,
}: BulletTrainProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const id = (k: string) => `bt-${k}-${uid}`;
  const total = trainWidth(cars);

  const car = (kind: 'head' | 'mid', index: number, mirrored = false) => {
    const path = kind === 'head' ? NOSE_PATH : MID_PATH;
    const clip = id(`clip-${index}`);
    const winStart = kind === 'head' ? 150 : 34;
    const winEnd = CAR_W - 30;
    const windows: number[] = [];
    for (let x = winStart; x + 9 <= winEnd; x += 13) windows.push(x);
    const doorX = kind === 'head' ? 134 : 12;

    return (
      <g>
        <clipPath id={clip}>
          <path d={path} />
        </clipPath>
        <Wheels xs={kind === 'head' ? [168, CAR_W - 40] : [40, CAR_W - 40]} running={running} />
        <path d={path} fill={`url(#${id('body')})`} />
        <g clipPath={`url(#${clip})`}>
          {/* 下裙晴空青 */}
          <rect x={0} y={46} width={CAR_W} height={18} fill={`url(#${id('skirt')})`} />
          <rect x={0} y={44.2} width={CAR_W} height={1.6} fill="#F5B83D" />
          {/* 车窗带上方的细青线 */}
          <rect x={0} y={36} width={CAR_W} height={1.2} fill="#0EA5E9" opacity={0.8} />
          {/* 顶部高光 */}
          <rect x={0} y={12} width={CAR_W} height={5} fill="#FFFFFF" opacity={0.7} />
          {/* 底部阴影 */}
          <rect x={0} y={58} width={CAR_W} height={5} fill="#0B3A5C" opacity={0.18} />
        </g>
        <path d={path} fill="none" stroke="#94A3B8" strokeOpacity={0.5} strokeWidth={0.8} />

        {/* 小方窗 */}
        {windows.map((x) => (
          <g key={x}>
            <rect x={x} y={24} width={9} height={8} rx={2.2} fill={`url(#${id('glass')})`} />
            <path d={`M${x + 2} 31 L${x + 5} 25`} stroke="#fff" strokeOpacity={lit ? 0.25 : 0.4} strokeWidth={1} />
          </g>
        ))}

        {/* 塞拉门 */}
        <rect x={doorX} y={20} width={14} height={36} rx={2} fill="none" stroke="#A9B6C6" strokeWidth={0.9} />
        <rect x={doorX + 4} y={24} width={6} height={9} rx={1.5} fill={`url(#${id('glass')})`} />

        {kind === 'head' ? (
          <g>
            {/* 驾驶舱风挡 */}
            <path
              d="M118 14.5 C98 14.5 82 17.5 66 24.5 C72 28.5 80 30 90 29.5 C100 25 110 22 124 21.5 Z"
              fill={`url(#${id('cockpit')})`}
            />
            <path d="M104 17.5 C94 19 86 21.5 78 25" stroke="#fff" strokeOpacity={0.55} strokeWidth={1.2} strokeLinecap="round" fill="none" />
            {/* 前照灯 */}
            <path d="M12 51 Q18 46.5 30 45 Q22 50 14 53 Z" fill="#FFF8DC" />
            <path d="M12 51 Q18 46.5 30 45" stroke="#FDE68A" strokeOpacity={0.6} strokeWidth={2.5} fill="none" />
            {/* 车头编号与目的地（尾车镜像时省略文字） */}
            {mirrored ? null : (<>
            <rect x={150} y={15} width={40} height={6} rx={1} fill="#0F172A" />
            <text x={152.5} y={19.6} fontSize={4.2} fontFamily="JetBrains Mono, monospace" fill="#FDBA4C">
              {destination}
            </text>
            <text x={210} y={42} fontSize={5.5} fontWeight={700} fontFamily="Plus Jakarta Sans, sans-serif" fill="#0EA5E9" letterSpacing={0.8}>
              SEIKŪ
            </text>
            </>)}
          </g>
        ) : null}
      </g>
    );
  };

  const nodes = Array.from({ length: cars }, (_, i) => {
    const ox = i * (CAR_W + CAR_GAP);
    const isHead = i === 0;
    const isTail = i === cars - 1 && cars > 1;
    const hasPanto = cars > 2 && (i === 2 || i === cars - 3);
    return (
      <g key={i} transform={`translate(${ox} 0)`}>
        {isTail ? (
          <g transform={`translate(${CAR_W} 0) scale(-1 1)`}>{car('head', i, true)}</g>
        ) : (
          car(isHead ? 'head' : 'mid', i)
        )}
        {hasPanto ? (
          <g>
            {/* 导流罩 + 低矮单臂受电弓 */}
            <path d="M118 12 Q122 6.5 132 6 L168 6 Q178 6.5 182 12 Z" fill="#E2E8F0" stroke="#A9B6C6" strokeWidth={0.8} />
            <g stroke="#475569" strokeWidth={1.3} strokeLinecap="round" fill="none">
              <path d={`M138 7 L158 ${PANTO_TOP + 7} L150 ${PANTO_TOP + 1}`} />
              <path d={`M140 ${PANTO_TOP + 1} H160`} strokeWidth={2} stroke="#334155" />
            </g>
          </g>
        ) : null}
        {i < cars - 1 ? (
          <rect x={CAR_W - 1} y={15} width={CAR_GAP + 2} height={46} rx={1.5} fill="#B8C4D2" />
        ) : null}
        {isTail ? <ellipse cx={CAR_W - 18} cy={50} rx={4} ry={1.6} fill="#F87171" /> : null}
      </g>
    );
  });

  return (
    <svg
      viewBox={`0 ${PANTO_TOP - 2} ${total} ${TRAIN_H - PANTO_TOP + 2}`}
      width={total}
      height={TRAIN_H - PANTO_TOP + 2}
      aria-hidden="true"
      className={className}
      style={lit ? { filter: 'drop-shadow(0 0 6px rgba(253, 230, 138, 0.3))', ...style } : style}
    >
      <defs>
        <linearGradient id={id('body')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.45" stopColor="#F4F7FB" />
          <stop offset="1" stopColor="#DCE4EE" />
        </linearGradient>
        <linearGradient id={id('skirt')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#38BDF8" />
          <stop offset="0.5" stopColor="#0EA5E9" />
          <stop offset="1" stopColor="#0369A1" />
        </linearGradient>
        <linearGradient id={id('cockpit')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3B5F89" />
          <stop offset="1" stopColor="#14284A" />
        </linearGradient>
        {lit ? (
          <linearGradient id={id('glass')} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFF7E0" />
            <stop offset="1" stopColor="#F6C96B" />
          </linearGradient>
        ) : (
          <linearGradient id={id('glass')} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#5B7FA6" />
            <stop offset="1" stopColor="#1B3253" />
          </linearGradient>
        )}
      </defs>
      {nodes}
    </svg>
  );
}
