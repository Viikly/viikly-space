import { motion, useScroll, useSpring } from 'framer-motion';
import { useRef } from 'react';
import type { TimelineItem } from '@viikly/shared';
import { SectionHeading } from '../anime/SectionHeading';
import { SPRING_GENTLE } from '../fui/MotionTokens';

interface ChronicleTimelineProps {
  timeline: TimelineItem[];
}

const TAG_STYLE: Record<TimelineItem['tag'], { label: string; badgeClass: string }> = {
  MILESTONE: { label: '里程碑', badgeClass: 'border-sky-200 bg-sky-50 text-sky-700' },
  WORK: { label: '实践经历', badgeClass: 'border-amber-200 bg-amber-50 text-amber-700' },
  EDU: { label: '学习探索', badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
};

export function ChronicleTimeline({ timeline }: ChronicleTimelineProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 85%', 'end 65%'],
  });
  const scaleY = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 26,
    restDelta: 0.001,
  });

  return (
    <section id="chronicle" className="flex scroll-mt-24 flex-col lg:col-span-5">
      <SectionHeading index="04" enTitle="STORY" zhTitle="成长物语" />

      <div className="flex flex-1 flex-col rounded-3xl border border-sky-100/90 bg-white/95 p-5 shadow-[0_14px_34px_-24px_rgba(14,165,233,0.24)] sm:p-6">
        <div ref={containerRef} className="relative flex flex-1 flex-col pl-6">
          <div
            aria-hidden="true"
            className="absolute top-2 bottom-2 left-[8px] w-0.5 rounded-full bg-slate-100"
          />
          <motion.div
            aria-hidden="true"
            style={{ scaleY }}
            className="absolute top-2 bottom-2 left-[8px] w-0.5 origin-top rounded-full bg-gradient-to-b from-sky-500 via-cyan-400 to-sky-300"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-1.5 left-[4px] h-2.5 w-2.5 rounded-full border-2 border-sky-300/90 bg-white"
          />

          <ol className="space-y-6">
            {timeline.map((item, idx) => {
              const tagMeta = TAG_STYLE[item.tag];
              return (
                <motion.li
                  key={item.id}
                  initial={{ opacity: 0, x: -10 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{ ...SPRING_GENTLE, delay: idx * 0.05 }}
                  className="group/ch relative rounded-2xl border border-transparent p-2.5 transition-colors hover:border-sky-100 hover:bg-sky-50/40"
                >
                  <span
                    aria-hidden="true"
                    className="absolute top-4 -left-[22px] flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-sky-400 bg-white transition-transform duration-200 group-hover/ch:scale-125"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                  </span>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-tech text-[11px] font-bold text-sky-600">
                      CH.{String(idx + 1).padStart(2, '0')} · {item.period}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${tagMeta.badgeClass}`}
                    >
                      {tagMeta.label}
                    </span>
                  </div>

                  <h3 className="mt-1 text-sm font-bold text-slate-900">{item.title}</h3>
                  {item.subtitle ? (
                    <p className="mt-0.5 text-xs font-medium text-slate-500">{item.subtitle}</p>
                  ) : null}
                  {item.content ? (
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.content}</p>
                  ) : null}
                </motion.li>
              );
            })}
          </ol>

          <div
            aria-hidden="true"
            className="mt-4 flex flex-1 items-end pl-2"
          >
            <div className="font-mono-tech w-full rounded-2xl border border-dashed border-sky-100 bg-sky-50/35 px-3.5 py-3 text-[11px] text-slate-500">
              <span className="text-sky-600/80">NEXT CHAPTER //</span> 持续记录工程与设计实验中的下一次折腾…
            </div>
          </div>
        </div>

        <div className="font-mono-tech mt-6 flex items-center justify-between border-t border-sky-100/80 pt-4 text-[11px] text-slate-400">
          <span>ARCHIVE CONTINUES</span>
          <span className="text-sky-600/85">持续更新中 ✦</span>
        </div>
      </div>
    </section>
  );
}
