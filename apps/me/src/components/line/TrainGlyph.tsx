export function TrainGlyph({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 46 16"
      width="46"
      height="16"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Pantograph */}
      <path d="M12 3 L15 0.8 L18 3" stroke="#0369A1" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M29 3 L32 0.8 L35 3" stroke="#0369A1" strokeWidth="1.1" strokeLinecap="round" />

      {/* Car 1 */}
      <path
        d="M3 3.5 H21 V12.5 H2 C1.4 12.5 1.2 11.4 1.6 10 L3 3.5 Z"
        fill="#FFFFFF"
        stroke="#0EA5E9"
        strokeWidth="1.2"
      />
      {/* Car 2 */}
      <path
        d="M23.5 3.5 H42.5 L44.3 10 C44.7 11.4 44.5 12.5 43.8 12.5 H23.5 V3.5 Z"
        fill="#FFFFFF"
        stroke="#0EA5E9"
        strokeWidth="1.2"
      />
      {/* Coupler */}
      <rect x="21" y="7" width="2.5" height="3.5" fill="#64748B" />

      {/* Blue Stripe */}
      <rect x="2.2" y="9" width="18.6" height="1.8" fill="#0EA5E9" />
      <rect x="23.7" y="9" width="20.4" height="1.8" fill="#0EA5E9" />

      {/* Windows */}
      <rect x="4.8" y="5" width="3.2" height="3" rx="0.6" fill="#BAE6FD" />
      <rect x="9.5" y="5" width="4.4" height="3" rx="0.6" fill="#BAE6FD" />
      <rect x="15.3" y="5" width="4" height="3" rx="0.6" fill="#BAE6FD" />

      <rect x="25.5" y="5" width="4" height="3" rx="0.6" fill="#BAE6FD" />
      <rect x="31" y="5" width="4.4" height="3" rx="0.6" fill="#BAE6FD" />
      <rect x="37" y="5" width="3.8" height="3" rx="0.6" fill="#BAE6FD" />

      {/* Wheels */}
      <circle cx="7" cy="14" r="1.4" fill="#334155" />
      <circle cx="16.5" cy="14" r="1.4" fill="#334155" />
      <circle cx="28.5" cy="14" r="1.4" fill="#334155" />
      <circle cx="38.5" cy="14" r="1.4" fill="#334155" />
    </svg>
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
