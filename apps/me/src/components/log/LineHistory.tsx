import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import type { TimelineItem } from '@viikly/shared';
import { Construction } from 'lucide-react';

interface LineHistoryProps {
  timeline: TimelineItem[];
}

const TAG_META: Record<
  string,
  {
    branchZh: string;
    color: string;
    pillClass: string;
  }
> = {
  EDU: {
    branchZh: '学业线 · EDU',
    color: '#10B981',
    pillClass: 'border-emerald-200 bg-emerald-50/90 text-emerald-800',
  },
  WORK: {
    branchZh: '实践线 · WORK',
    color: '#F59E0B',
    pillClass: 'border-amber-200 bg-amber-50/90 text-amber-800',
  },
  MILESTONE: {
    branchZh: '本线 · MILESTONE',
    color: '#0EA5E9',
    pillClass: 'border-sky-200 bg-sky-50/90 text-sky-800',
  },
};

export function LineHistory({ timeline }: LineHistoryProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 85%', 'end 65%'],
  });
  const scaleY = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 28,
    restDelta: 0.001,
  });

  if (timeline.length === 0) {
    return (
      <div data-guide="沿线历程" className="line-panel-wrap">
        <div className="line-panel rounded-xl px-6 py-12 text-center">
          <p className="font-mono-tech text-xs tracking-[0.2em] text-slate-400">
            LINE LOG STANDBY
          </p>
          <p className="mt-2 text-sm text-slate-600">沿线里程站牌整理中。</p>
        </div>
      </div>
    );
  }

  return (
    <div data-guide="沿线历程" className="line-panel-wrap">
      <div className="line-panel overflow-hidden rounded-xl">
        {/* Header Bar */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-5 py-3.5">
          <div>
            <span className="font-mono-tech text-[11px] font-semibold tracking-[0.18em] text-sky-700">
              沿线大事记 · LINE HISTORY
            </span>
          </div>
          <span className="font-mono-tech rounded bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200/80">
            {timeline.length} STOPS
          </span>
        </div>

        {/* Vertical Rail Trunk & Stops */}
        <div ref={containerRef} className="relative px-4 py-6 sm:px-6">
          {/* Base Rail Track */}
          <div
            aria-hidden="true"
            className="absolute top-9 bottom-20 left-7 w-1 -translate-x-1/2 rounded-full bg-slate-200 sm:left-9"
          />

          {/* Scroll-filled Active Sky Rail */}
          <motion.div
            aria-hidden="true"
            className="absolute top-9 bottom-20 left-7 w-1 -translate-x-1/2 rounded-full bg-gradient-to-b from-sky-400 via-sky-500 to-cyan-500 sm:left-9"
            style={{
              scaleY: prefersReduced ? 1 : scaleY,
              transformOrigin: 'top',
            }}
          />

          <ol className="relative flex flex-col gap-6">
            {timeline.map((item, idx) => {
              const tagInfo = TAG_META[item.tag] ?? TAG_META.MILESTONE;
              return (
                <li
                  key={item.id}
                  className="relative pl-9 sm:pl-12"
                >
                  {/* Station Node Marker */}
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 left-3 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full border-[3px] bg-white shadow-2xs sm:left-3"
                    style={{ borderColor: tagInfo.color }}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: tagInfo.color }}
                    />
                  </span>

                  {/* Station Card Content */}
                  <div className="rounded-xl border border-slate-200/85 bg-white/95 p-4 transition-colors hover:border-sky-300">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-tech inline-flex items-center rounded bg-sky-600 px-2 py-0.5 text-[11px] font-bold text-white tabular-nums">
                          {item.period}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${tagInfo.pillClass}`}
                        >
                          {tagInfo.branchZh}
                        </span>
                      </div>
                      <span className="font-mono-tech text-[10px] text-slate-400">
                        STOP #{String(idx + 1).padStart(2, '0')}
                      </span>
                    </div>

                    <h3 className="mt-2.5 text-base font-bold text-slate-900">
                      {item.title}
                    </h3>
                    {item.subtitle ? (
                      <p className="mt-0.5 text-xs font-medium text-sky-700">
                        {item.subtitle}
                      </p>
                    ) : null}
                    {item.content ? (
                      <p className="mt-2 text-sm leading-relaxed text-slate-600">
                        {item.content}
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>

          {/* Terminal Extension Under Construction */}
          <div className="relative mt-6 pl-9 sm:pl-12">
            <span
              aria-hidden="true"
              className="absolute -top-4 left-3 h-7 -translate-x-1/2 border-l-2 border-dashed border-amber-400"
            />
            <span
              aria-hidden="true"
              className="absolute top-3 left-3 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full border-2 border-dashed border-amber-500 bg-amber-50"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            </span>

            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/90 px-4 py-3"
              style={{
                background:
                  'repeating-linear-gradient(-45deg, rgba(254, 243, 199, 0.72) 0px, rgba(254, 243, 199, 0.72) 10px, rgba(255, 251, 235, 0.92) 10px, rgba(255, 251, 235, 0.92) 20px)',
              }}
            >
              <div className="flex items-center gap-2.5">
                <Construction className="h-4 w-4 text-amber-700" />
                <div>
                  <p className="font-mono-tech text-xs font-extrabold tracking-wider text-amber-950">
                    工事中 · NEXT CHAPTER
                  </p>
                  <p className="text-xs text-amber-900/80">
                    晴空线下一区间正在延伸铺轨中…
                  </p>
                </div>
              </div>
              <span className="font-mono-tech rounded border border-amber-400/70 bg-white/90 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                EXTENDING
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
