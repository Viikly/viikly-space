import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, Copy, MapPin, Megaphone } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_MASCOT_DIALOGUES, type ProfileConfig } from '@viikly/shared';
import { LINE } from '../../lib/lineConfig';
import { ObservatoryCompanionArtwork } from '../bento/HeroIdentityCard';
import { SPRING_GENTLE, SPRING_SNAPPY } from '../fui/MotionTokens';
import { LedBoard } from '../line/LedBoard';
import { StationBadge } from '../line/StationBadge';

interface PlatformHeroProps {
  profile: ProfileConfig;
  emailAddress?: string;
  onExploreWorks: () => void;
  onMascotReact: () => void;
}

interface ParticleBurst {
  id: number;
  glyph: string;
  dx: number;
  dy: number;
  rot: number;
}

const BURST_GLYPHS = ['✦', '◇', '♪', '✧', '○'];
const ROLE_SEG_COLORS = ['#0EA5E9', '#10B981', '#F59E0B', '#6366F1'];

function StationClock() {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const seconds = now.getSeconds();
  const minutes = now.getMinutes() + seconds / 60;
  const hours = (now.getHours() % 12) + minutes / 60;

  const secDeg = seconds * 6;
  const minDeg = minutes * 6;
  const hourDeg = hours * 30;

  return (
    <div className="pointer-events-none flex flex-col items-center select-none">
      <div className="relative h-[240px] w-[240px] rounded-full border-[6px] border-[#0EA5E9] bg-white/55 shadow-[0_18px_40px_-16px_rgba(14,165,233,0.28)] backdrop-blur-md md:h-[300px] md:w-[300px] lg:h-[380px] lg:w-[380px]">
        <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
          {/* 60 Minute/Hour Calibration Ticks */}
          {Array.from({ length: 60 }, (_, idx) => {
            const isHour = idx % 5 === 0;
            return (
              <line
                key={idx}
                x1="100"
                y1={isHour ? 10 : 12}
                x2="100"
                y2={isHour ? 22 : 17}
                stroke={isHour ? '#0F172A' : '#64748B'}
                strokeWidth={isHour ? 2.4 : 1.1}
                strokeLinecap="round"
                transform={`rotate(${idx * 6} 100 100)`}
              />
            );
          })}

          {/* Inner Subtle Ring */}
          <circle
            cx="100"
            cy="100"
            r="68"
            fill="none"
            stroke="rgba(14, 165, 233, 0.2)"
            strokeWidth="1"
            strokeDasharray="4 4"
          />

          {/* Hour Hand */}
          <line
            x1="100"
            y1="108"
            x2="100"
            y2="52"
            stroke="#0F172A"
            strokeWidth="5"
            strokeLinecap="round"
            transform={`rotate(${hourDeg} 100 100)`}
          />

          {/* Minute Hand */}
          <line
            x1="100"
            y1="112"
            x2="100"
            y2="34"
            stroke="#1E293B"
            strokeWidth="3.2"
            strokeLinecap="round"
            transform={`rotate(${minDeg} 100 100)`}
          />

          {/* JR Station Red Second Hand */}
          <g transform={`rotate(${secDeg} 100 100)`}>
            <line
              x1="100"
              y1="118"
              x2="100"
              y2="28"
              stroke="#EF4444"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <circle cx="100" cy="40" r="3" fill="#EF4444" />
          </g>

          {/* Center Pin */}
          <circle cx="100" cy="100" r="5" fill="#0EA5E9" stroke="#FFFFFF" strokeWidth="2" />
        </svg>

        <span className="font-mono-tech absolute bottom-9 left-1/2 -translate-x-1/2 rounded-full bg-white/85 px-2.5 py-0.5 text-[9px] font-bold tracking-[0.2em] whitespace-nowrap text-slate-600 shadow-2xs sm:bottom-11 sm:text-[10px]">
          VK00 晴空 STATION
        </span>
      </div>
    </div>
  );
}

export function PlatformHero({
  profile,
  emailAddress,
  onExploreWorks,
  onMascotReact,
}: PlatformHeroProps) {
  const [copied, setCopied] = useState(false);
  const [dialogueIdx, setDialogueIdx] = useState(0);
  const [bubbleVisible, setBubbleVisible] = useState(false);
  const [bounceSeq, setBounceSeq] = useState(0);
  const [noteBursts, setNoteBursts] = useState<ParticleBurst[]>([]);
  const [imageError, setImageError] = useState(false);
  const bubbleTimerRef = useRef<number | null>(null);

  const dialogues =
    profile.dialogues && profile.dialogues.length > 0
      ? profile.dialogues
      : DEFAULT_MASCOT_DIALOGUES;

  const mascotEnabled = profile.mascotEnabled !== false;
  const mascotImageSrc = (profile.mascotImageUrl || '').trim();
  const hasValidCustomImage = Boolean(mascotImageSrc) && !imageError;
  const mascotLabel = (profile.mascotName || '').trim() || 'Observatory Guide';

  useEffect(() => {
    setImageError(false);
  }, [mascotImageSrc]);

  const triggerMascotReaction = () => {
    onMascotReact();
    setBounceSeq((prev) => prev + 1);
    setDialogueIdx((prev) =>
      bubbleVisible ? (prev + 1) % dialogues.length : prev % dialogues.length
    );
    setBubbleVisible(true);

    if (bubbleTimerRef.current !== null) {
      window.clearTimeout(bubbleTimerRef.current);
    }
    bubbleTimerRef.current = window.setTimeout(() => {
      setBubbleVisible(false);
    }, 4800);

    const seedBase = Date.now();
    const spawned: ParticleBurst[] = Array.from({ length: 5 }, (_, idx) => ({
      id: seedBase + idx,
      glyph: BURST_GLYPHS[idx % BURST_GLYPHS.length],
      dx: (idx - 2) * 26 + (Math.random() - 0.5) * 14,
      dy: -60 - idx * 12 - Math.random() * 18,
      rot: (idx - 2) * 12,
    }));
    setNoteBursts((prev) => [...prev.slice(-10), ...spawned]);
    window.setTimeout(() => {
      setNoteBursts((prev) =>
        prev.filter((item) => item.id < seedBase || item.id >= seedBase + 5)
      );
    }, 1150);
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

  return (
    <section
      id="identity"
      data-hero-frame="true"
      className="relative grid min-h-[calc(100vh-88px)] grid-cols-1 items-center gap-8 pt-2 pb-4 md:grid-cols-12 md:gap-6 lg:gap-8"
    >
      {/* Left 6 Cols: Direct-on-Sky Platform Typography */}
      <motion.div
        initial={{ opacity: 0, x: -16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={SPRING_GENTLE}
        className="relative order-2 flex flex-col justify-center md:order-1 md:col-span-6 lg:pl-7"
        style={{ filter: 'drop-shadow(0 1px 12px rgba(255, 255, 255, 0.92))' }}
      >
        {/* Vertical Kana Margin Accent (lg+) */}
        <span
          aria-hidden="true"
          className="writing-vertical pointer-events-none absolute top-2 -left-1 hidden text-xs font-semibold tracking-[0.4em] text-sky-700/50 select-none lg:block"
        >
          {LINE.kana}
        </span>

        {/* Station Origin Badge Row */}
        <div className="flex flex-wrap items-center gap-2.5">
          <StationBadge number="00" size="md" />
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-white/85 px-2.5 py-1 text-xs font-bold tracking-wider text-slate-800 shadow-2xs ring-1 ring-slate-200/80">
              {LINE.zh} · 始発 ORIGIN
            </span>
            <span className="font-mono-tech rounded-full bg-sky-500 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-2xs">
              1番線
            </span>
            {profile.location ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-white bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                <MapPin className="h-3 w-3 text-sky-600" />
                {profile.location}
              </span>
            ) : null}
          </div>
        </div>

        {/* Display Name + Rail Underline */}
        <div className="mt-5">
          <h1 className="font-display text-[clamp(56px,8vw,112px)] leading-[0.94] font-extrabold tracking-[-0.04em] text-slate-900">
            {profile.name}
          </h1>

          {/* 4px Rail Underline with 3 White Station Nodes */}
          <div className="mt-3 flex items-center gap-0">
            <div className="relative h-1 w-44 rounded-full bg-[#0EA5E9] sm:w-56">
              <span className="absolute top-1/2 left-0 h-2.5 w-2.5 -translate-y-1/2 rounded-full border-2 border-[#0EA5E9] bg-white" />
              <span className="absolute top-1/2 left-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0EA5E9] bg-white" />
              <span className="absolute top-1/2 right-0 h-2.5 w-2.5 -translate-y-1/2 rounded-full border-2 border-[#0EA5E9] bg-white" />
            </div>
            <span className="font-mono-tech ml-3 text-[11px] font-semibold tracking-wider text-slate-600">
              {profile.handle}
              <span className="hidden sm:inline"> · {profile.codeId}</span>
            </span>
          </div>
        </div>

        {/* Role Chips with Line Segment Indicator */}
        <div className="mt-4 flex flex-wrap gap-2">
          {profile.roles.map((role, idx) => (
            <span
              key={role}
              className="inline-flex items-center gap-2 rounded-full border border-white/95 bg-white/85 px-3 py-1 text-xs font-semibold text-slate-700 shadow-2xs"
            >
              <span
                className="h-1 w-2.5 rounded-full"
                style={{ backgroundColor: ROLE_SEG_COLORS[idx % ROLE_SEG_COLORS.length] }}
              />
              <span>{role}</span>
            </span>
          ))}
        </div>

        {/* Direct Bio Copy */}
        <p className="mt-4 max-w-xl rounded-2xl bg-white/55 px-3.5 py-2.5 text-[15px] leading-relaxed font-medium text-[#334155] backdrop-blur-[4px] sm:text-base">
          {profile.bio}
        </p>

        {/* Daylight LED Marquee Status Board */}
        <div className="mt-4">
          <LedBoard
            statusState={profile.statusState}
            statusText={profile.statusText}
            motto={profile.motto}
          />
        </div>

        {/* Boarding CTAs */}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onExploreWorks}
            className="anime-btn-sweep anime-skew inline-flex items-center rounded-xl border border-sky-500 bg-white/90 px-5 py-2.5 text-xs font-bold tracking-wider text-sky-700 shadow-sm"
          >
            <span className="anime-unskew inline-flex items-center gap-2">
              <span>乘车 · 前往造物站</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </button>

          {emailAddress ? (
            <button
              type="button"
              onClick={handleCopyEmail}
              className="anime-btn-sweep anime-btn-sweep-warm anime-skew inline-flex items-center rounded-xl border border-slate-300 bg-white/90 px-4 py-2.5 text-xs font-bold tracking-wider text-slate-700 shadow-sm"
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
                    <span>复制联络邮箱</span>
                  </>
                )}
              </span>
            </button>
          ) : null}
        </div>

        {/* Scroll Hint */}
        <p className="font-mono-tech mt-5 text-[11px] font-semibold tracking-wider text-slate-600">
          ▼ 今日の切符 · 各站停车
        </p>
      </motion.div>

      {/* Right 6 Cols: Open-Sky Railway Platform Stage (Wall Clock + Platform + Mascot) */}
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ ...SPRING_GENTLE, delay: 0.1 }}
        className="relative order-1 flex h-[360px] flex-col items-center justify-end md:order-2 md:col-span-6 md:h-[min(78vh,640px)]"
      >
        {/* JR Station Wall Clock Positioned Behind Character at ~55% x, 40% y */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[40%] left-[55%] z-0 -translate-x-1/2 -translate-y-1/2"
        >
          <StationClock />
        </div>

        {/* Interactive Mascot Standing Directly on Concrete Platform Top */}
        {mascotEnabled ? (
          <div
            role="button"
            tabIndex={0}
            aria-label={`与${mascotLabel}互动查看车内广播`}
            onClick={triggerMascotReaction}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                triggerMascotReaction();
              }
            }}
            className="group/mascot relative z-10 flex h-full w-full cursor-pointer items-end justify-center pb-[26px] select-none focus:outline-none sm:pb-[30px]"
          >
            {/* Floating Particle Burst */}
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
                    className="absolute top-[34%] left-1/2 text-base font-bold text-sky-600 drop-shadow-xs"
                  >
                    {note.glyph}
                  </motion.span>
                ))}
              </AnimatePresence>
            </div>

            {/* Train Announcement Speech Bubble */}
            <AnimatePresence mode="wait">
              {bubbleVisible ? (
                <motion.div
                  key={`dialogue-${dialogueIdx}`}
                  initial={{ opacity: 0, y: 8, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  transition={SPRING_SNAPPY}
                  className="line-panel-wrap pointer-events-none absolute bottom-12 left-1/2 z-30 w-[90%] max-w-[280px] -translate-x-1/2 md:right-4 md:left-auto md:translate-x-0"
                >
                  <div className="line-panel rounded-xl px-4 py-3 text-left">
                    <div className="font-mono-tech flex items-center justify-between gap-2 text-[10px] font-bold tracking-wider text-sky-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Megaphone className="h-3 w-3" />
                        <span>车内广播 · {mascotLabel}</span>
                      </span>
                      <span className="text-slate-400">
                        {dialogueIdx + 1}/{dialogues.length}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed font-medium text-slate-800">
                      「{dialogues[dialogueIdx]}」
                    </p>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>

            {/* Hover Cue Pill */}
            {!bubbleVisible ? (
              <span
                aria-hidden="true"
                className="font-mono-tech pointer-events-none absolute right-4 bottom-10 z-30 rounded-full border border-sky-200 bg-white/90 px-3 py-1 text-[10px] font-semibold text-sky-700 opacity-0 shadow-xs transition-opacity duration-200 group-hover/mascot:opacity-100"
              >
                轻点收听广播 ✦
              </span>
            ) : null}

            {/* Character Image or Companion Artwork */}
            <motion.div
              key={bounceSeq}
              initial={bounceSeq > 0 ? { scale: 1.025, y: 0 } : false}
              animate={bounceSeq > 0 ? { scale: 1, y: 0 } : undefined}
              transition={SPRING_SNAPPY}
              className="relative z-10 flex h-full w-full items-end justify-center"
            >
              {hasValidCustomImage ? (
                <img
                  data-hero-tachie="true"
                  src={mascotImageSrc}
                  alt={`${mascotLabel} 立绘`}
                  onError={() => setImageError(true)}
                  style={{
                    WebkitMaskImage: 'linear-gradient(to right, #000 84%, transparent 100%)',
                    maskImage: 'linear-gradient(to right, #000 84%, transparent 100%)',
                  }}
                  className="animate-tachie-breathe max-h-[92%] w-auto max-w-[92%] shrink-0 object-contain object-bottom drop-shadow-[0_18px_28px_rgba(14,116,184,0.22)] select-none"
                />
              ) : (
                <div className="pb-2">
                  <ObservatoryCompanionArtwork label={mascotLabel.toUpperCase()} />
                </div>
              )}
            </motion.div>
          </div>
        ) : null}

        {/* Station Platform Floor Extending Full-Bleed to Right Viewport Edge */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 z-20 w-[calc(100%+50vw)] overflow-hidden rounded-tl-md shadow-[0_-6px_22px_-12px_rgba(15,23,42,0.25)]"
        >
          {/* Top Platform Edge Concrete */}
          <div className="h-2.5 w-full bg-[#E2E8F0]" />
          {/* Safety White Line + Tactile Paving */}
          <div className="h-[3px] w-full bg-white" />
          <div className="tactile-strip h-2.5 w-full" />
          {/* Front Platform Edge Wall */}
          <div className="h-2.5 w-full bg-[#CBD5E1]" />
        </div>
      </motion.div>
    </section>
  );
}
