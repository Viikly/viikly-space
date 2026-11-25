import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Check, ChevronLeft, ChevronRight, Clock, Copy, Sparkles, X } from 'lucide-react';
import { isValidElement, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import remarkGfm from 'remark-gfm';
import type { NoteItem } from '@viikly/shared';
import { SectionHeading } from '../anime/SectionHeading';
import { SPRING_SNAPPY } from '../fui/MotionTokens';

interface StudyNotesSectionProps {
  notes: NoteItem[];
  activeSlug: string | null;
  onActiveSlugChange: (slug: string | null) => void;
}

function detectCodeLanguage(children: ReactNode): string {
  const first = Array.isArray(children) ? children[0] : children;
  if (isValidElement<{ className?: string }>(first) && typeof first.props.className === 'string') {
    const matched = first.props.className.match(/language-([a-z0-9_+-]+)/i);
    if (matched?.[1]) {
      return matched[1].toUpperCase();
    }
  }
  return 'CODE';
}

function CodeBlockPre({ children }: { children?: ReactNode }) {
  const preRef = useRef<HTMLPreElement | null>(null);
  const [copied, setCopied] = useState(false);
  const langLabel = detectCodeLanguage(children);

  const handleCopy = async () => {
    const rawText = preRef.current?.innerText ?? '';
    if (!rawText) return;
    try {
      await navigator.clipboard.writeText(rawText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="my-4 overflow-hidden rounded-2xl border border-sky-100 bg-slate-50/95 shadow-2xs">
      <div className="flex items-center justify-between border-b border-sky-100/90 bg-sky-50/70 px-3.5 py-2">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-sky-400/80" />
            <span className="h-2 w-2 rounded-full bg-cyan-300/80" />
          </span>
          <span className="font-mono-tech text-[10px] font-semibold tracking-wider text-sky-700/85">
            {langLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          aria-label="复制代码"
          className="font-mono-tech inline-flex items-center gap-1 rounded-lg border border-sky-200/85 bg-white px-2.5 py-0.5 text-[10px] font-medium text-sky-700 transition-colors hover:border-sky-400 hover:bg-sky-50"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-500" />
              <span>已复制</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>复制</span>
            </>
          )}
        </button>
      </div>

      <pre ref={preRef} className="daylight-scroll !m-0 !rounded-none !border-0 !bg-transparent">
        {children}
      </pre>
    </div>
  );
}

export function StudyNotesSection({
  notes,
  activeSlug,
  onActiveSlugChange,
}: StudyNotesSectionProps) {
  const categories = useMemo(() => {
    const unique = Array.from(new Set(notes.map((n) => n.category)));
    return ['All', ...unique];
  }, [notes]);

  const [activeCategory, setActiveCategory] = useState('All');
  const [readProgress, setReadProgress] = useState(0);
  const drawerBodyRef = useRef<HTMLDivElement | null>(null);

  const filtered = useMemo(() => {
    if (activeCategory === 'All') return notes;
    return notes.filter((n) => n.category === activeCategory);
  }, [notes, activeCategory]);

  const activeIndex = useMemo(() => {
    if (!activeSlug) return -1;
    return notes.findIndex((n) => n.slug === activeSlug);
  }, [notes, activeSlug]);

  const selectedNote = activeIndex >= 0 ? notes[activeIndex] : null;
  const prevNote = activeIndex > 0 ? notes[activeIndex - 1] : null;
  const nextNote = activeIndex >= 0 && activeIndex < notes.length - 1 ? notes[activeIndex + 1] : null;

  useEffect(() => {
    if (!selectedNote) return;
    setReadProgress(0);
    if (drawerBodyRef.current) {
      drawerBodyRef.current.scrollTop = 0;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onActiveSlugChange(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedNote, onActiveSlugChange]);

  const handleDrawerScroll = () => {
    const el = drawerBodyRef.current;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 0) {
      setReadProgress(100);
      return;
    }
    setReadProgress(Math.min(100, Math.round((el.scrollTop / maxScroll) * 100)));
  };

  return (
    <>
      <section id="notes" className="scroll-mt-24">
        <SectionHeading
          index="02"
          enTitle="NOTES"
          zhTitle="学习手记"
          rightSlot={
            <div className="flex flex-wrap items-center gap-1 rounded-full border border-sky-100 bg-white/90 p-1 shadow-2xs">
              {categories.map((cat) => {
                const isActive = cat === activeCategory;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`relative rounded-full px-3.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                      isActive ? 'text-white' : 'text-slate-600 hover:text-sky-700'
                    }`}
                  >
                    {isActive ? (
                      <motion.span
                        layoutId="notes-filter-pill"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 rounded-full bg-sky-500 shadow-xs"
                      />
                    ) : null}
                    <span className="relative z-10">{cat}</span>
                  </button>
                );
              })}
            </div>
          }
        />

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-sky-200 bg-white/70 py-14 text-sm text-slate-400">
            <BookOpen className="mb-2 h-5 w-5 text-sky-300" />
            <span>暂无公开发布的学习手记</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {filtered.map((note, idx) => (
              <motion.article
                key={note.id}
                layout
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ ...SPRING_SNAPPY, delay: idx * 0.05 }}
                whileHover={{ y: -4, transition: SPRING_SNAPPY }}
                onClick={() => onActiveSlugChange(note.slug)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onActiveSlugChange(note.slug);
                  }
                }}
                className="group/note relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-sky-100/90 bg-white/95 p-5 shadow-[0_14px_34px_-22px_rgba(14,165,233,0.24)] transition-colors hover:border-sky-300 sm:p-6"
              >
                <span
                  aria-hidden="true"
                  className="absolute top-5 bottom-5 left-0 w-1 rounded-r-full bg-sky-300/70 transition-all duration-300 group-hover/note:top-3 group-hover/note:bottom-3 group-hover/note:bg-sky-500"
                />

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tech text-[11px] font-bold text-sky-600">
                        NOTE.{String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-medium text-sky-700">
                        {note.category}
                      </span>
                    </div>

                    <span className="font-mono-tech inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Clock className="h-3 w-3 text-sky-500" />
                      <span>{note.readingMinutes} min read</span>
                    </span>
                  </div>

                  <h3 className="font-editorial mt-3 line-clamp-2 text-base font-bold tracking-[0.01em] leading-snug text-slate-900 transition-colors group-hover/note:text-sky-700 sm:text-[18px]">
                    {note.title}
                  </h3>

                  <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600">
                    {note.summary}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
                  <div className="flex flex-wrap gap-1.5">
                    {note.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200/75"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>

                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-sky-600">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>阅读手记</span>
                  </span>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </section>

      {/* Slide-Over Daylight Markdown Reader Drawer */}
      <AnimatePresence>
        {selectedNote ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => onActiveSlugChange(null)}
            className="fixed inset-0 z-50 flex justify-end overscroll-contain bg-sky-950/25 backdrop-blur-sm"
          >
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={selectedNote.title}
              className="relative flex h-full w-full max-w-2xl flex-col border-l border-sky-100 bg-white shadow-2xl"
            >
              {/* Reading Progress Strip */}
              <div className="h-1 w-full bg-sky-50">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 to-cyan-500 transition-[width] duration-150"
                  style={{ width: `${readProgress}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-3 border-b border-sky-100 px-5 py-4 sm:px-7">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                    {selectedNote.category}
                  </span>
                  <span className="font-mono-tech text-[11px] text-slate-400">
                    {selectedNote.readingMinutes} min read
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onActiveSlugChange(null)}
                  aria-label="关闭阅读抽屉"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition-colors hover:border-sky-300 hover:text-sky-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div
                ref={drawerBodyRef}
                onScroll={handleDrawerScroll}
                className="daylight-scroll flex-1 overflow-y-auto overscroll-contain px-5 py-6 sm:px-8"
              >
                <h2 className="font-editorial text-2xl font-bold tracking-[0.01em] leading-tight text-slate-900 [text-wrap:balance] sm:text-3xl">
                  {selectedNote.title}
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-500">
                  {selectedNote.summary}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5 border-b border-sky-100 pb-5">
                  {selectedNote.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-sky-100 bg-sky-50 px-2.5 py-0.5 text-[11px] font-medium text-sky-700"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>

                <div className="study-prose mt-4 pb-4">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    rehypePlugins={[rehypeHighlight]}
                    components={{
                      pre: ({ children }) => <CodeBlockPre>{children}</CodeBlockPre>,
                      table: ({ children }) => (
                        <div className="study-table-wrap daylight-scroll my-5 overflow-x-auto rounded-xl border border-sky-100 bg-white">
                          <table>{children}</table>
                        </div>
                      ),
                    }}
                  >
                    {selectedNote.contentMd}
                  </ReactMarkdown>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-sky-100 bg-sky-50/45 px-5 py-3.5 sm:px-7">
                <button
                  type="button"
                  disabled={!prevNote}
                  onClick={() => prevNote && onActiveSlugChange(prevNote.slug)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-sky-300 hover:text-sky-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span className="max-w-[120px] truncate">
                    {prevNote ? prevNote.title : '已是第一篇'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!nextNote}
                  onClick={() => nextNote && onActiveSlugChange(nextNote.slug)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-sky-300 hover:text-sky-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span className="max-w-[120px] truncate">
                    {nextNote ? nextNote.title : '已是最后一篇'}
                  </span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </motion.aside>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
