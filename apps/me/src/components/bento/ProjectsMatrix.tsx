import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Layers, Maximize2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ProjectItem } from '@viikly/shared';
import { FuiPanel } from '../fui/FuiPanel';
import { SPRING_SNAPPY } from '../fui/MotionTokens';
import { StatusPill } from '../fui/StatusPill';

interface ProjectsMatrixProps {
  projects: ProjectItem[];
}

function BlueprintCover({ project, idx }: { project: ProjectItem; idx: number }) {
  if (project.coverUrl) {
    return (
      <img
        src={project.coverUrl}
        alt={project.title}
        loading="lazy"
        className="h-full w-full object-cover transition-transform duration-500 group-hover/card:scale-[1.04]"
      />
    );
  }

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-sky-50/90 via-white to-slate-100 p-4">
      {/* Fine engineering blueprint SVG contours & concentric arcs */}
      <svg
        aria-hidden="true"
        viewBox="0 0 320 150"
        className="pointer-events-none absolute inset-0 h-full w-full transition-transform duration-500 group-hover/card:scale-105"
        fill="none"
      >
        <defs>
          <pattern
            id={`grid-${project.id}`}
            width="16"
            height="16"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 16 0 L 0 0 0 16"
              stroke="rgba(148,163,184,0.22)"
              strokeWidth="0.7"
            />
          </pattern>
        </defs>
        <rect width="320" height="150" fill={`url(#grid-${project.id})`} />
        <circle
          cx="265"
          cy="30"
          r="64"
          stroke={project.accentColor}
          strokeOpacity="0.24"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        <circle
          cx="265"
          cy="30"
          r="94"
          stroke="rgba(14,165,233,0.16)"
          strokeWidth="1"
        />
        <path
          d="M-10 125 Q 90 78, 175 112 T 330 85"
          stroke={project.accentColor}
          strokeOpacity="0.28"
          strokeWidth="1.2"
        />
        <path
          d="M-10 138 Q 105 95, 195 124 T 330 104"
          stroke="rgba(148,163,184,0.32)"
          strokeWidth="1"
        />
      </svg>

      <div className="relative z-10 flex items-center justify-between">
        <span className="font-mono-tech border border-slate-200/90 bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
          MOD // {String(idx + 1).padStart(2, '0')}
        </span>
      </div>

      <div className="relative z-10 flex items-end justify-between">
        <div>
          <span
            className="mb-1 inline-block h-1 w-8"
            style={{ backgroundColor: project.accentColor }}
          />
          <p className="font-mono-tech text-xl font-black tracking-tight text-slate-800/90">
            {project.slug.toUpperCase()}
          </p>
        </div>
        <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-widest text-slate-400">
          {project.category}
        </span>
      </div>
    </div>
  );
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
      <FuiPanel
        id="projects"
        code="01 // PROJECTS"
        title="SUBDOMAIN DEPLOYMENT MATRIX"
        className="lg:col-span-12"
        rightSlot={
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-0.5">
            {categories.map((cat) => {
              const isActive = cat === activeCategory;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`relative rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                    isActive ? 'text-sky-700' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {isActive ? (
                    <motion.span
                      layoutId="projects-filter-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-md bg-white shadow-xs ring-1 ring-slate-200/80"
                    />
                  ) : null}
                  <span className="relative z-10">{cat}</span>
                </button>
              );
            })}
          </div>
        }
      >
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center border border-dashed border-slate-200 py-12 text-sm text-slate-400">
            <Layers className="mb-2 h-5 w-5 text-slate-300" />
            <span>当前分类暂无公开子域名项目</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {filtered.map((project, idx) => (
                <motion.article
                  key={project.id}
                  layout
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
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
                  className="fui-chamfer-sm group/card relative flex cursor-pointer flex-col justify-between overflow-hidden border border-slate-200/90 bg-slate-50/45 transition-all hover:border-sky-300 hover:bg-white hover:shadow-[0_18px_38px_-18px_rgba(14,165,233,0.34)]"
                >
                  {/* Hover corner reticle lock-on brackets */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-2 left-2 z-20 h-2 w-2 border-t border-l border-sky-500 opacity-0 transition-all duration-200 group-hover/card:translate-x-0.5 group-hover/card:translate-y-0.5 group-hover/card:opacity-100"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-2 left-2 z-20 h-2 w-2 border-b border-l border-sky-500 opacity-0 transition-all duration-200 group-hover/card:translate-x-0.5 group-hover/card:-translate-y-0.5 group-hover/card:opacity-100"
                  />

                  <div>
                    <div className="relative h-36 overflow-hidden border-b border-slate-200/75">
                      <BlueprintCover project={project} idx={idx} />

                      <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
                        <StatusPill status={project.status} />
                      </div>
                    </div>

                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <a
                            href={project.subdomainUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="font-mono-tech inline-flex items-center gap-1 text-[11px] font-semibold text-sky-600 hover:underline"
                          >
                            {project.subdomainLabel}
                            <ArrowUpRight className="h-3 w-3 transition-transform group-hover/card:translate-x-0.5 group-hover/card:-translate-y-0.5" />
                          </a>
                          <h3 className="mt-1 truncate text-base font-semibold text-slate-900 transition-colors group-hover/card:text-sky-700">
                            {project.title}
                          </h3>
                        </div>

                        <span
                          title="展开战术档案详情"
                          className="flex h-7 w-7 shrink-0 items-center justify-center border border-slate-200 bg-white text-slate-400 transition-colors group-hover/card:border-sky-200 group-hover/card:text-sky-600"
                        >
                          <Maximize2 className="h-3.5 w-3.5" />
                        </span>
                      </div>

                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                        {project.summary}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/60 px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {project.techTags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="border border-slate-200/80 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <span className="font-mono-tech text-[10px] font-medium text-slate-400 group-hover/card:text-sky-600">
                      INSPECT →
                    </span>
                  </div>
                </motion.article>
              ))}
            </AnimatePresence>
          </div>
        )}
      </FuiPanel>

      {/* FUI Tactical Detail Modal */}
      <AnimatePresence>
        {selected ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelected(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-sm"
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
              className="fui-chamfer relative w-full max-w-xl overflow-hidden border border-sky-200 bg-white shadow-2xl"
            >
              {/* Modal Top Strip */}
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3 pr-7">
                <div className="flex items-center gap-2.5">
                  <span className="h-3.5 w-1 bg-sky-500" />
                  <span className="font-mono-tech text-xs font-bold tracking-widest text-sky-600">
                    PROJECT DOSSIER // {selected.slug.toUpperCase()}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
                  aria-label="关闭详情"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="relative h-44 border-b border-slate-200">
                <BlueprintCover project={selected} idx={0} />
                <div className="absolute top-3 right-3">
                  <StatusPill status={selected.status} />
                </div>
              </div>

              <div className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-tech text-xs font-semibold text-sky-600">
                    {selected.subdomainLabel}
                  </span>
                  <span className="font-mono-tech text-[11px] text-slate-400">
                    CATEGORY // {selected.category}
                  </span>
                </div>

                <h3 className="mt-1.5 text-xl font-bold text-slate-900">{selected.title}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                  {selected.description || selected.summary}
                </p>

                <div className="mt-5 flex flex-wrap gap-1.5">
                  {selected.techTags.map((tag) => (
                    <span
                      key={tag}
                      className="border border-sky-100 bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="font-mono-tech border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    CLOSE
                  </button>
                  <a
                    href={selected.subdomainUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="fui-btn-sweep fui-chamfer-sm font-mono-tech inline-flex items-center gap-2 border border-sky-500 bg-sky-50 px-5 py-2 text-xs font-semibold tracking-wider text-sky-700"
                  >
                    <span>LAUNCH {selected.subdomainLabel.toUpperCase()}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
