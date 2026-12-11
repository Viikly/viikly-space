import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { BookOpen, Clock } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { NoteItem } from '@viikly/shared';
import { SPRING_SNAPPY } from '../fui/MotionTokens';

interface DepartureBoardProps {
  notes: NoteItem[];
  onOpenNote: (slug: string) => void;
}

function resolveTrainKind(minutes: number): {
  zh: string;
  en: string;
  badgeClass: string;
} {
  if (minutes >= 10) {
    return {
      zh: '特急',
      en: 'Ltd.Exp',
      badgeClass: 'border-red-200 bg-red-50 text-red-600',
    };
  }
  if (minutes >= 5) {
    return {
      zh: '快速',
      en: 'Rapid',
      badgeClass: 'border-sky-200 bg-sky-50 text-sky-700',
    };
  }
  return {
    zh: '各停',
    en: 'Local',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  };
}

function formatMonthDay(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '--/--';
    return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
  } catch {
    return '--/--';
  }
}

function formatClockHHMM(date: Date): string {
  return date.toLocaleTimeString('en-GB', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function DepartureBoard({ notes, onOpenNote }: DepartureBoardProps) {
  const prefersReducedMotion = useReducedMotion();
  const [activeCategory, setActiveCategory] = useState('All');
  const [clockText, setClockText] = useState(() => formatClockHHMM(new Date()));
  const [langIdx, setLangIdx] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClockText(formatClockHHMM(new Date()));
    }, 15_000);
    return () => window.clearInterval(timer);
  }, []);

  // 真实发车标那样，日文 / 英文表头每隔几秒交替一次
  useEffect(() => {
    if (prefersReducedMotion) return;
    const timer = window.setInterval(() => setLangIdx((v) => (v + 1) % 2), 4200);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(notes.map((n) => n.category)));
    return ['All', ...unique];
  }, [notes]);

  const filtered = useMemo(() => {
    if (activeCategory === 'All') return notes;
    return notes.filter((n) => n.category === activeCategory);
  }, [notes, activeCategory]);

  return (
    <section data-guide="发车案内" aria-label="晴空线发车案内手记板" className="line-panel-wrap">
      <div className="line-panel overflow-hidden rounded-2xl">
        {/* Top Departure Board Title & Live Clock */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/85 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-8 w-1.5 flex-col overflow-hidden rounded-full"
            >
              <span className="flex-1 bg-[#0EA5E9]" />
              <span className="h-1 bg-amber-300" />
            </span>
            <div className="relative h-7 w-[220px] overflow-hidden sm:w-[260px]">
              <AnimatePresence initial={false}>
                <motion.span
                  key={langIdx}
                  initial={{ y: '100%', opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: '-100%', opacity: 0 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="dot-matrix absolute inset-0 flex items-center text-base sm:text-lg"
                >
                  {langIdx === 0 ? '発車案内 · 手记' : 'DEPARTURES · NOTES'}
                </motion.span>
              </AnimatePresence>
            </div>
          </div>

          <div className="font-mono-tech inline-flex items-center gap-2 rounded-lg border border-sky-200 bg-white px-3 py-1.5 text-sm font-bold text-sky-700 tabular-nums">
            <Clock className="h-3.5 w-3.5" />
            <span>
              {clockText.slice(0, 2)}
              <span className={prefersReducedMotion ? '' : 'animate-colon-blink'}>:</span>
              {clockText.slice(3)}
            </span>
          </div>
        </div>

        {/* Platform Track ("番線") Category Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200/80 bg-white/75 px-5 py-3 sm:px-6">
          <span className="font-mono-tech mr-1.5 text-[10px] font-bold tracking-wider text-slate-500">
            番線 //
          </span>
          {categories.map((cat) => {
            const isActive = cat === activeCategory;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`relative rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  isActive
                    ? 'text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:border-sky-300 hover:text-sky-700'
                }`}
              >
                {isActive ? (
                  <motion.span
                    layoutId="notes-track-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-full bg-sky-500 shadow-2xs"
                  />
                ) : null}
                <span className="relative z-10">{cat}</span>
              </button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-sm text-slate-400">
            <BookOpen className="mb-2 h-5 w-5 text-sky-300" />
            <span>当前番线暂无发车手记</span>
          </div>
        ) : (
          <div>
            {/* Desktop Board Columns Header */}
            <div className="font-mono-tech hidden grid-cols-12 items-center gap-3 border-b border-slate-200 bg-slate-50/60 px-6 py-2.5 text-[10.5px] font-bold tracking-wider text-slate-500 md:grid">
              <div className="col-span-2">种别 · TYPE</div>
              <div className="col-span-5">行先 · 标题（DESTINATION）</div>
              <div className="col-span-2">番線 · 分类</div>
              <div className="col-span-2">発車 · DATE</div>
              <div className="col-span-1 text-right">所要</div>
            </div>

            {/* Flip-Board Departure Rows */}
            <div className="divide-y divide-slate-100">
              {filtered.map((note, idx) => {
                const kind = resolveTrainKind(note.readingMinutes);
                const dateLabel = formatMonthDay(note.updatedAt || note.createdAt);

                return (
                  <motion.button
                    key={note.id}
                    type="button"
                    onClick={() => onOpenNote(note.slug)}
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, rotateX: -90 }}
                    animate={{ opacity: 1, rotateX: 0 }}
                    transition={{
                      duration: prefersReducedMotion ? 0.18 : 0.36,
                      delay: prefersReducedMotion ? 0 : idx * 0.06,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    style={{ transformOrigin: 'top center' }}
                    className={`group relative grid w-full grid-cols-1 gap-2 px-5 py-4 text-left transition-colors hover:bg-sky-50/75 sm:px-6 md:grid-cols-12 md:items-center md:gap-3 ${
                      idx === 0 ? 'bg-sky-50/40' : ''
                    }`}
                  >
                    {idx === 0 ? (
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-3 left-0 w-[3px] rounded-r-full bg-[#0EA5E9]"
                      />
                    ) : null}
                    {/* Mobile Compact Row 1 + Desktop Kind Col */}
                    <div className="flex items-center justify-between gap-2 md:col-span-2 md:justify-start">
                      <span
                        className={`font-mono-tech hidden w-7 shrink-0 text-[10px] font-bold md:inline ${
                          idx === 0 ? 'text-sky-600' : 'text-slate-400'
                        }`}
                      >
                        {idx === 0 ? '先発' : idx === 1 ? '次発' : '後発'}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold ${kind.badgeClass}`}
                      >
                        <span>{kind.zh}</span>
                        <span className="font-mono-tech text-[9.5px] opacity-80">{kind.en}</span>
                      </span>

                      <div className="font-mono-tech flex items-center gap-2 text-[11px] text-slate-500 md:hidden">
                        <span>{note.category}</span>
                        <span>·</span>
                        <span>{dateLabel}</span>
                        <span>·</span>
                        <span className="font-semibold text-sky-700">
                          {note.readingMinutes} min
                        </span>
                      </div>
                    </div>

                    {/* Destination (Note Title + Tags) */}
                    <div className="min-w-0 md:col-span-5">
                      <p className="font-editorial truncate text-[15px] font-bold text-slate-900 transition-colors group-hover:text-sky-700 sm:text-base">
                        {note.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {note.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="rounded bg-slate-100 px-1.5 py-0.2 text-[10.5px] font-medium text-slate-600"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Desktop Platform Category */}
                    <div className="hidden md:col-span-2 md:block">
                      <span className="inline-flex rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
                        {note.category}
                      </span>
                    </div>

                    {/* Desktop Departure Date */}
                    <div className="font-mono-tech hidden text-sm font-bold text-slate-700 tabular-nums md:col-span-2 md:block">
                      {dateLabel}
                      <span className="ml-1 text-[10px] font-semibold text-slate-400">発</span>
                    </div>

                    {/* Desktop Reading Duration */}
                    <div className="font-mono-tech hidden text-right text-xs font-bold text-sky-700 md:col-span-1 md:block">
                      {note.readingMinutes}m
                    </div>
                  </motion.button>
                );
              })}
            </div>

            {/* 站内广播跑马灯 */}
            <div className="flex items-center gap-3 border-t border-slate-200 bg-slate-50/80 px-5 py-2.5 sm:px-6">
              <span className="font-mono-tech shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
                まもなく
              </span>
              <div className="min-w-0 flex-1 overflow-hidden">
                {prefersReducedMotion ? (
                  <p className="dot-matrix truncate text-xs">
                    {`${filtered[0].category} 番線に ${filtered[0].title} が参ります`}
                  </p>
                ) : (
                  <div className="animate-marquee flex w-max whitespace-nowrap">
                    {[0, 1].map((k) => (
                      <span key={k} aria-hidden={k === 1} className="dot-matrix pr-16 text-xs">
                        {`まもなく ${filtered[0].category} 番線に「${filtered[0].title}」が参ります · 黄色い線の内側でお待ちください · Now arriving: ${filtered[0].title}`}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
