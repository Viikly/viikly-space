import { wrapHour } from '../../lib/skyClock';

/**
 * 看板娘周边氛围层，让立绘融入天空场景：
 *  - 背后：随时段变色的柔光圆盘 + 两条倾斜的轨道环（呼应晴空线路线图），环上有小站点
 *  - 前景：从吉他处飘出的音符与闪光（K-ON 的“演奏中”气氛）
 *  - 立绘本身：按时段叠加轮廓光（rim light），与天空光色一致
 */

export interface AuraTone {
  glow: string;
  rim: string;
  ring: string;
}

export function auraTone(hour: number): AuraTone {
  const h = wrapHour(hour);
  if (h >= 5 && h < 9)
    return {
      glow: 'rgba(255, 214, 170, 0.75)',
      rim: 'rgba(255, 220, 180, 0.95)',
      ring: 'rgba(245, 184, 61, 0.55)',
    };
  if (h >= 9 && h < 16.5)
    return {
      glow: 'rgba(255, 255, 255, 0.75)',
      rim: 'rgba(255, 255, 255, 0.95)',
      ring: 'rgba(14, 165, 233, 0.5)',
    };
  if (h >= 16.5 && h < 20)
    return {
      glow: 'rgba(255, 200, 170, 0.75)',
      rim: 'rgba(255, 196, 160, 0.95)',
      ring: 'rgba(244, 114, 182, 0.45)',
    };
  return {
    glow: 'rgba(180, 210, 255, 0.6)',
    rim: 'rgba(196, 220, 255, 0.95)',
    ring: 'rgba(125, 211, 252, 0.5)',
  };
}

/** 立绘的 CSS filter：轮廓光 + 落地投影 */
export function rimFilter(tone: AuraTone): string {
  return [
    `drop-shadow(0 0 1.5px ${tone.rim})`,
    `drop-shadow(0 0 10px ${tone.glow})`,
    'drop-shadow(0 18px 24px rgba(14, 60, 110, 0.22))',
  ].join(' ');
}

const ORBIT_PATH = 'M380,150 A180,54 0 1,1 20,150 A180,54 0 1,1 380,150';

const NOTES = [
  { glyph: 'note', x: 62, y: 44, dx: 70, dy: -150, delay: 0, size: 30 },
  { glyph: 'beam', x: 70, y: 40, dx: 110, dy: -120, delay: 1.6, size: 34 },
  { glyph: 'note', x: 58, y: 48, dx: 30, dy: -190, delay: 3.1, size: 26 },
  { glyph: 'beam', x: 66, y: 46, dx: 140, dy: -90, delay: 4.4, size: 28 },
  { glyph: 'note', x: 74, y: 38, dx: 60, dy: -170, delay: 5.6, size: 24 },
] as const;

const SPARKS = [
  { x: 8, y: 20, delay: 0, size: 18 },
  { x: 92, y: 14, delay: 1.2, size: 14 },
  { x: 100, y: 52, delay: 2.3, size: 20 },
  { x: 4, y: 58, delay: 3.1, size: 12 },
  { x: 46, y: 2, delay: 4.0, size: 15 },
  { x: 24, y: 86, delay: 2.0, size: 11 },
  { x: 84, y: 78, delay: 3.6, size: 13 },
] as const;

function NoteGlyph({ kind, size, color }: { kind: 'note' | 'beam'; size: number; color: string }) {
  return kind === 'note' ? (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M14 3v11.2a3.6 3.6 0 1 1-2-3.2V3h2z" fill={color} />
      <path
        d="M14 3c2 1.5 4.5 2 6 4.5"
        stroke={color}
        strokeWidth="1.8"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 6l12-3v12.2a3.2 3.2 0 1 1-2-3V7.2L10 9.2v8a3.2 3.2 0 1 1-2-3V6z" fill={color} />
    </svg>
  );
}

function Sparkle({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M10 0 C11 7 13 9 20 10 C13 11 11 13 10 20 C9 13 7 11 0 10 C7 9 9 7 10 0Z"
        fill={color}
      />
    </svg>
  );
}

export function MascotAuraBack({ tone, ringY = 0.55 }: { tone: AuraTone; ringY?: number }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {/* 柔光圆盘 */}
      <div
        className="absolute top-[8%] left-1/2 aspect-square w-[150%] -translate-x-1/2 rounded-full"
        style={{
          background: `radial-gradient(circle, ${tone.glow} 0%, ${tone.glow.replace(/[\d.]+\)$/, '0.18)')} 38%, transparent 66%)`,
        }}
      />
      <OrbitRing tone={tone} half="back" ringY={ringY} />
    </div>
  );
}

/**
 * 立体轨道环：同一个倾斜椭圆画两次，
 * back 只保留上半弧（在立绘之后，被人物遮挡），front 只保留下半弧（压在人物前面）。
 * 环上的站点沿椭圆运动，经过前半弧时自然出现在人物前方。
 */
function OrbitRing({
  tone,
  half,
  ringY,
}: {
  tone: AuraTone;
  half: 'back' | 'front';
  ringY: number;
}) {
  const clipId = `aura-clip-${half}`;
  return (
    <svg
      className="absolute left-1/2 w-[190%] -translate-x-1/2 -translate-y-1/2 overflow-visible"
      style={{ top: `${ringY * 100}%` }}
      viewBox="0 0 400 300"
    >
      <defs>
        <clipPath id={clipId}>
          {half === 'back' ? (
            <rect x="-100" y="-200" width="600" height="350" />
          ) : (
            <rect x="-100" y="150" width="600" height="350" />
          )}
        </clipPath>
      </defs>
      <g transform="rotate(-14 200 150)">
        <g clipPath={`url(#${clipId})`}>
          <ellipse
            className="aura-orbit"
            cx="200"
            cy="150"
            rx="180"
            ry="54"
            fill="none"
            stroke={tone.ring}
            strokeWidth={half === 'front' ? 2.4 : 2}
            strokeDasharray="3 8"
          />
          <ellipse
            cx="200"
            cy="150"
            rx="150"
            ry="40"
            fill="none"
            stroke="rgba(255,255,255,0.9)"
            strokeWidth={half === 'front' ? 1.8 : 1.4}
            opacity={half === 'front' ? 0.95 : 0.7}
          />
          <circle r="5" fill="#fff" stroke="#0EA5E9" strokeWidth="2.4">
            <animateMotion dur="18s" repeatCount="indefinite" path={ORBIT_PATH} />
          </circle>
          <circle r="4" fill="#fff" stroke="#F59E0B" strokeWidth="2.2">
            <animateMotion dur="18s" begin="-9s" repeatCount="indefinite" path={ORBIT_PATH} />
          </circle>
        </g>
      </g>
    </svg>
  );
}

export function MascotAuraFront({ tone, ringY = 0.55 }: { tone: AuraTone; ringY?: number }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <OrbitRing tone={tone} half="front" ringY={ringY} />
      {NOTES.map((n, i) => (
        <span
          key={i}
          className="aura-note absolute"
          style={
            {
              left: `${n.x}%`,
              top: `${n.y}%`,
              animationDelay: `${n.delay}s`,
              '--dx': `${n.dx}px`,
              '--dy': `${n.dy}px`,
              filter:
                'drop-shadow(0 0 1px rgba(3, 105, 161, 0.9)) drop-shadow(0 3px 6px rgba(14, 80, 140, 0.3))',
            } as React.CSSProperties
          }
        >
          <NoteGlyph kind={n.glyph} size={n.size} color={i % 2 ? '#38BDF8' : '#FFFFFF'} />
        </span>
      ))}
      {SPARKS.map((s, i) => (
        <span
          key={i}
          className="aura-spark absolute"
          style={{
            left: `${s.x}%`,
            top: `${s.y}%`,
            animationDelay: `${s.delay}s`,
          }}
        >
          <Sparkle size={s.size} color={i % 2 ? '#FDE68A' : tone.rim} />
        </span>
      ))}
    </div>
  );
}
