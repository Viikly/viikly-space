import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { Activity, ArrowUpRight, Clock } from 'lucide-react';
import { useRef, type PointerEvent } from 'react';
import type { ProbeState, ProjectItem, SubdomainProbeItem } from '@viikly/shared';

interface PortalCardProps {
  project: ProjectItem;
  index: number;
  probe?: SubdomainProbeItem;
}

interface ProbePresentation {
  label: string;
  popoverPill: string;
  dotClass: string;
  pillClass: string;
  footerHint: string;
}

const TILT_SPRING = { stiffness: 240, damping: 24, mass: 0.7 };

function resolveProbePresentation(
  project: ProjectItem,
  probe: SubdomainProbeItem | undefined,
  isLocalPreview: boolean
): ProbePresentation {
  const state: ProbeState | 'STATIC' = probe ? probe.state : 'STATIC';

  if (project.status === 'ARCHIVED') {
    return {
      label: 'ARCHIVE',
      popoverPill: 'ARCHIVE',
      dotClass: 'bg-slate-400',
      pillClass: 'border-slate-200 bg-slate-50/95 text-slate-600',
      footerHint: project.category,
    };
  }

  if (state === 'ONLINE') {
    const label = probe?.latencyMs !== null && probe?.latencyMs !== undefined
      ? `ONLINE · ${probe.latencyMs}ms`
      : 'ONLINE';
    return {
      label,
      popoverPill: label,
      dotClass: 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.65)]',
      pillClass: 'border-emerald-200 bg-emerald-50/90 text-emerald-700',
      footerHint: probe?.statusCode ? `HTTP ${probe.statusCode}` : project.category,
    };
  }

  if (state === 'DEGRADED') {
    const label = probe?.latencyMs !== null && probe?.latencyMs !== undefined
      ? `SLOW · ${probe.latencyMs}ms`
      : 'DEGRADED';
    return {
      label,
      popoverPill: label,
      dotClass: 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.55)]',
      pillClass: 'border-amber-200 bg-amber-50/90 text-amber-700',
      footerHint: probe?.statusCode ? `HTTP ${probe.statusCode}` : '响应较慢',
    };
  }

  if (state === 'DEV' || project.status === 'DEV') {
    const reachableLatency =
      probe?.latencyMs !== null && probe?.latencyMs !== undefined ? ` · ${probe.latencyMs}ms` : '';
    return {
      label: isLocalPreview ? `IN DEV${reachableLatency}` : `BUILDING${reachableLatency}`,
      popoverPill: isLocalPreview ? 'IN DEV · 构建中' : `BUILDING${reachableLatency}`,
      dotClass: 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.55)]',
      pillClass: 'border-amber-200 bg-amber-50/90 text-amber-700',
      footerHint: isLocalPreview ? '开发中 · 敬请期待' : project.category,
    };
  }

  if (state === 'OFFLINE') {
    if (isLocalPreview) {
      return {
        label: 'LOCAL PREVIEW',
        popoverPill: 'LOCAL · READY',
        dotClass: 'bg-sky-500 animate-pulse shadow-[0_0_8px_rgba(14,165,233,0.6)]',
        pillClass: 'border-sky-200 bg-sky-50/95 text-sky-700',
        footerHint: '本地预览 · 线上自动探测延迟',
      };
    }
    return {
      label: 'STANDBY',
      popoverPill: 'STANDBY',
      dotClass: 'bg-sky-300',
      pillClass: 'border-slate-200 bg-slate-50/95 text-slate-600',
      footerHint: '待唤醒 / 探测超时',
    };
  }

  // Initial static state prior to async /api/public/probe completion
  return isLocalPreview
    ? {
        label: 'LOCAL PREVIEW',
        popoverPill: 'LOCAL · READY',
        dotClass: 'bg-sky-500 shadow-[0_0_8px_rgba(14,165,233,0.55)]',
        pillClass: 'border-sky-200 bg-sky-50/95 text-sky-700',
        footerHint: '本地预览 · 线上自动探测延迟',
      }
    : {
        label: 'ONLINE',
        popoverPill: 'ONLINE',
        dotClass: 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.65)]',
        pillClass: 'border-emerald-200 bg-emerald-50/90 text-emerald-700',
        footerHint: project.category,
      };
}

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
  const cardRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rotateX = useSpring(rawRotateX, TILT_SPRING);
  const rotateY = useSpring(rawRotateY, TILT_SPRING);

  const isLocalPreview =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  const isLaunchable = project.status === 'LIVE';
  const statusMeta = resolveProbePresentation(project, probe, isLocalPreview);

  const handlePointerMove = (e: PointerEvent<HTMLElement>) => {
    if (prefersReducedMotion || e.pointerType === 'touch' || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    cardRef.current.style.setProperty('--spot-x', `${relX.toFixed(1)}px`);
    cardRef.current.style.setProperty('--spot-y', `${relY.toFixed(1)}px`);

    const nx = relX / Math.max(rect.width, 1) - 0.5;
    const ny = relY / Math.max(rect.height, 1) - 0.5;
    rawRotateY.set(nx * 5.6);
    rawRotateX.set(-ny * 4.4);
  };

  const handlePointerLeave = () => {
    rawRotateX.set(0);
    rawRotateY.set(0);
  };

  const cardInner = (
    <>
      {/* Cursor-following frosted glass refraction highlight */}
      <span
        aria-hidden="true"
        className="portal-card-spotlight pointer-events-none absolute inset-0 z-[1] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />

      {/* Specular diagonal sweep */}
      <span aria-hidden="true" className="portal-bookmark-sheen z-[2]" />

      {/* Left vertical cerulean accent bar */}
      <span
        aria-hidden="true"
        className="absolute top-3 bottom-3 left-0 z-[3] w-1 rounded-r-full bg-sky-400/75 transition-all duration-300 group-hover:top-2 group-hover:bottom-2 group-hover:bg-sky-500"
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
              <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
              {project.subdomainLabel}
            </span>
            <span className="font-mono-tech hidden shrink-0 text-[10px] tracking-wider text-slate-500 sm:inline">
              {statusMeta.label}
            </span>
          </div>

          <h2 className="mt-2 truncate text-lg font-semibold tracking-tight text-slate-900 transition-colors group-hover:text-sky-700 sm:text-xl">
            {project.title}
          </h2>

          <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-slate-600">{project.summary}</p>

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

        {/* Fixed-dimension right launch button (muted & non-navigating for undeployed subdomains) */}
        {isLaunchable ? (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-sky-200/90 bg-white/85 text-sky-700 shadow-xs transition-all duration-300 group-hover:scale-105 group-hover:border-sky-500 group-hover:bg-sky-500 group-hover:text-white">
            <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
        ) : (
          <div
            title={project.status === 'DEV' ? '开发中 · 暂未开放外跳' : '已归档'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-200/90 bg-white/75 text-slate-400 shadow-2xs"
          >
            <Clock className="h-4 w-4" />
          </div>
        )}
      </div>
    </>
  );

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
      whileHover={prefersReducedMotion ? undefined : { x: 5 }}
      whileTap={prefersReducedMotion || !isLaunchable ? undefined : { scale: 0.992 }}
      className="group relative z-10 hover:z-30 focus-within:z-30"
    >
      <div
        ref={cardRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        {isLaunchable ? (
          <motion.a
            href={project.subdomainUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={
              prefersReducedMotion
                ? undefined
                : { transformPerspective: 900, rotateX, rotateY }
            }
            className="portal-bookmark relative block overflow-hidden rounded-2xl px-5 py-4.5 will-change-transform sm:px-6 sm:py-5"
          >
            {cardInner}
          </motion.a>
        ) : (
          <motion.div
            aria-disabled="true"
            style={
              prefersReducedMotion
                ? undefined
                : { transformPerspective: 900, rotateX, rotateY }
            }
            className="portal-bookmark relative block cursor-default overflow-hidden rounded-2xl px-5 py-4.5 will-change-transform sm:px-6 sm:py-5"
          >
            {cardInner}
          </motion.div>
        )}
      </div>

      {/* Desktop Frosted Glass Live-Probe Hover Preview Popover (opens downward below hovered card so top navbar & section heading stay 100% clear) */}
      <div
        aria-hidden="true"
        className="pointer-events-none invisible absolute top-[calc(100%+10px)] right-0 left-0 z-30 hidden -translate-y-2 rounded-2xl border border-white/95 bg-white/96 p-3.5 opacity-0 shadow-[0_24px_48px_-18px_rgba(14,116,184,0.34)] backdrop-blur-xl transition-all duration-200 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 lg:block"
      >
        <div className="flex items-center justify-between gap-2 border-b border-sky-100 pb-2">
          <span className="font-mono-tech truncate text-[11px] font-semibold text-sky-700">
            {project.subdomainLabel}
          </span>
          <span
            className={`font-mono-tech inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusMeta.pillClass}`}
          >
            <Activity className="h-3 w-3" />
            <span>{statusMeta.popoverPill}</span>
          </span>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-slate-600">
          {project.description || project.summary}
        </p>

        <div className="mt-2.5 flex flex-wrap gap-1">
          {project.techTags.map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-sky-50 px-2 py-0.5 text-[10px] font-medium text-sky-800 ring-1 ring-sky-200/70"
            >
              {tag}
            </span>
          ))}
        </div>

        <div className="font-mono-tech mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[10px] text-slate-500">
          <span className="inline-flex shrink-0 items-center gap-1">
            <Clock className="h-3 w-3 text-sky-500" />
            <span>探测: {formatCheckedTime(probe?.checkedAt)}</span>
          </span>
          <span className="truncate">{statusMeta.footerHint}</span>
        </div>
      </div>
    </motion.div>
  );
}
