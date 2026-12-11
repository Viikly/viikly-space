import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, Copy, MapPin, Megaphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DEFAULT_MASCOT_DIALOGUES, type NowStatus, type ProfileConfig } from '@viikly/shared';
import type { CompanionLine } from '../../hooks/useCompanionDirector';
import { LINE } from '../../lib/lineConfig';
import { ObservatoryCompanionArtwork } from './CompanionArtwork';
import { SPRING_GENTLE, SPRING_SNAPPY } from '../fui/MotionTokens';
import { LedBoard } from '../line/LedBoard';
import { StationBadge } from '../line/StationBadge';
import { SkyViaduct } from './SkyViaduct';
import { auraTone, MascotAuraBack, MascotAuraFront, rimFilter } from './MascotAura';

interface PlatformHeroProps {
  profile: ProfileConfig;
  emailAddress?: string;
  onExploreWorks: () => void;
  /** 点击看板娘时的回调（目前不发声，预留给背景音乐等） */
  onMascotReact?: () => void;
  /** 当前天空时刻，用于夜间车窗亮灯 */
  hour?: number;
  /** 后台 NOW 状态，驱动「运行情报」跑马灯 */
  now?: NowStatus | null;
  /** 情境台词调度器挑出的一句（#45），优先显示在车内广播栏 */
  companionLine?: CompanionLine | null;
  onDismissCompanion?: () => void;
}

interface ParticleBurst {
  id: number;
  glyph: string;
  dx: number;
  dy: number;
  rot: number;
}

const BURST_GLYPHS = ['♪', '✦', '♫', '✧', '♬', '♪', '◇', '♫', '✦'];
const BURST_COUNT = 9;
const ROLE_SEG_COLORS = ['#0EA5E9', '#10B981', '#F59E0B', '#6366F1'];

export function PlatformHero({
  profile,
  emailAddress,
  onExploreWorks,
  onMascotReact,
  hour = 12,
  now,
  companionLine,
  onDismissCompanion,
}: PlatformHeroProps) {
  const [copied, setCopied] = useState(false);
  const [dialogueIdx, setDialogueIdx] = useState(0);
  const [bounceSeq, setBounceSeq] = useState(0);
  const [noteBursts, setNoteBursts] = useState<ParticleBurst[]>([]);
  const [imageError, setImageError] = useState(false);

  const dialogues =
    profile.dialogues && profile.dialogues.length > 0
      ? profile.dialogues
      : DEFAULT_MASCOT_DIALOGUES;

  const mascotEnabled = profile.mascotEnabled !== false;
  const tone = auraTone(hour);
  const mascotImageSrc = (profile.mascotImageUrl || '').trim();
  const hasValidCustomImage = Boolean(mascotImageSrc) && !imageError;
  const mascotLabel = (profile.mascotName || '').trim() || 'Observatory Guide';

  useEffect(() => {
    setImageError(false);
  }, [mascotImageSrc]);

  const triggerMascotReaction = () => {
    onMascotReact?.();
    if (companionLine) {
      // 点击先收起情境台词，回到当前这句固定广播
      onDismissCompanion?.();
    } else {
      setDialogueIdx((prev) => (prev + 1) % dialogues.length);
    }
    setBounceSeq((prev) => prev + 1);

    const seedBase = Date.now();
    // 一记和弦：音符呈扇形向上炸开
    const spawned: ParticleBurst[] = Array.from({ length: BURST_COUNT }, (_, idx) => {
      const t = idx / (BURST_COUNT - 1) - 0.5;
      return {
        id: seedBase + idx,
        glyph: BURST_GLYPHS[idx % BURST_GLYPHS.length],
        dx: t * 220 + (Math.random() - 0.5) * 24,
        dy: -70 - (1 - Math.abs(t) * 1.4) * 70 - Math.random() * 30,
        rot: t * 60,
      };
    });
    setNoteBursts((prev) => [...prev.slice(-10), ...spawned]);
    window.setTimeout(() => {
      setNoteBursts((prev) =>
        prev.filter((item) => item.id < seedBase || item.id >= seedBase + BURST_COUNT)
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
      data-guide="站台大厅"
      data-hero-frame="true"
      className="relative grid min-h-[calc(100vh-88px)] grid-cols-1 items-center gap-8 pt-2 pb-[120px] md:grid-cols-12 md:gap-6 lg:gap-8"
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

          {/* 4px Rail Underline with 3 White Station Nodes（留出 y 的下伸部空间） */}
          <div className="mt-7 flex items-center gap-0 sm:mt-8">
            <div className="relative h-1 w-44 rounded-full bg-[#0EA5E9] sm:w-56">
              <span className="absolute top-1/2 left-0 h-2.5 w-2.5 -translate-y-1/2 rounded-full border-2 border-[#0EA5E9] bg-white" />
              <span className="absolute top-1/2 left-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0EA5E9] bg-white" />
              <span className="absolute top-1/2 right-0 h-2.5 w-2.5 -translate-y-1/2 rounded-full border-2 border-[#0EA5E9] bg-white" />
            </div>
            <span className="font-mono-tech ml-3 rounded-md bg-white/75 px-2 py-0.5 text-[11px] font-semibold tracking-wider text-slate-600 backdrop-blur-sm">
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
                style={{
                  backgroundColor: ROLE_SEG_COLORS[idx % ROLE_SEG_COLORS.length],
                }}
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
            now={now}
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
        <p className="font-mono-tech mt-5 self-start rounded-md bg-white/75 px-2 py-0.5 text-[11px] font-semibold tracking-wider text-slate-600 backdrop-blur-sm">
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
        {/* Interactive Mascot Standing Directly on Concrete Platform Top */}
        {mascotEnabled ? (
          <div
            role="button"
            tabIndex={0}
            aria-label={`与${mascotLabel}互动，切换下一句车内广播`}
            onClick={triggerMascotReaction}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                triggerMascotReaction();
              }
            }}
            className="group/mascot relative z-10 flex h-full w-full cursor-pointer flex-col items-stretch justify-end pb-[18px] select-none focus:outline-none sm:pb-[22px]"
          >
            {/* Floating Particle Burst */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-30">
              <AnimatePresence>
                {noteBursts.map((note) => (
                  <motion.span
                    key={note.id}
                    initial={{
                      opacity: 0.95,
                      x: 0,
                      y: 0,
                      scale: 0.75,
                      rotate: 0,
                    }}
                    animate={{
                      opacity: 0,
                      x: note.dx,
                      y: note.dy,
                      scale: 1.15,
                      rotate: note.rot,
                    }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.05, ease: 'easeOut' }}
                    className="absolute top-[40%] left-1/2 text-xl font-bold text-white [text-shadow:0_0_2px_#0284c7,0_2px_6px_rgba(14,80,140,0.4)]"
                  >
                    {note.glyph}
                  </motion.span>
                ))}
              </AnimatePresence>
            </div>

            {/* Character Image or Companion Artwork */}
            <motion.div
              key={bounceSeq}
              initial={bounceSeq > 0 ? { scale: 1.025, y: 0 } : false}
              animate={bounceSeq > 0 ? { scale: 1, y: 0 } : undefined}
              transition={SPRING_SNAPPY}
              className="relative z-10 flex min-h-0 w-full flex-1 items-end justify-center"
            >
              {hasValidCustomImage ? (
                <div className="relative flex h-full w-full items-end justify-center">
                  <div className="animate-tachie-breathe relative flex h-full max-w-[62%] items-end md:max-w-[70%]">
                    <MascotAuraBack tone={tone} />
                    <img
                      data-hero-tachie="true"
                      src={mascotImageSrc}
                      alt={`${mascotLabel} 立绘`}
                      onError={() => setImageError(true)}
                      draggable={false}
                      className="relative max-h-[100%] w-auto max-w-full object-contain object-bottom select-none"
                      style={{ filter: rimFilter(tone) }}
                    />
                    <MascotAuraFront tone={tone} />
                  </div>
                </div>
              ) : (
                <div className="pb-2">
                  <div className="animate-tachie-breathe relative">
                    <MascotAuraBack tone={tone} ringY={0.5} />
                    <div className="relative" style={{ filter: rimFilter(tone) }}>
                      <ObservatoryCompanionArtwork
                        label={mascotLabel.toUpperCase()}
                        withOrbit={false}
                      />
                    </div>
                    <MascotAuraFront tone={tone} ringY={0.5} />
                  </div>
                </div>
              )}
            </motion.div>

            {/* 车内广播信息栏：与左侧信息面板同一套样式，固定在角色下方；点击角色切换下一句 */}
            <div className="line-panel-wrap relative z-20 mt-3 w-full">
              <div className="line-panel flex items-stretch overflow-hidden rounded-lg text-left">
                <div className="flex shrink-0 flex-col justify-center gap-1 border-r border-slate-200 px-3 py-2.5">
                  <span className="flex items-center gap-1.5">
                    <Megaphone className="h-3.5 w-3.5 text-sky-600" />
                    <span className="font-mono-tech text-[10px] font-bold tracking-wider text-slate-700">
                      车内广播
                    </span>
                  </span>
                  <span className="max-w-[120px] truncate text-[11px] font-semibold text-sky-700">
                    {mascotLabel}
                  </span>
                </div>
                <div className="flex min-w-0 flex-1 items-center px-3 py-2.5">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.p
                      key={companionLine ? `c-${companionLine.id}` : dialogueIdx}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: 'easeOut' }}
                      className="line-clamp-2 text-[13px] leading-snug font-medium text-slate-800 sm:text-sm"
                    >
                      「{companionLine ? companionLine.text : dialogues[dialogueIdx]}」
                    </motion.p>
                  </AnimatePresence>
                </div>
                <div className="flex shrink-0 flex-col items-end justify-center gap-1.5 border-l border-slate-200 px-3 py-2.5">
                  {companionLine ? (
                    <>
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700 ring-1 ring-sky-200">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-500" />
                        情境
                      </span>
                      <span className="font-mono-tech text-[10px] font-semibold tracking-wider text-slate-500">
                        LIVE ▸
                      </span>
                    </>
                  ) : (
                  <>
                  <div className="flex items-center gap-1">
                    {dialogues.map((_, idx) => (
                      <span
                        key={idx}
                        className={`h-1.5 rounded-full transition-all duration-300 ${
                          idx === dialogueIdx ? 'w-4 bg-[#0EA5E9]' : 'w-1.5 bg-slate-300'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="font-mono-tech text-[10px] font-semibold tracking-wider text-slate-500">
                    {dialogueIdx + 1}/{dialogues.length} ▸
                  </span>
                  </>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </motion.div>

      <SkyViaduct lit={hour >= 18.4 || hour < 5.6} />
    </section>
  );
}
