import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Check, ChevronLeft, ChevronRight, Copy, Eye, Heart, Signpost, X } from 'lucide-react';
import { isValidElement, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import remarkGfm from 'remark-gfm';
import type { NoteGrowthStage, NoteItem } from '@viikly/shared';
import { useNoteEngagement } from '../../hooks/useNoteEngagement';
import { noteSlugFromPath, rewriteWikiLinks } from '../../lib/wikiLinks';

const GROWTH_META: Record<NoteGrowthStage, { icon: string; label: string; cls: string }> = {
  seedling: { icon: '🌱', label: '种子', cls: 'border-lime-200 bg-lime-50 text-lime-700' },
  budding: { icon: '🌿', label: '生长中', cls: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  evergreen: { icon: '🌳', label: '常青', cls: 'border-teal-200 bg-teal-50 text-teal-700' },
};

function formatDay(iso: string): string {
  const d = new Date(iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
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

interface NoteReaderDrawerProps {
  notes: NoteItem[];
  activeSlug: string | null;
  onActiveSlugChange: (slug: string | null) => void;
}

export function NoteReaderDrawer({
  notes,
  activeSlug,
  onActiveSlugChange,
}: NoteReaderDrawerProps) {
  const [readProgress, setReadProgress] = useState(0);
  const drawerBodyRef = useRef<HTMLDivElement | null>(null);

  const activeIndex = useMemo(() => {
    if (!activeSlug) return -1;
    return notes.findIndex((n) => n.slug === activeSlug);
  }, [notes, activeSlug]);

  const selectedNote = activeIndex >= 0 ? notes[activeIndex] : null;
  const { engagement, backlinks, liked, liking, like } = useNoteEngagement(selectedNote?.slug ?? null);
  const renderedMd = useMemo(
    () =>
      selectedNote
        ? rewriteWikiLinks(selectedNote.contentMd, (slug) => notes.find((n) => n.slug === slug)?.title)
        : '',
    [selectedNote, notes]
  );
  const growth = GROWTH_META[selectedNote?.growthStage ?? 'evergreen'] ?? GROWTH_META.evergreen;
  const prevNote = activeIndex > 0 ? notes[activeIndex - 1] : null;
  const nextNote =
    activeIndex >= 0 && activeIndex < notes.length - 1 ? notes[activeIndex + 1] : null;

  // 父组件每次重渲染都会传入新的回调；用 ref 持有，避免滚动位置被意外重置
  const onChangeRef = useRef(onActiveSlugChange);
  onChangeRef.current = onActiveSlugChange;
  const selectedSlug = selectedNote?.slug ?? null;

  useEffect(() => {
    if (!selectedSlug) return;
    setReadProgress(0);
    if (drawerBodyRef.current) {
      drawerBodyRef.current.scrollTop = 0;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onChangeRef.current(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedSlug]);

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
                {engagement ? (
                  <span className="font-mono-tech inline-flex items-center gap-1 text-[11px] text-slate-400">
                    <Eye className="h-3 w-3" />
                    {engagement.views}
                  </span>
                ) : null}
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
              <p className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-semibold ${growth.cls}`}>
                  <span aria-hidden="true">{growth.icon}</span>
                  {growth.label}
                </span>
                {formatDay(selectedNote.updatedAt) ? (
                  <span className="font-mono-tech">最后打磨于 {formatDay(selectedNote.updatedAt)}</span>
                ) : null}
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
                    a: ({ href, children }) => {
                      const slug = noteSlugFromPath(href);
                      if (slug) {
                        return (
                          <a
                            href={href}
                            onClick={(e) => {
                              e.preventDefault();
                              onActiveSlugChange(slug);
                            }}
                            className="note-wiki-link"
                          >
                            {children}
                          </a>
                        );
                      }
                      const external = Boolean(href && /^https?:\/\//.test(href));
                      return (
                        <a href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                          {children}
                        </a>
                      );
                    },
                    table: ({ children }) => (
                      <div className="study-table-wrap daylight-scroll my-5 overflow-x-auto rounded-xl border border-sky-100 bg-white">
                        <table>{children}</table>
                      </div>
                    ),
                  }}
                >
                  {renderedMd}
                </ReactMarkdown>
              </div>

              {engagement ? (
                <div className="flex items-center justify-center border-t border-sky-100 py-5">
                  <button
                    type="button"
                    onClick={() => void like()}
                    disabled={liked || liking}
                    aria-pressed={liked}
                    className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
                      liked
                        ? 'border-rose-200 bg-rose-50 text-rose-600'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-rose-300 hover:text-rose-600'
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${liked ? 'fill-rose-500 text-rose-500' : ''}`} />
                    <span>{liked ? '已点赞' : '喜欢这篇'}</span>
                    <span className="font-mono-tech text-xs">{engagement.likes}</span>
                  </button>
                </div>
              ) : null}

              {backlinks && backlinks.items.length > 0 ? (
                <section aria-label="反向链接" className="mb-4 rounded-2xl border border-sky-100 bg-sky-50/50 p-4">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold text-sky-800">
                    <Signpost className="h-3.5 w-3.5" />
                    从这些站可以到达这里
                  </h3>
                  <ul className="mt-2.5 flex flex-col gap-2">
                    {backlinks.items.map((item) => (
                      <li key={item.slug}>
                        <button
                          type="button"
                          onClick={() => onActiveSlugChange(item.slug)}
                          className="group flex w-full items-start gap-2 rounded-xl border border-white bg-white px-3 py-2 text-left transition-colors hover:border-sky-300"
                        >
                          <span aria-hidden="true" className="mt-0.5 text-sm">
                            {(GROWTH_META[item.growthStage] ?? GROWTH_META.evergreen).icon}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-semibold text-slate-900 group-hover:text-sky-700">
                              {item.title}
                            </span>
                            <span className="line-clamp-1 text-[11px] text-slate-500">{item.summary}</span>
                          </span>
                          <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-sky-600" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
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
  );
}
