import { useEffect, useId, useState } from 'react';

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

/**
 * 插画版车厢（可选）。放入 public/images/train/ 后在这里填上路径即可启用；
 * 每张图是一节车厢的侧视图：透明底、车头朝左、上沿贴车顶、下沿贴车轮底，
 * 宽高比约 5.5:1（上沿含车端导流罩），不含受电弓（受电弓仍由 SVG 画，保证贴合接触网）。
 * 图片加载失败时自动回退到下面的 SVG 赛璐璐版。
 */
export const TRAIN_SPRITES: { head: string; mid: string; tail?: string } | null = {
  head: '/images/train/head.webp',
  mid: '/images/train/mid.webp',
};

/** 每节车厢占的宽度：插画车厢更长（约 5.5:1），SVG 兜底版会横向拉伸到同样宽度 */
export const SLOT_W = TRAIN_SPRITES ? 390 : CAR_W;

/** 插画上沿（含车端顶部导流罩）到轨面 */
const SPRITE_TOP = 8.8;

/** 插画里车窗左缘的位置（车厢坐标，0–SLOT_W），夜间在这些位置叠暖光 */
function spriteWindows(head: boolean): number[] {
  const [start, count, step] = head ? [157.2, 11, 17.14] : [51.7, 17, 17.2];
  return Array.from({ length: count }, (_, i) => start + i * step);
}
const SPRITE_H = TRAIN_H - SPRITE_TOP;

type SpriteState = 'idle' | 'loading' | 'ready' | 'failed';
let spriteState: SpriteState = 'idle';
const spriteListeners = new Set<() => void>();

function loadSprites() {
  if (!TRAIN_SPRITES || spriteState !== 'idle' || typeof Image === 'undefined') return;
  spriteState = 'loading';
  const urls = [TRAIN_SPRITES.head, TRAIN_SPRITES.mid, TRAIN_SPRITES.tail].filter(
    (u): u is string => Boolean(u)
  );
  let pending = urls.length;
  const done = (ok: boolean) => {
    if (spriteState !== 'loading') return;
    if (!ok) spriteState = 'failed';
    else if (--pending === 0) spriteState = 'ready';
    else return;
    spriteListeners.forEach((fn) => fn());
  };
  for (const url of urls) {
    const img = new Image();
    img.onload = () => done(true);
    img.onerror = () => done(false);
    img.src = url;
  }
}

function useSpritesReady(): boolean {
  const [ready, setReady] = useState(spriteState === 'ready');
  useEffect(() => {
    if (!TRAIN_SPRITES) return;
    const update = () => setReady(spriteState === 'ready');
    spriteListeners.add(update);
    loadSprites();
    update();
    return () => {
      spriteListeners.delete(update);
    };
  }, []);
  return ready;
}

export function trainWidth(cars: number): number {
  return cars * SLOT_W + (cars - 1) * CAR_GAP;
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
  const sprites = useSpritesReady() ? TRAIN_SPRITES : null;

  const car = (kind: 'head' | 'mid', index: number, mirrored = false) => {
    if (sprites) {
      const href = mirrored && sprites.tail ? sprites.tail : kind === 'head' ? sprites.head : sprites.mid;
      // 有专门尾车图时不再镜像（外层已做了镜像，这里再翻回来）
      const unflip = mirrored && sprites.tail;
      return (
        <g transform={unflip ? `translate(${SLOT_W} 0) scale(-1 1)` : undefined}>
          <image
            href={href}
            x={0}
            y={SPRITE_TOP}
            width={SLOT_W}
            height={SPRITE_H}
            preserveAspectRatio="none"
            style={lit ? { filter: 'brightness(0.7) saturate(0.85) hue-rotate(-6deg)' } : undefined}
          />
          {lit
            ? spriteWindows(kind === 'head' && !(mirrored && sprites.tail)).map((x) => (
                <rect
                  key={x}
                  x={x}
                  y={31.2}
                  width={9.6}
                  height={10.4}
                  rx={2.4}
                  fill="#FFD98A"
                  opacity={0.55}
                  style={{ mixBlendMode: 'screen' }}
                />
              ))
            : null}
        </g>
      );
    }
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
          {/* 赛璐璐分层：车顶受光面 → 天空反光带 → 腰部暗面（硬边） */}
          <rect x={0} y={12} width={CAR_W} height={3.2} fill="#FFFFFF" />
          <rect x={0} y={15.2} width={CAR_W} height={5.6} fill={`url(#${id('reflect')})`} />
          <rect x={0} y={38.5} width={CAR_W} height={6} fill={lit ? '#B9C4D8' : '#D5DFEB'} />
          {/* 下裙晴空青：两阶硬边 */}
          <rect x={0} y={46} width={CAR_W} height={18} fill={lit ? '#0B78B8' : '#22B0F0'} />
          <rect x={0} y={54.5} width={CAR_W} height={10} fill={lit ? '#075985' : '#0786C9'} />
          <rect x={0} y={46.2} width={CAR_W} height={0.9} fill="#FFFFFF" opacity={0.55} />
          <rect x={0} y={44.2} width={CAR_W} height={1.6} fill="#F5B83D" />
          {/* 车窗带上方的细青线 */}
          <rect x={0} y={36} width={CAR_W} height={1.2} fill="#0EA5E9" opacity={0.85} />
          {/* 底部接地阴影 */}
          <rect x={0} y={60.5} width={CAR_W} height={3} fill="#0B2A44" opacity={0.28} />
        </g>
        {/* 线稿描边 + 车顶边缘光 */}
        <path d={path} fill="none" stroke="#3B4E66" strokeOpacity={0.55} strokeWidth={0.9} />
        <path
          d={kind === 'head' ? `M${CAR_W} 12.6 L132 12.6 C104 12.6 82 15 62 23` : `M4 12.6 L${CAR_W - 4} 12.6`}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={1.1}
          strokeLinecap="round"
        />

        {/* 车窗：连续的深色玻璃带 + 窗框分隔 + 斜向高光 */}
        <rect
          x={winStart - 2}
          y={23.4}
          width={winEnd - winStart + 4}
          height={9.4}
          rx={2.4}
          fill={`url(#${id('glass')})`}
        />
        {windows.map((x) => (
          <rect key={x} x={x + 9.6} y={23.4} width={3} height={9.4} fill={lit ? '#E9D9B0' : '#EEF3F8'} />
        ))}
        {windows
          .filter((_, i) => i % 5 === 1)
          .map((x) => (
            <path
              key={`hl-${x}`}
              d={`M${x + 1} 32.4 L${x + 6} 23.8 L${x + 8.2} 23.8 L${x + 3.2} 32.4 Z`}
              fill="#FFFFFF"
              opacity={lit ? 0.18 : 0.42}
            />
          ))}
        <rect
          x={winStart - 2}
          y={23.4}
          width={winEnd - winStart + 4}
          height={2.2}
          rx={1.1}
          fill="#FFFFFF"
          opacity={lit ? 0.1 : 0.22}
        />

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
            <path d="M104 17.5 C94 19 86 21.5 78 25" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.4} strokeLinecap="round" fill="none" />
            <path d="M112 16.4 L118 16.2 L106 23 L100 23.6 Z" fill="#FFFFFF" opacity={0.35} />
            {/* 车鼻高光：一道硬边的月牙形反光 */}
            <path
              d="M60 26 C44 32 28 40 16 49 C26 43 40 36.5 58 30.5 Z"
              fill="#FFFFFF"
              opacity={0.9}
            />
            <path
              d="M48 41 C36 45 24 50.5 14 56 L20 58 C30 52 40 47 52 43 Z"
              fill="#0B2A44"
              opacity={0.12}
            />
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
    const ox = i * (SLOT_W + CAR_GAP);
    const isHead = i === 0;
    const isTail = i === cars - 1 && cars > 1;
    const hasPanto = cars > 2 && (i === 2 || i === cars - 3);
    return (
      <g key={i} transform={`translate(${ox} 0)`}>
        <g transform={!sprites && SLOT_W !== CAR_W ? `scale(${SLOT_W / CAR_W} 1)` : undefined}>
          {isTail ? (
            <g transform={`translate(${sprites ? SLOT_W : CAR_W} 0) scale(-1 1)`}>
              {car('head', i, true)}
            </g>
          ) : (
            car(isHead ? 'head' : 'mid', i)
          )}
        </g>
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
          <rect x={SLOT_W - 1} y={15} width={CAR_GAP + 2} height={46} rx={1.5} fill="#B8C4D2" />
        ) : null}
        {isTail && !sprites ? <ellipse cx={SLOT_W - 18} cy={50} rx={4} ry={1.6} fill="#F87171" /> : null}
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
        <linearGradient id={id('reflect')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={lit ? '#C7D3EA' : '#D7EEFC'} />
          <stop offset="1" stopColor={lit ? '#E3E8F2' : '#F4FAFF'} />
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
            <stop offset="0" stopColor="#6E9CC8" />
            <stop offset="0.45" stopColor="#36597F" />
            <stop offset="0.46" stopColor="#24405F" />
            <stop offset="1" stopColor="#1A3050" />
          </linearGradient>
        )}
      </defs>
      {nodes}
    </svg>
  );
}
