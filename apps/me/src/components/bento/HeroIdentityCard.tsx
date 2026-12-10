import { AnimatePresence, motion, useMotionValue, useSpring } from 'framer-motion';
import { ArrowDown, Check, Copy, MapPin, MessageCircleHeart, Sparkles } from 'lucide-react';
import type { MouseEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_MASCOT_DIALOGUES, type ProfileConfig } from '@viikly/shared';
import { SPRING_GENTLE, SPRING_SNAPPY } from '../fui/MotionTokens';

type HeroSkyTint = 'dawn' | 'clear' | 'sunset' | 'rain' | 'afterschool';

interface HeroIdentityCardProps {
  profile: ProfileConfig;
  emailAddress?: string;
  skyMode?: HeroSkyTint;
  onExploreWorks?: () => void;
  onMascotReact?: () => void;
}

const WEDGE_STOPS: Record<HeroSkyTint, [string, string, string]> = {
  dawn: ['rgba(224, 231, 255, 0.9)', 'rgba(238, 242, 255, 0.85)', 'rgba(250, 232, 255, 0.72)'],
  clear: ['rgba(224, 242, 254, 0.92)', 'rgba(240, 249, 255, 0.88)', 'rgba(236, 254, 255, 0.72)'],
  sunset: ['rgba(255, 237, 213, 0.9)', 'rgba(254, 243, 199, 0.85)', 'rgba(252, 231, 243, 0.72)'],
  rain: ['rgba(207, 250, 254, 0.9)', 'rgba(224, 242, 254, 0.86)', 'rgba(236, 254, 255, 0.75)'],
  afterschool: ['rgba(254, 243, 199, 0.92)', 'rgba(254, 249, 195, 0.86)', 'rgba(224, 242, 254, 0.7)'],
};

const STATUS_DOT: Record<ProfileConfig['statusState'], { label: string; color: string }> = {
  ONLINE: { label: '在线活跃中', color: 'bg-emerald-500' },
  BUILDING: { label: '专注创作中', color: 'bg-amber-500' },
  AWAY: { label: '休息充电中', color: 'bg-slate-400' },
};

const PARALLAX_SPRING = { stiffness: 130, damping: 22, mass: 0.75 };

interface ParticleBurst {
  id: number;
  glyph: string;
  dx: number;
  dy: number;
  rot: number;
}

const BURST_GLYPHS = ['✦', '◇', '♪', '✧', '○'];

export function ObservatoryCompanionArtwork({ label }: { label: string }) {
  return (
    <div
      data-hero-mascot-placeholder="true"
      className="animate-tachie-breathe relative flex h-[230px] w-[230px] items-center justify-center sm:h-[268px] sm:w-[268px] md:h-[310px] md:w-[310px] lg:h-[348px] lg:w-[348px]"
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
          <linearGradient id="prismFacetTop" x1="110" y1="54" x2="210" y2="178" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="48%" stopColor="#E0F2FE" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
          <linearGradient id="prismFacetLeft" x1="88" y1="112" x2="160" y2="254" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F0F9FF" />
            <stop offset="100%" stopColor="#7DD3FC" />
          </linearGradient>
          <linearGradient id="prismFacetRight" x1="160" y1="112" x2="232" y2="254" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#0284C7" />
          </linearGradient>
          <linearGradient id="orbitalRibbon" x1="56" y1="210" x2="264" y2="112" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.15" />
            <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.45" />
          </linearGradient>
        </defs>

        {/* Soft luminous aura */}
        <circle cx="160" cy="154" r="118" fill="url(#prismCoreGlow)" />

        {/* FUI Calibration Arcs */}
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

        {/* Faceted Clear-Sky Observatory Prism */}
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

        {/* Inner specular lines & core spark */}
        <line x1="160" y1="48" x2="160" y2="256" stroke="#FFFFFF" strokeWidth="1.8" strokeOpacity="0.9" />
        <line x1="98" y1="148" x2="222" y2="148" stroke="#FFFFFF" strokeWidth="1.5" strokeOpacity="0.85" />
        <circle cx="160" cy="148" r="9" fill="#FFFFFF" stroke="#0EA5E9" strokeWidth="2.2" />
        <circle cx="160" cy="148" r="3.5" fill="#0EA5E9" />

        {/* Companion Satellite Nodes */}
        <g transform="translate(248 98)">
          <rect x="-12" y="-12" width="24" height="24" rx="7" fill="#FFFFFF" stroke="#BAE6FD" strokeWidth="1.6" />
          <circle cx="0" cy="0" r="4.5" fill="#0EA5E9" />
        </g>
        <g transform="translate(68 202)">
          <rect x="-10" y="-10" width="20" height="20" rx="6" fill="#FFFFFF" stroke="#BAE6FD" strokeWidth="1.6" />
          <circle cx="0" cy="0" r="3.5" fill="#F59E0B" />
        </g>

        {/* Subtle 4-point star reflections */}
        <path d="M96 82 L99 90 L107 93 L99 96 L96 104 L93 96 L85 93 L93 90 Z" fill="#FBBF24" />
        <path d="M226 218 L228.5 224 L234.5 226.5 L228.5 229 L226 235 L223.5 229 L217.5 226.5 L223.5 224 Z" fill="#38BDF8" />
      </svg>

      {/* FUI Standby Telemetry Pill */}
      <div className="font-mono-tech pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-sky-200/90 bg-white/92 px-3 py-1 text-[10px] font-semibold tracking-widest text-sky-700 shadow-xs backdrop-blur-sm">
        {label} // STANDBY
      </div>
    </div>
  );
}

export function HeroIdentityCard({
  profile,
  emailAddress,
  skyMode = 'clear',
  onExploreWorks,
  onMascotReact,
}: HeroIdentityCardProps) {
  const [copied, setCopied] = useState(false);
  const [dialogueIdx, setDialogueIdx] = useState(0);
  const [bubbleVisible, setBubbleVisible] = useState(false);
  const [bounceSeq, setBounceSeq] = useState(0);
  const [noteBursts, setNoteBursts] = useState<ParticleBurst[]>([]);
  const [imageError, setImageError] = useState(false);
  const bubbleTimerRef = useRef<number | null>(null);

  const mascotEnabled = profile.mascotEnabled ?? true;
  const mascotImageSrc = (profile.mascotImageUrl || '').trim();
  const mascotLabel = (profile.mascotName || '').trim() || 'Observatory Guide';
  const hasValidCustomImage = Boolean(mascotImageSrc) && !imageError;

  const dialogues =
    profile.dialogues && profile.dialogues.length > 0 ? profile.dialogues : DEFAULT_MASCOT_DIALOGUES;

  useEffect(() => {
    setImageError(false);
  }, [mascotImageSrc]);

  useEffect(() => {
    return () => {
      if (bubbleTimerRef.current !== null) window.clearTimeout(bubbleTimerRef.current);
    };
  }, []);

  const triggerMascotReaction = () => {
    onMascotReact?.();
    setBounceSeq((prev) => prev + 1);
    setDialogueIdx((prev) => (bubbleVisible ? (prev + 1) % dialogues.length : prev % dialogues.length));
    setBubbleVisible(true);

    if (bubbleTimerRef.current !== null) {
      window.clearTimeout(bubbleTimerRef.current);
    }
    bubbleTimerRef.current = window.setTimeout(() => {
      setBubbleVisible(false);
    }, 4600);

    const seedBase = Date.now();
    const spawned: ParticleBurst[] = Array.from({ length: 5 }, (_, idx) => ({
      id: seedBase + idx,
      glyph: BURST_GLYPHS[idx % BURST_GLYPHS.length],
      dx: (idx - 2) * 26 + (Math.random() - 0.5) * 14,
      dy: -62 - idx * 12 - Math.random() * 20,
      rot: (idx - 2) * 12,
    }));
    setNoteBursts((prev) => [...prev.slice(-10), ...spawned]);
    window.setTimeout(() => {
      setNoteBursts((prev) => prev.filter((item) => item.id < seedBase || item.id >= seedBase + 5));
    }, 1150);
  };

  // Back plane (sky-cyan backdrop & rotating halo) moves inversely to cursor
  const rawBackX = useMotionValue(0);
  const rawBackY = useMotionValue(0);
  const backX = useSpring(rawBackX, PARALLAX_SPRING);
  const backY = useSpring(rawBackY, PARALLAX_SPRING);

  // Mid plane (upright mascot stage) moves smoothly with cursor — NO tilt
  const rawMidX = useMotionValue(0);
  const rawMidY = useMotionValue(0);
  const midX = useSpring(rawMidX, PARALLAX_SPRING);
  const midY = useSpring(rawMidY, PARALLAX_SPRING);

  // Front plane (sunlit sparkles) moves deeper for 3-layer depth
  const rawFrontX = useMotionValue(0);
  const rawFrontY = useMotionValue(0);
  const frontX = useSpring(rawFrontX, PARALLAX_SPRING);
  const frontY = useSpring(rawFrontY, PARALLAX_SPRING);

  const handleStageMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5;

    rawBackX.set(-nx * 14);
    rawBackY.set(-ny * 8);
    rawMidX.set(nx * 10);
    rawMidY.set(ny * 4);
    rawFrontX.set(nx * 20);
    rawFrontY.set(ny * 12);
  };

  const handleStageLeave = () => {
    rawBackX.set(0);
    rawBackY.set(0);
    rawMidX.set(0);
    rawMidY.set(0);
    rawFrontX.set(0);
    rawFrontY.set(0);
  };

  const handleCopyEmail = async () => {
    if (!emailAddress) return;
    try {
      await navigator.clipboard.writeText(emailAddress);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const statusMeta = STATUS_DOT[profile.statusState];
  const wedgeStops = WEDGE_STOPS[skyMode];

  return (
    <section
      id="identity"
      data-hero-frame="true"
      onMouseMove={handleStageMove}
      onMouseLeave={handleStageLeave}
      className="obs-glass-strong relative z-10 scroll-mt-24 overflow-hidden rounded-3xl border"
    >
      {/* Back Plane: Narrowed Right Skewed Architectural Sky Zone */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {mascotEnabled ? (
          <div className="absolute inset-x-0 top-0 h-[370px] bg-gradient-to-b from-sky-50/85 via-sky-50/40 to-white/75 sm:h-[400px] md:hidden" />
        ) : null}

        <motion.div
          style={{ x: backX, y: backY }}
          className={`absolute -top-6 -right-6 -bottom-6 hidden md:block ${
            mascotEnabled ? 'w-[43%] lg:w-[41%] xl:w-[40%]' : 'w-[24%] lg:w-[22%]'
          }`}
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full">
            <defs>
              <linearGradient id="heroSkyWedge" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={wedgeStops[0]} />
                <stop offset="55%" stopColor={wedgeStops[1]} />
                <stop offset="100%" stopColor={wedgeStops[2]} />
              </linearGradient>
            </defs>
            <polygon points="16,0 100,0 100,100 0,100" fill="url(#heroSkyWedge)" />
            <line
              x1="16"
              y1="0"
              x2="0"
              y2="100"
              stroke="rgba(56, 189, 248, 0.35)"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </motion.div>

        <div className="font-mono-tech absolute bottom-5 left-7 select-none text-5xl font-black italic leading-none tracking-tighter text-sky-900/[0.032] sm:text-7xl">
          {profile.name.toUpperCase()}
        </div>
      </div>

      {/* Main Content + Adaptive Mascot Stage */}
      <div
        className={`relative z-10 grid grid-cols-1 items-center gap-0 md:grid-cols-12 ${
          mascotEnabled ? 'md:min-h-[455px] lg:min-h-[505px] xl:min-h-[535px]' : ''
        }`}
      >
        {/* Left Editorial Profile + Visual Novel Dialogue Bubble */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={SPRING_GENTLE}
          className={`relative z-10 order-2 p-5 sm:p-8 md:order-1 md:py-8 md:pr-8 md:pl-8 lg:py-10 lg:pr-12 lg:pl-11 ${
            mascotEnabled ? 'md:col-span-7' : 'md:col-span-12'
          }`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="anime-skew inline-flex items-center bg-sky-500 px-3.5 py-1 text-xs font-semibold tracking-wider text-white shadow-xs">
              <span className="anime-unskew font-mono-tech inline-flex items-center gap-1.5">
                <Sparkles className="h-3 w-3" />
                PROFILE · {profile.handle}
              </span>
            </span>

            {profile.location ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-sky-100 bg-sky-50/85 px-3 py-1 text-xs font-medium text-sky-800">
                <MapPin className="h-3 w-3 text-sky-500" />
                {profile.location}
              </span>
            ) : null}
          </div>

          <h1 className="font-editorial mt-4 max-w-lg text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            {profile.name}
          </h1>

          <div
            className={`mt-3 flex flex-wrap gap-2 ${mascotEnabled ? 'max-w-lg' : 'max-w-3xl'}`}
          >
            {profile.roles.map((role) => (
              <span
                key={role}
                className="rounded-full border border-sky-200/80 bg-white px-3 py-0.5 text-xs font-medium text-sky-900 shadow-2xs"
              >
                {role}
              </span>
            ))}
          </div>

          <p
            className={`mt-4 text-sm leading-relaxed text-slate-600 sm:text-[15.5px] ${
              mascotEnabled ? 'max-w-lg' : 'max-w-3xl'
            }`}
          >
            {profile.bio}
          </p>

          {/* Visual Novel Status Dialogue Bubble */}
          <div
            className={`mt-5 rounded-2xl border border-sky-200/80 bg-gradient-to-r from-sky-50/90 via-white to-white p-4 shadow-[0_8px_24px_-16px_rgba(14,165,233,0.3)] ${
              mascotEnabled ? 'max-w-lg' : 'max-w-2xl'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-sky-700">
                <MessageCircleHeart className="h-4 w-4 text-sky-500" />
                <span>此刻状态</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200/80">
                <span className="relative flex h-2 w-2">
                  <span
                    className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${statusMeta.color}`}
                  />
                  <span className={`relative inline-flex h-2 w-2 rounded-full ${statusMeta.color}`} />
                </span>
                {statusMeta.label}
              </span>
            </div>

            <p className="mt-1.5 text-sm font-medium text-slate-800">
              「{profile.statusText || '正在晴空之下打磨新的小作品。'}」
            </p>

            {profile.motto ? (
              <p className="mt-1 text-xs italic text-slate-400">“{profile.motto}”</p>
            ) : null}
          </div>

          {/* Skewed Daylight Sweep CTAs */}
          <div className="mt-6 flex flex-wrap items-center gap-3.5">
            {onExploreWorks ? (
              <button
                type="button"
                onClick={onExploreWorks}
                className="anime-btn-sweep anime-skew inline-flex items-center rounded-xl border border-sky-500 bg-sky-50/75 px-5 py-2.5 text-xs font-semibold tracking-wider text-sky-700"
              >
                <span className="anime-unskew inline-flex items-center gap-2">
                  <span>进入造物工坊</span>
                  <ArrowDown className="h-3.5 w-3.5 -rotate-90" />
                </span>
              </button>
            ) : (
              <a
                href="#works"
                className="anime-btn-sweep anime-skew inline-flex items-center rounded-xl border border-sky-500 bg-sky-50/75 px-5 py-2.5 text-xs font-semibold tracking-wider text-sky-700"
              >
                <span className="anime-unskew inline-flex items-center gap-2">
                  <span>浏览作品画廊</span>
                  <ArrowDown className="h-3.5 w-3.5" />
                </span>
              </a>
            )}

            {emailAddress ? (
              <button
                type="button"
                onClick={handleCopyEmail}
                className="anime-btn-sweep anime-btn-sweep-warm anime-skew inline-flex items-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold tracking-wider text-slate-700"
              >
                <span className="anime-unskew inline-flex items-center gap-2">
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                      <span>已复制 {emailAddress}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>复制联系邮箱</span>
                    </>
                  )}
                </span>
              </button>
            ) : null}
          </div>
        </motion.div>

        {/* Right Mascot Showcase Window (custom R2 art or original Daylight-FUI Companion fallback) */}
        {mascotEnabled ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ ...SPRING_GENTLE, delay: 0.1 }}
            className="relative order-1 flex h-[312px] w-full items-center justify-center overflow-hidden border-b border-sky-100/80 pt-0 sm:h-[365px] md:order-2 md:col-span-5 md:h-auto md:min-h-full md:self-stretch md:overflow-visible md:border-b-0"
          >
            {/* Mobile-only soft white-mist bottom fade */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-14 bg-gradient-to-t from-white via-white/75 to-transparent md:hidden"
            />

            <div
              role="button"
              tabIndex={0}
              aria-label={`与${mascotLabel}互动查看对话`}
              onClick={triggerMascotReaction}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  triggerMascotReaction();
                }
              }}
              className={`group/mascot relative flex h-full cursor-pointer justify-center select-none focus:outline-none ${
                hasValidCustomImage
                  ? 'w-fit items-end md:absolute md:inset-y-0 md:right-0 md:justify-end'
                  : 'w-full items-center md:pl-10 lg:pl-12 xl:pl-14'
              }`}
            >
              {/* Galgame Speech Bubble */}
              <AnimatePresence mode="wait">
                {bubbleVisible ? (
                  <motion.div
                    key={`dialogue-${dialogueIdx}`}
                    initial={{ opacity: 0, y: 8, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={SPRING_SNAPPY}
                    className="pointer-events-none absolute right-2 bottom-4 left-2 z-30 mx-auto w-[92%] max-w-[265px] rounded-2xl border border-sky-200/95 bg-white/95 px-3.5 py-2.5 text-left shadow-[0_14px_30px_-14px_rgba(14,165,233,0.42)] backdrop-blur-md md:right-5 md:bottom-5 md:left-auto md:mx-0 md:w-64"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-t border-l border-sky-200/95 bg-white md:right-14 md:left-auto md:translate-x-0"
                    />
                    <div className="font-mono-tech flex items-center justify-between gap-2 text-[10px] font-bold tracking-wider text-sky-600">
                      <span className="inline-flex items-center gap-1">
                        <Sparkles className="h-3 w-3" />
                        <span>{mascotLabel}</span>
                      </span>
                      <span className="text-slate-400">
                        {dialogueIdx + 1}/{dialogues.length}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium leading-relaxed text-slate-800">
                      「{dialogues[dialogueIdx]}」
                    </p>
                  </motion.div>
                ) : null}
              </AnimatePresence>

              {/* Floating Particle Burst on Click */}
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-30">
                <AnimatePresence>
                  {noteBursts.map((note) => (
                    <motion.span
                      key={note.id}
                      initial={{ opacity: 0.95, x: 0, y: 0, scale: 0.75, rotate: 0 }}
                      animate={{
                        opacity: 0,
                        x: note.dx,
                        y: note.dy,
                        scale: 1.15,
                        rotate: note.rot,
                      }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 1.05, ease: 'easeOut' }}
                      className="absolute top-[36%] left-1/2 text-base font-bold text-sky-500 drop-shadow-xs"
                    >
                      {note.glyph}
                    </motion.span>
                  ))}
                </AnimatePresence>
              </div>

              {/* Subtle Hover Interaction Cue */}
              {!bubbleVisible ? (
                <span
                  aria-hidden="true"
                  className="font-mono-tech pointer-events-none absolute right-3 bottom-4 z-30 rounded-full border border-sky-200/90 bg-white/90 px-2.5 py-0.5 text-[10px] font-medium text-sky-700 opacity-0 shadow-xs backdrop-blur-sm transition-opacity duration-200 group-hover/mascot:opacity-100 md:right-5"
                >
                  轻点互动 ✦
                </span>
              ) : null}

              {/* Back Plane Halo Ring locked to showcase center */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute z-0 -translate-x-1/2 -translate-y-1/2 ${
                  hasValidCustomImage
                    ? 'top-[44%] left-1/2'
                    : 'top-[46%] left-1/2 md:left-[calc(50%+1.25rem)] lg:left-[calc(50%+1.5rem)] xl:left-[calc(50%+1.75rem)]'
                }`}
              >
                <motion.div style={{ x: backX, y: backY }}>
                  <svg
                    viewBox="0 0 380 380"
                    className="animate-halo-spin h-64 w-64 text-sky-400/55 sm:h-72 sm:w-72 md:h-[232px] md:w-[232px] lg:h-[304px] lg:w-[304px] xl:h-[340px] xl:w-[340px]"
                    fill="none"
                  >
                    <circle
                      cx="190"
                      cy="190"
                      r="176"
                      stroke="currentColor"
                      strokeWidth="1.2"
                      strokeDasharray="14 10"
                    />
                    <circle cx="190" cy="190" r="144" stroke="rgba(255,255,255,0.92)" strokeWidth="2" />
                    <circle cx="190" cy="14" r="4" fill="#38BDF8" />
                    <circle cx="190" cy="366" r="3" fill="#FBBF24" />
                  </svg>
                </motion.div>
              </div>

              {/* Mid Plane: Custom Mascot Image or Original Daylight-FUI Observatory Companion */}
              <motion.div
                key={bounceSeq}
                style={{ x: midX, y: midY }}
                initial={bounceSeq > 0 ? { scale: 1.025, y: 0 } : false}
                animate={bounceSeq > 0 ? { scale: 1, y: 0 } : undefined}
                transition={SPRING_SNAPPY}
                className={`relative z-10 flex h-full justify-center ${
                  hasValidCustomImage ? 'items-end md:justify-end' : 'w-full items-center'
                }`}
              >
                {hasValidCustomImage ? (
                  <img
                    data-hero-tachie="true"
                    src={mascotImageSrc}
                    alt={`${mascotLabel} 立绘`}
                    onError={() => setImageError(true)}
                    className="animate-tachie-breathe -mb-[10px] h-[98%] w-auto max-w-[92vw] shrink-0 select-none object-contain object-bottom drop-shadow-[0_18px_28px_rgba(14,116,184,0.22)] md:-mr-3.5 md:-mb-[12px] md:h-[98%] md:max-w-[295px] lg:max-w-[355px] xl:max-w-[395px]"
                  />
                ) : (
                  <ObservatoryCompanionArtwork label={mascotLabel.toUpperCase()} />
                )}
              </motion.div>

              {/* Front Plane: Floating Sunlit Sparkles inside mascot stage */}
              <motion.div
                style={{ x: frontX, y: frontY }}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-20"
              >
                <span className="absolute top-10 right-8 text-lg text-amber-400 drop-shadow-xs">
                  ✦
                </span>
                <span className="absolute bottom-14 left-6 text-base text-sky-400 drop-shadow-xs">
                  ✦
                </span>
              </motion.div>
            </div>
          </motion.div>
        ) : null}
      </div>
    </section>
  );
}
