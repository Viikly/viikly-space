import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import type { ProjectItem } from '@viikly/shared';

interface PortalCardProps {
  project: ProjectItem;
  index: number;
}

const STATUS_BADGE: Record<ProjectItem['status'], { label: string; dotClass: string }> = {
  LIVE: { label: 'ONLINE', dotClass: 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.65)]' },
  DEV: { label: 'BUILDING', dotClass: 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.55)]' },
  ARCHIVED: { label: 'ARCHIVE', dotClass: 'bg-slate-400' },
};

export function PortalCard({ project, index }: PortalCardProps) {
  const badge = STATUS_BADGE[project.status];

  return (
    <motion.a
      href={project.subdomainUrl}
      target="_blank"
      rel="noopener noreferrer"
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{
        type: 'spring',
        stiffness: 260,
        damping: 25,
        delay: 0.25 + index * 0.09,
      }}
      whileHover={{ x: 6 }}
      whileTap={{ scale: 0.99 }}
      className="portal-bookmark group relative block overflow-hidden rounded-2xl px-5 py-4.5 sm:px-6 sm:py-5"
    >
      {/* Specular diagonal sweep */}
      <span aria-hidden="true" className="portal-bookmark-sheen" />

      {/* Left vertical cerulean accent bar */}
      <span
        aria-hidden="true"
        className="absolute top-3 bottom-3 left-0 w-1 rounded-r-full bg-sky-400/75 transition-all duration-300 group-hover:top-2 group-hover:bottom-2 group-hover:bg-sky-500"
      />

      <div className="relative z-10 flex items-center justify-between gap-4">
        {/* Left Chapter Number + Core Text */}
        <div className="min-w-0 flex-1">
          {/* Fixed-height single-line meta row (0.00px CLS) */}
          <div className="flex h-6 flex-nowrap items-center gap-2.5 overflow-hidden">
            <span className="font-mono-tech shrink-0 text-xs font-bold tracking-wider text-sky-600">
              {String(index + 1).padStart(2, '0')}
            </span>
            <span aria-hidden="true" className="h-3 w-px shrink-0 bg-sky-900/15" />
            <span className="font-mono-tech inline-flex shrink-0 items-center gap-1.5 rounded-full border border-sky-200/90 bg-white/85 px-2.5 py-0.5 text-[11px] font-medium text-sky-900">
              <span className={`h-1.5 w-1.5 rounded-full ${badge.dotClass}`} />
              {project.subdomainLabel}
            </span>
            <span className="font-mono-tech hidden shrink-0 text-[10px] tracking-widest text-slate-400 sm:inline">
              {badge.label}
            </span>
          </div>

          <h2 className="mt-2 truncate text-lg font-semibold tracking-tight text-slate-900 transition-colors group-hover:text-sky-700 sm:text-xl">
            {project.title}
          </h2>

          <p className="mt-1 line-clamp-1 text-sm text-slate-600">{project.summary}</p>

          {/* Fixed single-line non-wrapping tags row (0.00px CLS) */}
          <div className="mt-3 flex h-6 flex-nowrap items-center gap-1.5 overflow-hidden">
            {project.techTags.slice(0, 3).map((tag, tagIdx) => (
              <span
                key={tag}
                className={`shrink-0 rounded-md bg-sky-50/90 px-2 py-0.5 text-[11px] font-medium text-sky-800 ring-1 ring-sky-200/70 ${
                  tagIdx >= 2 ? 'hidden sm:inline-flex' : ''
                }`}
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        {/* Fixed-dimension right launch button (never changes container height) */}
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-sky-200/90 bg-white/85 text-sky-700 shadow-xs transition-all duration-300 group-hover:scale-105 group-hover:border-sky-500 group-hover:bg-sky-500 group-hover:text-white">
          <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </div>
      </div>
    </motion.a>
  );
}
