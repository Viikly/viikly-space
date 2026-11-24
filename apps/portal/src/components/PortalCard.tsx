import { motion } from 'framer-motion';
import { Activity, ArrowUpRight, Clock } from 'lucide-react';
import type { ProbeState, ProjectItem, SubdomainProbeItem } from '@viikly/shared';

interface PortalCardProps {
  project: ProjectItem;
  index: number;
  probe?: SubdomainProbeItem;
}

const STATIC_BADGE: Record<ProjectItem['status'], { label: string; dotClass: string }> = {
  LIVE: { label: 'ONLINE', dotClass: 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.65)]' },
  DEV: { label: 'BUILDING', dotClass: 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.55)]' },
  ARCHIVED: { label: 'ARCHIVE', dotClass: 'bg-slate-400' },
};

const PROBE_BADGE: Record<ProbeState, { label: string; dotClass: string; pillClass: string }> = {
  ONLINE: {
    label: 'ONLINE',
    dotClass: 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.65)]',
    pillClass: 'border-emerald-200 bg-emerald-50/90 text-emerald-700',
  },
  DEGRADED: {
    label: 'DEGRADED',
    dotClass: 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.55)]',
    pillClass: 'border-amber-200 bg-amber-50/90 text-amber-700',
  },
  DEV: {
    label: 'BUILDING',
    dotClass: 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.55)]',
    pillClass: 'border-amber-200 bg-amber-50/90 text-amber-700',
  },
  OFFLINE: {
    label: 'OFFLINE',
    dotClass: 'bg-rose-400',
    pillClass: 'border-rose-200 bg-rose-50/90 text-rose-700',
  },
};

function formatCheckedTime(iso: string | undefined): string {
  if (!iso) return '本地预设';
  try {
    return new Date(iso).toLocaleTimeString('zh-CN', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '刚刚';
  }
}

export function PortalCard({ project, index, probe }: PortalCardProps) {
  const badge = probe ? PROBE_BADGE[probe.state] : STATIC_BADGE[project.status];
  const metaRight =
    probe && probe.latencyMs !== null ? `${badge.label} · ${probe.latencyMs}ms` : badge.label;

  return (
    <motion.div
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
      className="group relative"
    >
      <a
        href={project.subdomainUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="portal-bookmark relative block overflow-hidden rounded-2xl px-5 py-4.5 sm:px-6 sm:py-5"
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
              <span className="font-mono-tech hidden shrink-0 text-[10px] tracking-wider text-slate-500 sm:inline">
                {metaRight}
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
      </a>

      {/* Desktop Frosted Glass Live-Probe Hover Preview Popover (floats vertically within right column so left headline stays 100% clear) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none invisible absolute right-0 left-0 z-30 hidden rounded-2xl border border-white/95 bg-white/92 p-4 opacity-0 shadow-[0_24px_48px_-18px_rgba(14,116,184,0.34)] backdrop-blur-xl transition-all duration-200 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 lg:block ${
          index === 0
            ? 'bottom-[calc(100%+12px)] translate-y-2'
            : 'top-[calc(100%+12px)] -translate-y-2'
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-sky-100 pb-2.5">
          <span className="font-mono-tech truncate text-[11px] font-semibold text-sky-700">
            {project.subdomainLabel}
          </span>
          <span
            className={`font-mono-tech inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
              probe ? PROBE_BADGE[probe.state].pillClass : 'border-sky-200 bg-sky-50 text-sky-700'
            }`}
          >
            <Activity className="h-3 w-3" />
            <span>{metaRight}</span>
          </span>
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
          {project.description || project.summary}
        </p>

        <div className="mt-3 flex flex-wrap gap-1">
          {project.techTags.map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-sky-50 px-2 py-0.5 text-[10px] font-medium text-sky-800 ring-1 ring-sky-200/70"
            >
              {tag}
            </span>
          ))}
        </div>

        <div className="font-mono-tech mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[10px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3 text-sky-500" />
            <span>探测: {formatCheckedTime(probe?.checkedAt)}</span>
          </span>
          <span>
            {probe?.statusCode ? `HTTP ${probe.statusCode}` : project.category}
          </span>
        </div>
      </div>
    </motion.div>
  );
}
