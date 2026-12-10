import { BulletTrain, PANTO_TOP, TRAIN_H, trainWidth } from './BulletTrain';

const GLYPH_W = 80;
const GLYPH_H = (GLYPH_W * (TRAIN_H - PANTO_TOP + 2)) / trainWidth(2);

export function TrainGlyph({ className = '' }: { className?: string }) {
  // 导航条上的小电车：复用正式车体（2 节编组），保证与 Hero 中的电车一致
  return (
    <BulletTrain
      cars={2}
      className={className}
      style={{ width: GLYPH_W, height: GLYPH_H, overflow: 'visible', display: 'block' }}
    />
  );
}

export function TrainSweep({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1400 120"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Pantographs */}
      <path d="M195 16 L220 4 L245 16 M205 16 L220 8 L235 16" stroke="#0369A1" strokeWidth="3" />
      <path d="M545 16 L570 4 L595 16 M555 16 L570 8 L585 16" stroke="#0369A1" strokeWidth="3" />
      <path d="M905 16 L930 4 L955 16 M915 16 L930 8 L945 16" stroke="#0369A1" strokeWidth="3" />

      {/* Car 1 (Streamlined Leading Car moving Left) */}
      <g>
        <path
          d="M72 18 H345 V94 H22 C10 94 6 82 14 66 C26 40 44 18 72 18 Z"
          fill="#FFFFFF"
          stroke="#0EA5E9"
          strokeWidth="3"
        />
        {/* Blue Belt + Thin Sky Accent */}
        <path d="M18 66 H344 V77 H14 Z" fill="#0EA5E9" />
        <path d="M15 80 H344 V83 H14 Z" fill="#38BDF8" />
        {/* Headlight + Cab Window */}
        <circle cx="24" cy="72" r="4.5" fill="#FDE047" />
        <path d="M46 32 H82 V58 H32 C37 46 41 38 46 32 Z" fill="#BAE6FD" stroke="#7DD3FC" strokeWidth="1.5" />
        {/* Passenger Windows with Glass Reflection */}
        {[106, 158, 224, 276].map((wx) => (
          <g key={wx}>
            <rect x={wx} y="32" width="40" height="26" rx="4" fill="#E0F2FE" stroke="#7DD3FC" strokeWidth="1.5" />
            <path d={`M${wx + 6} 34 L${wx + 16} 34 L${wx + 8} 56 L${wx + 2} 56 Z`} fill="#FFFFFF" opacity="0.65" />
          </g>
        ))}
        {/* Doors */}
        <rect x="200" y="30" width="16" height="58" rx="2" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1.5" />
        <rect x="322" y="30" width="16" height="58" rx="2" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1.5" />
      </g>

      {/* Cars 2, 3, 4 */}
      {[356, 706, 1056].map((offsetX, carIdx) => (
        <g key={offsetX}>
          {/* Accordion Coupler */}
          <rect x={offsetX - 11} y="24" width="11" height="66" fill="#94A3B8" />
          <rect
            x={offsetX}
            y="18"
            width="338"
            height="76"
            rx={carIdx === 2 ? '12' : '4'}
            fill="#FFFFFF"
            stroke="#0EA5E9"
            strokeWidth="3"
          />
          <rect x={offsetX + 1} y="66" width="336" height="11" fill="#0EA5E9" />
          <rect x={offsetX + 1} y="80" width="336" height="3" fill="#38BDF8" />
          {[28, 80, 152, 204, 256].map((dx) => {
            const wx = offsetX + dx;
            return (
              <g key={wx}>
                <rect x={wx} y="32" width="40" height="26" rx="4" fill="#E0F2FE" stroke="#7DD3FC" strokeWidth="1.5" />
                <path
                  d={`M${wx + 6} 34 L${wx + 16} 34 L${wx + 8} 56 L${wx + 2} 56 Z`}
                  fill="#FFFFFF"
                  opacity="0.65"
                />
              </g>
            );
          })}
          <rect x={offsetX + 128} y="30" width="16" height="58" rx="2" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1.5" />
          <rect x={offsetX + 306} y="30" width="16" height="58" rx="2" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1.5" />
        </g>
      ))}

      {/* Bogies & Wheels */}
      {[68, 286, 412, 632, 762, 982, 1112, 1326].map((bx) => (
        <g key={bx}>
          <rect x={bx - 22} y="94" width="44" height="10" rx="4" fill="#475569" />
          <circle cx={bx - 13} cy="107" r="7" fill="#1E293B" stroke="#94A3B8" strokeWidth="2" />
          <circle cx={bx + 13} cy="107" r="7" fill="#1E293B" stroke="#94A3B8" strokeWidth="2" />
        </g>
      ))}
    </svg>
  );
}
