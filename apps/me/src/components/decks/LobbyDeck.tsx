import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Clock,
  Compass,
  Layers,
  Orbit,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { MePublicPayload } from '@viikly/shared';
import type { ObservatoryDeck } from '../../lib/router';
import { getSkyModeMeta, type ObservatorySkyMode, type SkyPreference } from '../../lib/skyTheme';
import { HeroIdentityCard } from '../bento/HeroIdentityCard';
import { SPRING_GENTLE, SPRING_SNAPPY } from '../fui/MotionTokens';
import { SkyModeIcon } from '../shell/ObservatoryNav';

interface LobbyDeckProps {
  data: MePublicPayload;
  emailAddress?: string;
  skyMode: ObservatorySkyMode;
  skyPreference: SkyPreference;
  onCycleSky: () => void;
  onSelectDeck: (deck: ObservatoryDeck) => void;
  onOpenNote: (slug: string) => void;
  onMascotReact: () => void;
  onOpenMenu: () => void;
}

function formatShortTime(date: Date, timeZone: string): string {
  try {
    return date.toLocaleTimeString('en-GB', {
      timeZone,
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '--:--';
  }
}

export function LobbyDeck({
  data,
  emailAddress,
  skyMode,
  skyPreference,
  onCycleSky,
  onSelectDeck,
  onOpenNote,
  onMascotReact,
  onOpenMenu,
}: LobbyDeckProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 20_000);
    return () => window.clearInterval(timer);
  }, []);

  const skyMeta = getSkyModeMeta(skyMode);
  const featuredProject = data.projects[0];
  const latestNotes = data.notes.slice(0, 2);
  const topSkills = data.skills.slice(0, 6);
  const latestTimeline = data.timeline[0];

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      {/* Primary Hero Stage */}
      <HeroIdentityCard
        profile={data.profile}
        emailAddress={emailAddress}
        skyMode={skyMode}
        onExploreWorks={() => onSelectDeck('works')}
        onMascotReact={onMascotReact}
      />

      {/* Compact Live Telemetry & Interaction Strip */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...SPRING_GENTLE, delay: 0.08 }}
        className="obs-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-xs"
      >
        <div className="font-mono-tech flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
            <Clock className="obs-accent-text h-3.5 w-3.5" />
            <span>DE {formatShortTime(now, 'Europe/Berlin')}</span>
            <span className="text-slate-300">/</span>
            <span>CN {formatShortTime(now, 'Asia/Shanghai')}</span>
          </span>

          <span aria-hidden="true" className="hidden h-3 w-px bg-slate-300 sm:inline-block" />

          <span className="inline-flex items-center gap-1.5">
            <SkyModeIcon mode={skyMode} className="obs-accent-text h-3.5 w-3.5" />
            <span className="font-semibold text-slate-700">{skyMeta.zhLabel}</span>
            {skyPreference === 'auto' ? (
              <span className="obs-accent-soft obs-accent-text rounded px-1.5 py-0.2 text-[9px] font-bold">
                AUTO
              </span>
            ) : null}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="hidden items-center gap-1 text-[11px] text-slate-500 lg:inline-flex">
            <Sparkles className="obs-accent-text h-3 w-3" />
            <span>轻点天空空白处可激起光波 · 快捷键 1-5 切换舱室</span>
          </span>

          <button
            type="button"
            onClick={onCycleSky}
            className="font-mono-tech inline-flex items-center gap-1.5 rounded-xl border border-white bg-white/85 px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-white"
          >
            <RefreshCw className="obs-accent-text h-3 w-3" />
            <span>切换天象</span>
          </button>

          <button
            type="button"
            onClick={onOpenMenu}
            className="font-mono-tech hidden items-center gap-1 rounded-xl border border-white bg-white/85 px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-white sm:inline-flex"
          >
            <span>总览 (M)</span>
          </button>
        </div>
      </motion.div>

      {/* Hybrid Lobby Deck Portal Grid (Gentle scroll below the fold) */}
      <section aria-label="观测站舱室导览" className="space-y-3.5">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <span className="h-4 w-1 rounded-full bg-sky-500" />
            <span className="font-mono-tech obs-accent-text text-[11px] font-bold tracking-[0.2em]">
              OBSERVATORY DECKS // 观测站舱室传送门
            </span>
          </div>
          <span className="font-mono-tech text-[11px] text-slate-500">04 SUB-DECKS</span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Deck 01: Works Hangar */}
          <motion.div
            whileHover={{ y: -3, transition: SPRING_SNAPPY }}
            className="obs-glass flex flex-col justify-between rounded-3xl border p-5 sm:p-6"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tech obs-accent-text inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider">
                  <Layers className="h-3.5 w-3.5" />
                  <span>01 · WORKS HANGAR</span>
                </span>
                <span className="font-mono-tech rounded-full bg-white/85 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                  {data.projects.length} PROJECTS
                </span>
              </div>

              <h2 className="font-editorial mt-2.5 text-xl font-bold text-slate-900">造物工坊</h2>
              {featuredProject ? (
                <div className="mt-3 rounded-2xl border border-white/90 bg-white/70 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tech obs-accent-text text-[10px] font-semibold">
                      FEATURED · {featuredProject.subdomainLabel}
                    </span>
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                      {featuredProject.category}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-slate-900">{featuredProject.title}</p>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {featuredProject.summary}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="mt-4 flex items-center justify-between pt-1">
              <span className="text-xs text-slate-500">全息作品展柜与在线实验室</span>
              <button
                type="button"
                onClick={() => onSelectDeck('works')}
                className="obs-accent-text inline-flex items-center gap-1 text-xs font-semibold hover:underline"
              >
                <span>进入工坊</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>

          {/* Deck 02: Field Notes */}
          <motion.div
            whileHover={{ y: -3, transition: SPRING_SNAPPY }}
            className="obs-glass flex flex-col justify-between rounded-3xl border p-5 sm:p-6"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tech obs-accent-text inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider">
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>02 · FIELD NOTES</span>
                </span>
                <span className="font-mono-tech rounded-full bg-white/85 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                  {data.notes.length} NOTES
                </span>
              </div>

              <h2 className="font-editorial mt-2.5 text-xl font-bold text-slate-900">观测手记</h2>
              <div className="mt-3 space-y-2">
                {latestNotes.map((note) => (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => onOpenNote(note.slug)}
                    className="flex w-full items-center justify-between gap-2 rounded-2xl border border-white/90 bg-white/70 px-3.5 py-2.5 text-left transition-colors hover:bg-white"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">{note.title}</p>
                      <p className="truncate text-[11px] text-slate-500">
                        {note.category} · {note.readingMinutes} min read
                      </p>
                    </div>
                    <ArrowRight className="obs-accent-text h-3.5 w-3.5 shrink-0" />
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between pt-1">
              <span className="text-xs text-slate-500">Markdown 工程笔记与复盘档案</span>
              <button
                type="button"
                onClick={() => onSelectDeck('notes')}
                className="obs-accent-text inline-flex items-center gap-1 text-xs font-semibold hover:underline"
              >
                <span>阅读全部手记</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>

          {/* Deck 03: Telemetry & Traits */}
          <motion.div
            whileHover={{ y: -3, transition: SPRING_SNAPPY }}
            className="obs-glass flex flex-col justify-between rounded-3xl border p-5 sm:p-6"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tech obs-accent-text inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider">
                  <Orbit className="h-3.5 w-3.5" />
                  <span>03 · TELEMETRY & RADAR</span>
                </span>
                <span className="font-mono-tech rounded-full bg-white/85 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                  {data.skills.length} SKILLS
                </span>
              </div>

              <h2 className="font-editorial mt-2.5 text-xl font-bold text-slate-900">星盘与成分</h2>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {topSkills.map((skill) => (
                  <span
                    key={skill.id}
                    className="rounded-xl border border-white/90 bg-white/75 px-2.5 py-1 text-xs font-medium text-slate-700"
                  >
                    {skill.name}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between pt-1">
              <span className="text-xs text-slate-500">能力矩阵与交互天球仪（持续进化中）</span>
              <button
                type="button"
                onClick={() => onSelectDeck('radar')}
                className="obs-accent-text inline-flex items-center gap-1 text-xs font-semibold hover:underline"
              >
                <span>查看星盘</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>

          {/* Deck 04: Station Log & Signals */}
          <motion.div
            whileHover={{ y: -3, transition: SPRING_SNAPPY }}
            className="obs-glass flex flex-col justify-between rounded-3xl border p-5 sm:p-6"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tech obs-accent-text inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider">
                  <Compass className="h-3.5 w-3.5" />
                  <span>04 · STATION LOG & SIGNALS</span>
                </span>
                <span className="font-mono-tech rounded-full bg-white/85 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                  {data.timeline.length} LOGS
                </span>
              </div>

              <h2 className="font-editorial mt-2.5 text-xl font-bold text-slate-900">航行日志与联络</h2>
              {latestTimeline ? (
                <div className="mt-3 rounded-2xl border border-white/90 bg-white/70 p-3.5">
                  <span className="font-mono-tech obs-accent-text text-[10px] font-bold">
                    LATEST · {latestTimeline.period}
                  </span>
                  <p className="mt-1 text-sm font-bold text-slate-900">{latestTimeline.title}</p>
                  {latestTimeline.subtitle ? (
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {latestTimeline.subtitle}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="mt-4 flex items-center justify-between pt-1">
              <span className="text-xs text-slate-500">成长时间轴、源码入口与社交信号</span>
              <button
                type="button"
                onClick={() => onSelectDeck('log')}
                className="obs-accent-text inline-flex items-center gap-1 text-xs font-semibold hover:underline"
              >
                <span>打开日志与信号塔</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
