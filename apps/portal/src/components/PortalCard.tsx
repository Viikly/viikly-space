import { motion, useReducedMotion } from 'framer-motion';
import { Activity, ArrowUpRight, Clock } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import type { ProbeState, ProjectItem, SubdomainProbeItem } from '@viikly/shared';
import type { SkyTheme } from './SkyWaterCanvas';

interface PortalCardProps {
  project: ProjectItem;
  index: number;
  probe?: SubdomainProbeItem;
  skyTheme?: SkyTheme;
}

interface ProbePresentation {
  label: string;
  popoverPill: string;
  dotClass: string;
  pillClass: string;
  footerHint: string;
}

const SHUTTER_TRANSITION = {
  duration: 0.62,
  ease: [0.32, 0.72, 0, 1] as const,
};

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
      pillClass: 'border-slate-300 bg-slate-100 text-slate-700',
      footerHint: project.category,
    };
  }

  if (state === 'ONLINE') {
    const label =
      probe?.latencyMs !== null && probe?.latencyMs !== undefined
        ? `ONLINE · ${probe.latencyMs}ms`
        : 'ONLINE';
    return {
      label,
      popoverPill: label,
      dotClass: 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.65)]',
      pillClass: 'border-emerald-300/90 bg-emerald-50 text-emerald-800',
      footerHint: probe?.statusCode ? `HTTP ${probe.statusCode}` : project.category,
    };
  }

  if (state === 'DEGRADED') {
    const label =
      probe?.latencyMs !== null && probe?.latencyMs !== undefined
        ? `SLOW · ${probe.latencyMs}ms`
        : 'DEGRADED';
    return {
      label,
      popoverPill: label,
      dotClass: 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.55)]',
      pillClass: 'border-amber-300/90 bg-amber-50 text-amber-800',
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
      pillClass: 'border-amber-300/90 bg-amber-50 text-amber-800',
      footerHint: isLocalPreview ? '开发中 · 敬请期待' : project.category,
    };
  }

  if (state === 'OFFLINE') {
    if (isLocalPreview) {
      return {
        label: 'LOCAL PREVIEW',
        popoverPill: 'LOCAL · READY',
        dotClass: 'bg-sky-500 motion-safe:animate-pulse shadow-[0_0_8px_rgba(14,165,233,0.6)]',
        pillClass: 'border-sky-300/90 bg-sky-50 text-sky-800',
        footerHint: '本地预览 · 线上自动探测延迟',
      };
    }
    return {
      label: 'STANDBY',
      popoverPill: 'STANDBY',
      dotClass: 'bg-sky-300',
      pillClass: 'border-slate-300 bg-slate-100 text-slate-700',
      footerHint: '待唤醒 / 探测超时',
    };
  }

  // Initial neutral state prior to async /api/public/probe completion (never claim ONLINE early)
  return isLocalPreview
    ? {
        label: 'LOCAL PREVIEW',
        popoverPill: 'LOCAL · READY',
        dotClass: 'bg-sky-500 shadow-[0_0_8px_rgba(14,165,233,0.55)]',
        pillClass: 'border-sky-300/90 bg-sky-50 text-sky-800',
        footerHint: '本地预览 · 线上自动探测延迟',
      }
    : {
        label: 'CHECKING',
        popoverPill: 'CHECKING · 探测中',
        dotClass: 'bg-sky-300',
        pillClass: 'border-sky-200/90 bg-sky-50 text-sky-800',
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

function resolveLaunchUrl(rawUrl: string, skyTheme?: SkyTheme): string {
  if (!skyTheme) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname === 'me.viikly.com') {
      parsed.searchParams.set('sky', skyTheme);
      return parsed.toString();
    }
  } catch {
    // ignore URL parse errors
  }
  return rawUrl;
}

export function PortalCard({ project, index, probe, skyTheme }: PortalCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [isShutterOpen, setIsShutterOpen] = useState(false);

  const isLocalPreview =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  const isLaunchable = project.status === 'LIVE';
  const launchUrl = resolveLaunchUrl(project.subdomainUrl, skyTheme);
  const statusMeta = resolveProbePresentation(project, probe, isLocalPreview);

  useEffect(() => {
    const closeShutter = () => setIsShutterOpen(false);
    const onVisibilityChange = () => {
      if (document.hidden) setIsShutterOpen(false);
    };
    window.addEventListener('blur', closeShutter);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('blur', closeShutter);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const handlePointerEnter = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'touch') return;
    setIsShutterOpen(true);
  };

  const handlePointerMove = (e: PointerEvent<HTMLElement>) => {
    if (prefersReducedMotion || e.pointerType === 'touch' || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    cardRef.current.style.setProperty('--spot-x', `${relX.toFixed(1)}px`);
    cardRef.current.style.setProperty('--spot-y', `${relY.toFixed(1)}px`);
  };

  const handlePointerLeave = () => {
    setIsShutterOpen(false);
  };

  const handleFocus = (e: FocusEvent<HTMLElement>) => {
    if (e.currentTarget.matches(':focus-visible')) {
      setIsShutterOpen(true);
    }
  };

  const handleBlur = () => {
    setIsShutterOpen(false);
  };

  const handleAnchorClick = (e: MouseEvent<HTMLAnchorElement>) => {
    e.currentTarget.blur();
    setIsShutterOpen(false);
  };

  const cardLayers = (
    <>
      {/* Behind Layer: Revealed Detail Panel (stays crisp and opaque; uncovered right -> left by shutter) */}
      <div
        aria-hidden={!isShutterOpen}
        className="col-start-1 row-start-1 relative z-[2] flex flex-col justify-between bg-gradient-to-br from-[#eef7ff] via-[#f8fcff] to-[#edf6ff] px-5 py-4.5 sm:px-6 sm:py-5"
      >
        {/* Subtle cursor spotlight strictly behind Detail Layer text */}
        <span
          aria-hidden="true"
          className={`portal-card-spotlight pointer-events-none absolute inset-0 z-[1] transition-opacity duration-300 ${
            isShutterOpen ? 'opacity-100' : 'opacity-0'
          }`}
        />

        <motion.div
          animate={prefersReducedMotion ? undefined : { x: isShutterOpen ? 0 : 14 }}
          transition={SHUTTER_TRANSITION}
          className="relative z-[2] flex flex-1 flex-col justify-between will-change-transform"
        >
          <div className="flex items-center justify-between gap-2 border-b border-sky-200/80 pb-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="font-mono-tech shrink-0 text-[11px] font-bold tracking-wider text-sky-700">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="font-mono-tech truncate text-xs font-semibold text-slate-900">
                {project.subdomainLabel}
              </span>
              <span
                className={`font-mono-tech inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusMeta.pillClass}`}
              >
                <Activity className="h-3 w-3" />
                <span>{statusMeta.popoverPill}</span>
              </span>
            </div>

            {isLaunchable ? (
              <span className="font-mono-tech inline-flex shrink-0 items-center gap-1 rounded-full border border-sky-400/80 bg-sky-500 px-2.5 py-0.5 text-[10px] font-semibold text-white shadow-xs">
                <span>前往站点</span>
                <ArrowUpRight className="h-3 w-3" />
              </span>
            ) : (
              <span className="font-mono-tech inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-[10px] font-medium text-slate-600">
                <Clock className="h-3 w-3" />
                <span>暂未开放</span>
              </span>
            )}
          </div>

          <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed font-normal text-slate-800">
            {project.description || project.summary}
          </p>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-sky-200/70 pt-2">
            <div className="flex flex-wrap gap-1">
              {project.techTags.slice(0, 4).map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-white px-2 py-0.5 text-[10px] font-medium text-sky-900 ring-1 ring-sky-200"
                >
                  {tag}
                </span>
              ))}
            </div>
            <div className="font-mono-tech flex shrink-0 items-center gap-2 text-[10px] font-medium text-slate-600">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3 text-sky-600" />
                <span>探测: {formatCheckedTime(probe?.checkedAt)}</span>
              </span>
              <span className="hidden sm:inline">· {statusMeta.footerHint}</span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Front Layer: Opaque Sliding Window Shutter (glides visibly right -> left behind overflow-hidden) */}
      <motion.div
        aria-hidden={isShutterOpen}
        initial={false}
        animate={
          prefersReducedMotion
            ? { opacity: isShutterOpen ? 0 : 1 }
            : { x: isShutterOpen ? '-103%' : '0%' }
        }
        transition={prefersReducedMotion ? { duration: 0.2 } : SHUTTER_TRANSITION}
        className={`col-start-1 row-start-1 relative z-10 flex items-center justify-between gap-4 border-r-2 border-sky-300/90 bg-gradient-to-br from-[#ffffff] via-[#f7fbff] to-[#ffffff] px-5 py-4.5 shadow-[16px_0_32px_-8px_rgba(14,116,184,0.34)] will-change-transform sm:px-6 sm:py-5 ${
          isShutterOpen && prefersReducedMotion ? 'pointer-events-none' : ''
        }`}
      >
        {/* Subtle cursor spotlight behind overview content */}
        <span
          aria-hidden="true"
          className="portal-card-spotlight pointer-events-none absolute inset-0 z-[1] opacity-100"
        />

        {/* Left vertical cerulean accent bar */}
        <span
          aria-hidden="true"
          className="absolute top-3 bottom-3 left-0 z-[3] w-1 rounded-r-full bg-sky-400/75 transition-all duration-300 group-hover:top-2 group-hover:bottom-2 group-hover:bg-sky-500"
        />

        {/* Left Chapter Number + Core Text */}
        <div className="relative z-10 min-w-0 flex-1">
          {/* Fixed-height single-line meta row (0.00px CLS) */}
          <div className="flex h-6 flex-nowrap items-center gap-2.5 overflow-hidden">
            <span className="font-mono-tech shrink-0 text-xs font-bold tracking-wider text-sky-600">
              {String(index + 1).padStart(2, '0')}
            </span>
            <span aria-hidden="true" className="h-3 w-px shrink-0 bg-sky-900/15" />
            <span className="font-mono-tech inline-flex shrink-0 items-center gap-1.5 rounded-full border border-sky-200/90 bg-white/95 px-2.5 py-0.5 text-[11px] font-medium text-sky-900">
              <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
              {project.subdomainLabel}
            </span>
            <span className="font-mono-tech hidden shrink-0 text-[10px] tracking-wider text-slate-600 sm:inline">
              {statusMeta.label}
            </span>
          </div>

          <h2 className="mt-2 truncate text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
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
          <div className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-sky-200/90 bg-white text-sky-700 shadow-xs transition-all duration-300 group-hover:scale-105 group-hover:border-sky-500 group-hover:bg-sky-500 group-hover:text-white">
            <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
        ) : (
          <div
            title={project.status === 'DEV' ? '开发中 · 暂未开放外跳' : '已归档'}
            className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-200/90 bg-white/90 text-slate-400 shadow-2xs"
          >
            <Clock className="h-4 w-4" />
          </div>
        )}
      </motion.div>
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
      className="group relative z-10"
    >
      <div
        ref={cardRef}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        {isLaunchable ? (
          <a
            href={launchUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleAnchorClick}
            onFocus={handleFocus}
            onBlur={handleBlur}
            className="portal-bookmark relative grid overflow-hidden rounded-2xl motion-safe:transition-transform motion-safe:duration-150 motion-safe:active:scale-[0.992]"
          >
            {cardLayers}
          </a>
        ) : (
          <div
            aria-disabled="true"
            className="portal-bookmark relative grid cursor-default overflow-hidden rounded-2xl"
          >
            {cardLayers}
          </div>
        )}
      </div>
    </motion.div>
  );
}
