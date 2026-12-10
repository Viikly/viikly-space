import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, X } from 'lucide-react';
import { useEffect } from 'react';
import type { ProjectItem } from '@viikly/shared';
import { SPRING_SNAPPY } from '../fui/MotionTokens';

export const DEFAULT_COVERS: Record<string, string> = {
  aster: '/images/work-aster.webp',
  kit: '/images/work-kit.webp',
  notes: '/images/work-notes.webp',
};

export const STATUS_BADGE: Record<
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

export function resolveWorkCover(project: ProjectItem): string {
  return project.coverUrl || DEFAULT_COVERS[project.slug] || '/images/work-aster.webp';
}

interface ProjectDetailModalProps {
  project: ProjectItem | null;
  onClose: () => void;
}

export function ProjectDetailModal({ project, onClose }: ProjectDetailModalProps) {
  useEffect(() => {
    if (!project) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [project, onClose]);

  return (
    <AnimatePresence>
      {project ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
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
            aria-label={project.title}
            className="relative grid w-full max-w-3xl grid-cols-1 overflow-hidden rounded-3xl border border-sky-100 bg-white shadow-2xl md:grid-cols-12"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭弹窗"
              className="absolute top-3.5 right-3.5 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white/90 text-slate-500 shadow-xs transition-colors hover:border-sky-300 hover:text-sky-600"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative aspect-[16/10] bg-sky-50 md:col-span-6 md:aspect-auto md:h-full">
              <img
                src={resolveWorkCover(project)}
                alt={project.title}
                className="h-full w-full object-cover"
              />
              <span
                className={`absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium backdrop-blur-sm ${
                  STATUS_BADGE[project.status].badgeClass
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${STATUS_BADGE[project.status].dotClass}`}
                />
                {STATUS_BADGE[project.status].label}
              </span>
            </div>

            <div className="flex flex-col justify-between p-6 sm:p-7 md:col-span-6">
              <div>
                {project.status === 'LIVE' ? (
                  <a
                    href={project.subdomainUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono-tech inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline"
                  >
                    <span>{project.subdomainLabel}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  <span className="font-mono-tech inline-flex items-center gap-1 text-xs font-semibold text-slate-400">
                    <span>{project.subdomainLabel}</span>
                  </span>
                )}
                <h3 className="font-editorial mt-1.5 text-2xl font-bold tracking-[0.01em] text-slate-900">
                  {project.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  {project.description || project.summary}
                </p>

                <div className="mt-5 flex flex-wrap gap-1.5">
                  {project.techTags.map((tag) => (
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
                  onClick={onClose}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  收起
                </button>
                {project.status === 'LIVE' ? (
                  <a
                    href={project.subdomainUrl}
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
                    {project.status === 'DEV' ? '开发中 · 暂未开放' : '已归档'}
                  </span>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
