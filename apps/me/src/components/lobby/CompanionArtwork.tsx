export function ObservatoryCompanionArtwork({
  label,
  withOrbit = true,
}: {
  label: string;
  /** 由外层 MascotAura 提供立体轨道环时关闭自带的平面轨道 */
  withOrbit?: boolean;
}) {
  return (
    <div
      data-hero-mascot-placeholder="true"
      className="relative flex h-[230px] w-[230px] items-center justify-center sm:h-[268px] sm:w-[268px] md:h-[310px] md:w-[310px] lg:h-[348px] lg:w-[348px]"
    >
      <svg
        viewBox="0 0 320 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full drop-shadow-[0_20px_32px_rgba(14,165,233,0.22)]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="prismCoreGlow" cx="50%" cy="46%" r="50%">
            <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#BAE6FD" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
          </radialGradient>
          <linearGradient
            id="prismFacetTop"
            x1="110"
            y1="54"
            x2="210"
            y2="178"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="48%" stopColor="#E0F2FE" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
          <linearGradient
            id="prismFacetLeft"
            x1="88"
            y1="112"
            x2="160"
            y2="254"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#F0F9FF" />
            <stop offset="100%" stopColor="#7DD3FC" />
          </linearGradient>
          <linearGradient
            id="prismFacetRight"
            x1="160"
            y1="112"
            x2="232"
            y2="254"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#0284C7" />
          </linearGradient>
          <linearGradient
            id="orbitalRibbon"
            x1="56"
            y1="210"
            x2="264"
            y2="112"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.15" />
            <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.45" />
          </linearGradient>
        </defs>

        <circle cx="160" cy="154" r="118" fill="url(#prismCoreGlow)" />

        {withOrbit ? (
          <>
            <circle
              cx="160"
              cy="154"
              r="102"
              stroke="rgba(14, 165, 233, 0.24)"
              strokeWidth="1.2"
              strokeDasharray="6 6"
            />
            <ellipse
              cx="160"
              cy="160"
              rx="124"
              ry="44"
              transform="rotate(-18 160 160)"
              stroke="url(#orbitalRibbon)"
              strokeWidth="2.2"
            />
          </>
        ) : null}

        <polygon
          points="160,48 222,148 160,256 98,148"
          fill="#FFFFFF"
          fillOpacity="0.9"
          stroke="#BAE6FD"
          strokeWidth="2"
        />
        <polygon points="160,48 222,148 160,174" fill="url(#prismFacetTop)" fillOpacity="0.95" />
        <polygon points="160,48 98,148 160,174" fill="url(#prismFacetLeft)" fillOpacity="0.92" />
        <polygon points="160,174 222,148 160,256" fill="url(#prismFacetRight)" fillOpacity="0.88" />
        <polygon points="160,174 98,148 160,256" fill="#E0F2FE" fillOpacity="0.85" />

        <line
          x1="160"
          y1="48"
          x2="160"
          y2="256"
          stroke="#FFFFFF"
          strokeWidth="1.8"
          strokeOpacity="0.9"
        />
        <line
          x1="98"
          y1="148"
          x2="222"
          y2="148"
          stroke="#FFFFFF"
          strokeWidth="1.5"
          strokeOpacity="0.85"
        />
        <circle cx="160" cy="148" r="9" fill="#FFFFFF" stroke="#0EA5E9" strokeWidth="2.2" />
        <circle cx="160" cy="148" r="3.5" fill="#0EA5E9" />

        {withOrbit ? (
          <>
            <g transform="translate(248 98)">
              <rect
                x="-12"
                y="-12"
                width="24"
                height="24"
                rx="7"
                fill="#FFFFFF"
                stroke="#BAE6FD"
                strokeWidth="1.6"
              />
              <circle cx="0" cy="0" r="4.5" fill="#0EA5E9" />
            </g>
            <g transform="translate(68 202)">
              <rect
                x="-10"
                y="-10"
                width="20"
                height="20"
                rx="6"
                fill="#FFFFFF"
                stroke="#BAE6FD"
                strokeWidth="1.6"
              />
              <circle cx="0" cy="0" r="3.5" fill="#F59E0B" />
            </g>
          </>
        ) : null}

        <path d="M96 82 L99 90 L107 93 L99 96 L96 104 L93 96 L85 93 L93 90 Z" fill="#FBBF24" />
        <path
          d="M226 218 L228.5 224 L234.5 226.5 L228.5 229 L226 235 L223.5 229 L217.5 226.5 L223.5 224 Z"
          fill="#38BDF8"
        />
      </svg>

      {/* 外层已有车内广播信息栏显示名字时，不再重复显示铭牌 */}
      {withOrbit ? (
        <div className="font-mono-tech pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-sky-200/90 bg-white/92 px-3 py-1 text-[10px] font-semibold tracking-widest text-sky-700 shadow-xs backdrop-blur-sm">
          {label} // STANDBY
        </div>
      ) : null}
    </div>
  );
}
