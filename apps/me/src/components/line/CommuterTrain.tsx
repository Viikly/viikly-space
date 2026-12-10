import { useId } from 'react';

/**
 * 晴空线 E-series 风格侧视通勤电车（SVG）。
 *
 * 不锈钢车体（反射天光的竖向渐变）+ 晴空青腰线 + 金色细线，
 * 每节车三扇双开门、连续侧窗、空调机组、单臂受电弓、转向架与车下设备箱。
 * 头车带流线型车头、挡风玻璃、前照灯与目的地 LED。
 *
 * 坐标系：每节车 CAR_W × TRAIN_H 单位，车顶在 y≈10，轨面在 y=TRAIN_H。
 */

export const CAR_W = 260;
export const CAR_GAP = 6;
export const TRAIN_H = 80;
/** 受电弓滑板高度（相对车顶向上伸出，用于对齐接触网） */
export const PANTO_TOP = -16;

interface CommuterTrainProps {
  cars?: number;
  /** 车头朝向：left 表示向左行驶（车头在左） */
  facing?: 'left' | 'right';
  /** 车轮是否转动 */
  running?: boolean;
  /** 目的地 LED 文字 */
  destination?: string;
  className?: string;
  style?: React.CSSProperties;
  /** 夜间亮灯：车窗透出暖色车厢灯光 */
  lit?: boolean;
  /** 车窗内容（如作品缩略图），按车厢索引返回 */
  renderWindow?: (carIndex: number) => React.ReactNode;
}

export function trainWidth(cars: number): number {
  return cars * CAR_W + (cars - 1) * CAR_GAP;
}

function Bogie({ x, running }: { x: number; running: boolean }) {
  return (
    <g>
      <rect x={x - 24} y={64} width={48} height={7} rx={2} fill="#334155" />
      <rect x={x - 6} y={62} width={12} height={5} rx={1} fill="#475569" />
      {[-14, 14].map((dx) => (
        <g key={dx} transform={`translate(${x + dx} 73)`}>
          <g className={running ? 'train-wheel-spin' : undefined}>
            <circle r={6.4} fill="#1E293B" />
            <circle r={4.6} fill="#64748B" />
            <path d="M-4.2 0 H4.2 M0 -4.2 V4.2" stroke="#1E293B" strokeWidth={1.1} />
            <circle r={1.4} fill="#CBD5E1" />
          </g>
        </g>
      ))}
      {/* 轴箱弹簧 */}
      <path
        d={`M${x - 20} 66 h4 M${x + 16} 66 h4`}
        stroke="#94A3B8"
        strokeWidth={1.2}
        strokeLinecap="round"
      />
    </g>
  );
}

function Door({ x, ids }: { x: number; ids: { glass: string } }) {
  return (
    <g>
      <rect x={x} y={17} width={28} height={46} rx={1.5} fill="none" stroke="#B6C3D1" strokeWidth={1} />
      <line x1={x + 14} y1={17} x2={x + 14} y2={63} stroke="#B6C3D1" strokeWidth={0.8} />
      {[x + 3, x + 17].map((wx) => (
        <rect key={wx} x={wx} y={21} width={8} height={18} rx={1.5} fill={`url(#${ids.glass})`} />
      ))}
    </g>
  );
}

function Windows({ x, w, ids }: { x: number; w: number; ids: { glass: string; sheen: string } }) {
  return (
    <g>
      <rect x={x} y={21} width={w} height={18} rx={2.5} fill={`url(#${ids.glass})`} />
      {/* 窗框中柱 */}
      {w > 30 ? (
        <rect x={x + w / 2 - 1} y={21} width={2} height={18} fill="#DCE4EE" />
      ) : null}
      {/* 天光反射斜光 */}
      <path
        d={`M${x + w * 0.18} 39 L${x + w * 0.38} 21 L${x + w * 0.5} 21 L${x + w * 0.3} 39 Z`}
        fill={`url(#${ids.sheen})`}
      />
    </g>
  );
}

export function CommuterTrain({
  cars = 4,
  facing = 'left',
  running = false,
  destination = '晴空 VK00',
  className,
  style,
  renderWindow,
  lit = false,
}: CommuterTrainProps) {
  const uid = useId().replace(/[:]/g, '');
  const ids = {
    body: `tb-${uid}`,
    glass: `tg-${uid}`,
    sheen: `ts-${uid}`,
    roof: `tr-${uid}`,
    shade: `tsh-${uid}`,
  };
  const total = trainWidth(cars);

  const carNodes = Array.from({ length: cars }, (_, i) => {
    const ox = i * (CAR_W + CAR_GAP);
    const isHead = i === 0;
    const isTail = i === cars - 1;
    const hasPanto = cars > 1 ? i === 1 || (cars > 4 && i === cars - 2) : true;

    // 车体轮廓：头车 / 尾车带流线车头，中间车为矩形
    const bodyPath = (() => {
      const L = isHead ? 'M36 10 Q30 10 26 13 L11 30 Q5 37 5 47 L5 60 Q5 64 11 64' : 'M2 10 L2 64';
      const R = isTail && cars > 1
        ? `L${CAR_W - 11} 64 Q${CAR_W - 5} 64 ${CAR_W - 5} 60 L${CAR_W - 5} 47 Q${CAR_W - 5} 37 ${CAR_W - 11} 30 L${CAR_W - 26} 13 Q${CAR_W - 30} 10 ${CAR_W - 36} 10 Z`
        : `L${CAR_W - 2} 64 L${CAR_W - 2} 10 Z`;
      return `${L} ${R}`;
    })();

    const doorXs = [46, 116, 186];
    const winSpans: Array<[number, number]> = [
      [isHead ? 40 : 10, isHead ? 0 : 30],
      [80, 30],
      [150, 30],
      [220, isTail && cars > 1 ? 0 : 32],
    ];

    return (
      <g key={i} transform={`translate(${ox} 0)`}>
        {/* 车下设备箱 */}
        <rect x={70} y={62} width={44} height={8} rx={1.5} fill="#475569" />
        <rect x={120} y={62} width={30} height={7} rx={1.5} fill="#52627A" />
        <rect x={156} y={62} width={36} height={8} rx={1.5} fill="#475569" />

        <Bogie x={44} running={running} />
        <Bogie x={CAR_W - 44} running={running} />

        {/* 车体 */}
        <path d={bodyPath} fill={`url(#${ids.body})`} />
        <path d={bodyPath} fill="none" stroke="#94A3B8" strokeOpacity={0.55} strokeWidth={0.8} />

        {/* 车顶 + 空调机组 */}
        <rect x={isHead ? 34 : 6} y={6} width={CAR_W - (isHead ? 40 : 12) - (isTail && cars > 1 ? 28 : 0)} height={5} rx={2.5} fill={`url(#${ids.roof})`} />
        <rect x={98} y={1.5} width={64} height={6} rx={2} fill="#E5EBF2" stroke="#A8B5C4" strokeWidth={0.8} />
        {[106, 116, 126, 136, 146].map((vx) => (
          <line key={vx} x1={vx} y1={3} x2={vx} y2={6} stroke="#A8B5C4" strokeWidth={0.8} />
        ))}

        {/* 单臂受电弓 */}
        {hasPanto ? (
          <g stroke="#475569" strokeWidth={1.4} strokeLinecap="round" fill="none">
            <rect x={176} y={4} width={22} height={3} rx={1} fill="#64748B" stroke="none" />
            <path d={`M182 5 L200 ${PANTO_TOP + 8} L188 ${PANTO_TOP + 1}`} />
            <path d={`M178 ${PANTO_TOP + 1} H198`} strokeWidth={2} stroke="#334155" />
          </g>
        ) : null}

        {/* 车窗 */}
        {winSpans
          .filter(([, w]) => w > 0)
          .map(([wx, w]) => (
            <Windows key={wx} x={wx} w={w} ids={ids} />
          ))}
        {renderWindow ? (
          <foreignObject x={80} y={21} width={100} height={18}>
            {renderWindow(i)}
          </foreignObject>
        ) : null}

        {/* 车门 */}
        {doorXs.map((dx) => (
          <Door key={dx} x={dx} ids={ids} />
        ))}

        {/* 腰线：晴空青 + 金色细线 */}
        <rect x={isHead ? 6 : 2} y={44} width={CAR_W - (isHead ? 6 : 4) - (isTail && cars > 1 ? 4 : 0)} height={5} fill="#0EA5E9" />
        <rect x={isHead ? 5.5 : 2} y={50} width={CAR_W - (isHead ? 5.5 : 4) - (isTail && cars > 1 ? 4 : 0)} height={1.4} fill="#F5B83D" />

        {/* 车号 */}
        <text
          x={CAR_W / 2 + 4}
          y={58.5}
          fontSize={4.2}
          fontFamily="JetBrains Mono, monospace"
          fill="#64748B"
          letterSpacing={0.4}
        >
          {`VK-${String(i + 1).padStart(2, '0')}`}
        </text>

        {/* 车头细节 */}
        {isHead ? (
          <g>
            <path d="M27.5 15.5 L13 31 Q11 34 11.5 38 L38 38 L38 15.5 Z" fill={`url(#${ids.glass})`} />
            <path d="M24 19 L17 27" stroke="#fff" strokeOpacity={0.55} strokeWidth={1.4} strokeLinecap="round" />
            <rect x={14} y={41} width={22} height={3} rx={1} fill="#0EA5E9" />
            <ellipse cx={10.5} cy={53} rx={3.2} ry={2.2} fill="#FFF7D6" />
            <ellipse cx={10.5} cy={53} rx={6} ry={4} fill="#FFF3B0" opacity={0.35} />
            <rect x={8} y={58} width={22} height={4} rx={1.5} fill="#64748B" />
            {/* 目的地 LED */}
            <rect x={42} y={12.5} width={32} height={6} rx={1} fill="#0F172A" />
            <text x={44} y={17.1} fontSize={4.2} fontFamily="JetBrains Mono, monospace" fill="#FDBA4C">
              {destination}
            </text>
          </g>
        ) : null}
        {isTail && cars > 1 ? (
          <g>
            <path
              d={`M${CAR_W - 27.5} 15.5 L${CAR_W - 13} 31 Q${CAR_W - 11} 34 ${CAR_W - 11.5} 38 L${CAR_W - 38} 38 L${CAR_W - 38} 15.5 Z`}
              fill={`url(#${ids.glass})`}
            />
            <ellipse cx={CAR_W - 10.5} cy={53} rx={2.6} ry={1.8} fill="#F87171" />
          </g>
        ) : null}

        {/* 车体底部阴影 */}
        <rect x={isHead ? 8 : 2} y={58} width={CAR_W - (isHead ? 8 : 4)} height={6} fill={`url(#${ids.shade})`} />

        {/* 贯通道 */}
        {!isTail ? (
          <g>
            <rect x={CAR_W} y={16} width={CAR_GAP} height={44} fill="#64748B" />
            {[18, 26, 34, 42, 50].map((gy) => (
              <line key={gy} x1={CAR_W} y1={gy} x2={CAR_W + CAR_GAP} y2={gy} stroke="#475569" strokeWidth={0.8} />
            ))}
          </g>
        ) : null}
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
      style={lit ? { filter: 'drop-shadow(0 0 6px rgba(253, 230, 138, 0.35))', ...style } : style}
    >
      <defs>
        <linearGradient id={ids.body} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.38" stopColor="#F1F5F9" />
          <stop offset="0.62" stopColor="#E2E8F0" />
          <stop offset="1" stopColor="#CBD5E1" />
        </linearGradient>
        {lit ? (
          <linearGradient id={ids.glass} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFF7E0" />
            <stop offset="0.55" stopColor="#FDE7A8" />
            <stop offset="1" stopColor="#F6C96B" />
          </linearGradient>
        ) : (
          <linearGradient id={ids.glass} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#5B7FA6" />
            <stop offset="0.45" stopColor="#2C4A6E" />
            <stop offset="1" stopColor="#1B3253" />
          </linearGradient>
        )}
        <linearGradient id={ids.sheen} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="0.5" stopColor="#E0F2FE" stopOpacity="0.45" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={ids.roof} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#CBD5E1" />
          <stop offset="1" stopColor="#94A3B8" />
        </linearGradient>
        <linearGradient id={ids.shade} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0F172A" stopOpacity="0" />
          <stop offset="1" stopColor="#0F172A" stopOpacity="0.12" />
        </linearGradient>
      </defs>
      <g transform={facing === 'right' ? `translate(${total} 0) scale(-1 1)` : undefined}>
        {carNodes}
      </g>
    </svg>
  );
}
