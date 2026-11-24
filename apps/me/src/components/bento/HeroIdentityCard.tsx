import { motion, useMotionValue, useSpring } from 'framer-motion';
import { ArrowDown, Check, Copy, MapPin, MessageCircleHeart, Sparkles } from 'lucide-react';
import type { MouseEvent } from 'react';
import { useState } from 'react';
import type { ProfileConfig } from '@viikly/shared';
import { SPRING_GENTLE } from '../fui/MotionTokens';

interface HeroIdentityCardProps {
  profile: ProfileConfig;
  emailAddress?: string;
}

const STATUS_DOT: Record<ProfileConfig['statusState'], { label: string; color: string }> = {
  ONLINE: { label: '在线活跃中', color: 'bg-emerald-500' },
  BUILDING: { label: '专注创作中', color: 'bg-amber-500' },
  AWAY: { label: '休息充电中', color: 'bg-slate-400' },
};

const PARALLAX_SPRING = { stiffness: 130, damping: 22, mass: 0.75 };

export function HeroIdentityCard({ profile, emailAddress }: HeroIdentityCardProps) {
  const [copied, setCopied] = useState(false);

  // Back plane (sky-cyan backdrop & rotating halo) moves inversely to cursor
  const rawBackX = useMotionValue(0);
  const rawBackY = useMotionValue(0);
  const backX = useSpring(rawBackX, PARALLAX_SPRING);
  const backY = useSpring(rawBackY, PARALLAX_SPRING);

  // Mid plane (100% upright character standing art) moves smoothly with cursor — NO tilt!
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
    rawMidY.set(ny * 6);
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
  const heroArtSrc = profile.avatarUrl || '/images/hero-character.webp';

  return (
    <section
      id="identity"
      data-hero-frame="true"
      onMouseMove={handleStageMove}
      onMouseLeave={handleStageLeave}
      className="relative z-10 overflow-hidden rounded-3xl border border-sky-100/90 bg-white/95 shadow-[0_24px_60px_-28px_rgba(14,165,233,0.28)] backdrop-blur-md"
    >
      {/* Back Plane: Skewed Sky-Cyan Architectural Backdrop + Editorial Watermark */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <motion.div
          style={{ x: backX, y: backY }}
          className="absolute -top-16 -right-12 h-[138%] w-[54%] -skew-x-12 bg-gradient-to-br from-sky-100/90 via-sky-50/90 to-cyan-50/75"
        />
        <motion.div
          style={{ x: backX, y: backY }}
          className="absolute top-0 right-[46%] h-full w-2 -skew-x-12 bg-sky-400/25"
        />

        <div className="font-mono-tech absolute bottom-3 left-6 select-none text-6xl font-black italic tracking-tighter text-sky-900/[0.035] sm:text-8xl">
          {profile.name.toUpperCase()}
        </div>

        {/* Desktop/Tablet Back-Plane Halo Ring centered behind upright character stage */}
        <motion.div
          style={{ x: backX, y: backY }}
          className="absolute top-1/2 right-8 hidden -translate-y-1/2 items-center justify-center md:flex lg:right-12 xl:right-16"
        >
          <svg
            viewBox="0 0 380 380"
            className="animate-halo-spin h-72 w-72 text-sky-400/55 lg:h-84 lg:w-84 xl:h-96 xl:w-96"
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

      {/* Main Content + Enlarged Upright Flush-Framed Character Showcase */}
      <div className="relative z-10 grid grid-cols-1 items-center gap-0 md:min-h-[445px] md:grid-cols-12 lg:min-h-[505px] xl:min-h-[535px]">
        {/* Left Editorial Profile + Visual Novel Dialogue Bubble */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={SPRING_GENTLE}
          className="relative z-10 order-2 p-5 sm:p-8 md:order-1 md:col-span-7 md:py-8 md:pr-2 md:pl-8 lg:py-10 lg:pl-11"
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

          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            {profile.name}
          </h1>

          <div className="mt-3 flex flex-wrap gap-2">
            {profile.roles.map((role) => (
              <span
                key={role}
                className="rounded-full border border-sky-200/80 bg-white px-3 py-0.5 text-xs font-medium text-sky-900 shadow-2xs"
              >
                {role}
              </span>
            ))}
          </div>

          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-[15.5px]">
            {profile.bio}
          </p>

          {/* Visual Novel Status Dialogue Bubble */}
          <div className="mt-5 max-w-2xl rounded-2xl border border-sky-200/80 bg-gradient-to-r from-sky-50/90 via-white to-white p-4 shadow-[0_8px_24px_-16px_rgba(14,165,233,0.3)]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-sky-700">
                <MessageCircleHeart className="h-4 w-4 text-sky-500" />
                <span>近况留言</span>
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
            <a
              href="#works"
              className="anime-btn-sweep anime-skew inline-flex items-center rounded-xl border border-sky-500 bg-sky-50/75 px-5 py-2.5 text-xs font-semibold tracking-wider text-sky-700"
            >
              <span className="anime-unskew inline-flex items-center gap-2">
                <span>浏览作品画廊</span>
                <ArrowDown className="h-3.5 w-3.5" />
              </span>
            </a>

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

        {/* Right Upright Character Showcase Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ ...SPRING_GENTLE, delay: 0.1 }}
          className="pointer-events-none relative order-1 h-[370px] w-full overflow-hidden border-b border-sky-100/80 pt-4 sm:h-[400px] md:static md:order-2 md:col-span-5 md:h-full md:border-b-0 md:pt-0"
        >
          {/* Mobile halo ring centered behind character */}
          <motion.div
            style={{ x: backX, y: backY }}
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center md:hidden"
          >
            <svg viewBox="0 0 320 320" className="animate-halo-spin h-72 w-72 text-sky-400/55" fill="none">
              <circle
                cx="160"
                cy="160"
                r="146"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeDasharray="12 8"
              />
              <circle cx="160" cy="160" r="118" stroke="rgba(255,255,255,0.92)" strokeWidth="2" />
            </svg>
          </motion.div>

          {/* Mid Plane: 100% Upright Character Art (zero tilt, flush right-bottom tuck at all widths) */}
          <motion.div
            style={{ x: midX, y: midY }}
            className="relative flex h-full w-full items-end justify-end md:absolute md:inset-y-0 md:right-0 md:left-auto md:w-[46%]"
          >
            <img
              data-hero-tachie="true"
              src={heroArtSrc}
              alt={`${profile.name} 角色立绘`}
              className={`animate-tachie-breathe -mr-1 -mb-1 h-full w-auto select-none object-contain object-right-bottom drop-shadow-[0_18px_28px_rgba(14,116,184,0.22)] md:-mr-2 md:-mb-2 md:h-[455px] lg:h-[515px] xl:h-[545px] ${
                profile.avatarUrl
                  ? 'mx-auto my-auto mr-auto mb-auto h-[84%] rounded-2xl border-4 border-white/95 bg-white/85 object-center p-1.5 shadow-md md:mr-8 md:mb-auto md:h-[340px] lg:h-[370px]'
                  : ''
              }`}
            />
          </motion.div>

          {/* Front Plane: Floating Sunlit Sparkles & Soft Diagonal Glass Sheen */}
          <motion.div
            style={{ x: frontX, y: frontY }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 md:left-auto md:w-[46%]"
          >
            <span className="absolute top-8 right-12 text-lg text-amber-400 drop-shadow-xs">
              ✦
            </span>
            <span className="absolute bottom-14 left-12 text-base text-sky-400 drop-shadow-xs">
              ✦
            </span>
            <div
              className="absolute inset-0 opacity-30"
              style={{
                background:
                  'linear-gradient(125deg, rgba(255,255,255,0.45) 0%, transparent 38%, transparent 100%)',
              }}
            />
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
