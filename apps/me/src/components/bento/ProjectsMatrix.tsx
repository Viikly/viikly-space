import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Layers, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ProjectItem } from '@viikly/shared';
import { SectionHeading } from '../anime/SectionHeading';
import { SPRING_SNAPPY } from '../fui/MotionTokens';

interface ProjectsMatrixProps {
  projects: ProjectItem[];
}

const DEFAULT_COVERS: Record<string, string> = {
  aster: '/images/work-aster.webp',
  kit: '/images/work-kit.webp',
  notes: '/images/work-notes.webp',
};

const STATUS_BADGE: Record<
  ProjectItem['status'],
  { label: string; badgeClass: string; dotClass: string }
> = {
  LIVE: {
    label: '公开中',
    badgeClass: 'border-emerald-200 bg-emerald-50/95 text-emerald-700',
    dotClass: 'bg-emerald-500',
  },
  DEV: {
    label: '开发中',
    badgeClass: 'border-amber-200 bg-amber-50/95 text-amber-700',
    dotClass: 'bg-amber-500',
  },
  ARCHIVED: {
    label: '已归档',
    badgeClass: 'border-slate-200 bg-slate-100/95 text-slate-600',
    dotClass: 'bg-slate-400',
  },
};

function resolveWorkCover(project: ProjectItem): string {
  return project.coverUrl || DEFAULT_COVERS[project.slug] || '/images/work-aster.webp';
}

export function ProjectsMatrix({ projects }: ProjectsMatrixProps) {
  const categories = useMemo(() => {
    const unique = Array.from(new Set(projects.map((p) => p.category)));
    return ['All', ...unique];
  }, [projects]);

  const [activeCategory, setActiveCategory] = useState('All');
  const [selected, setSelected] = useState<ProjectItem | null>(null);

  const filtered = useMemo(() => {
    if (activeCategory === 'All') return projects;
    return projects.filter((p) => p.category === activeCategory);
  }, [projects, activeCategory]);

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected]);

  return (
    <>
      <section id="works" className="scroll-mt-24">
        <SectionHeading
          index="01"
          enTitle="WORKS"
          zhTitle="作品企划"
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
                        layoutId="works-filter-pill"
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
            <Layers className="mb-2 h-5 w-5 text-sky-300" />
            <span>当前分类暂无公开作品</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <AnimatePresence mode="popLayout">
              {filtered.map((project, idx) => {
                const statusInfo = STATUS_BADGE[project.status];
                const isFeatured = idx === 0 && filtered.length % 2 === 1;

                return (
                  <motion.article
                    key={project.id}
                    layout
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={SPRING_SNAPPY}
                    whileHover={{ y: -4, transition: SPRING_SNAPPY }}
                    onClick={() => setSelected(project)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelected(project);
                      }
                    }}
                    className={`group/work relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-sky-100/90 bg-white shadow-[0_14px_34px_-22px_rgba(14,165,233,0.28)] transition-colors hover:border-sky-300 ${
                      isFeatured ? 'md:col-span-2 md:grid md:grid-cols-12' : ''
                    }`}
                  >
                    {/* Artwork Cover */}
                    <div
                      className={`relative overflow-hidden bg-sky-50 ${
                        isFeatured ? 'aspect-[16/10] md:col-span-7 md:aspect-auto md:h-full' : 'aspect-[16/10]'
                      }`}
                    >
                      <img
                        src={resolveWorkCover(project)}
                        alt={project.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover/work:scale-105"
                      />

                      {/* Soft top/bottom readability glaze */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-900/20 via-transparent to-transparent"
                      />

                      <span className="font-mono-tech absolute top-3.5 left-3.5 rounded-full border border-white/80 bg-white/85 px-2.5 py-0.5 text-[11px] font-bold text-sky-700 backdrop-blur-sm">
                        NO.{String(idx + 1).padStart(2, '0')}
                      </span>

                      <span
                        className={`absolute top-3.5 right-3.5 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-sm ${statusInfo.badgeClass}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dotClass}`} />
                        {statusInfo.label}
                      </span>
                    </div>

                    {/* Editorial Copy */}
                    <div
                      className={`flex flex-1 flex-col justify-between p-5 sm:p-6 ${
                        isFeatured ? 'md:col-span-5' : ''
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          {project.status === 'LIVE' ? (
                            <a
                              href={project.subdomainUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="font-mono-tech inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline"
                            >
                              {project.subdomainLabel}
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </a>
                          ) : (
                            <span className="font-mono-tech inline-flex items-center gap-1 text-xs font-semibold text-slate-400">
                              {project.subdomainLabel}
                            </span>
                          )}

                          <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-medium text-sky-700">
                            {project.category}
                          </span>
                        </div>

                        <h3 className="font-editorial mt-2 text-lg font-bold tracking-[0.01em] text-slate-900 transition-colors group-hover/work:text-sky-700 sm:text-xl">
                          {project.title}
                        </h3>

                        <p
                          className={`mt-2 text-sm leading-relaxed text-slate-600 ${
                            isFeatured ? 'line-clamp-3 md:line-clamp-5' : 'line-clamp-2'
                          }`}
                        >
                          {project.description || project.summary}
                        </p>
                      </div>

                      <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
                        <div className="flex flex-wrap gap-1.5">
                          {project.techTags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="rounded-md bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200/75"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>

                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-sky-600">
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>查看设定</span>
                        </span>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </section>

      {/* Visual Novel / Anime Magazine Split-Pane Project Dossier Modal */}
      <AnimatePresence>
        {selected ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelected(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-sky-950/25 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={SPRING_SNAPPY}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={selected.title}
              className="relative grid w-full max-w-3xl grid-cols-1 overflow-hidden rounded-3xl border border-sky-100 bg-white shadow-2xl md:grid-cols-12"
            >
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="关闭弹窗"
                className="absolute top-3.5 right-3.5 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white/90 text-slate-500 shadow-xs transition-colors hover:border-sky-300 hover:text-sky-600"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="relative aspect-[16/10] bg-sky-50 md:col-span-6 md:aspect-auto md:h-full">
                <img
                  src={resolveWorkCover(selected)}
                  alt={selected.title}
                  className="h-full w-full object-cover"
                />
                <span
                  className={`absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium backdrop-blur-sm ${
                    STATUS_BADGE[selected.status].badgeClass
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${STATUS_BADGE[selected.status].dotClass}`}
                  />
                  {STATUS_BADGE[selected.status].label}
                </span>
              </div>

              <div className="flex flex-col justify-between p-6 sm:p-7 md:col-span-6">
                <div>
                  {selected.status === 'LIVE' ? (
                    <a
                      href={selected.subdomainUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono-tech inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline"
                    >
                      <span>{selected.subdomainLabel}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <span className="font-mono-tech inline-flex items-center gap-1 text-xs font-semibold text-slate-400">
                      <span>{selected.subdomainLabel}</span>
                    </span>
                  )}
                  <h3 className="font-editorial mt-1.5 text-2xl font-bold tracking-[0.01em] text-slate-900">
                    {selected.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    {selected.description || selected.summary}
                  </p>

                  <div className="mt-5 flex flex-wrap gap-1.5">
                    {selected.techTags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-sky-100 bg-sky-50 px-3 py-1 text-xs font-medium text-sky-800"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    收起
                  </button>
                  {selected.status === 'LIVE' ? (
                    <a
                      href={selected.subdomainUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="anime-btn-sweep anime-skew inline-flex items-center rounded-xl border border-sky-500 bg-sky-50 px-5 py-2 text-xs font-semibold text-sky-700"
                    >
                      <span className="anime-unskew inline-flex items-center gap-1.5">
                        <span>前往站点</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </span>
                    </a>
                  ) : (
                    <span className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-medium text-slate-500">
                      {selected.status === 'DEV' ? '开发中 · 暂未开放' : '已归档'}
                    </span>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
