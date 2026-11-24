import { motion, useScroll, useSpring } from 'framer-motion';
import { useRef } from 'react';
import type { TimelineItem } from '@viikly/shared';
import { FuiPanel } from '../fui/FuiPanel';
import { SPRING_GENTLE } from '../fui/MotionTokens';

interface ChronicleTimelineProps {
  timeline: TimelineItem[];
}

const TAG_STYLE: Record<TimelineItem['tag'], string> = {
  MILESTONE: 'border-sky-200 bg-sky-50 text-sky-700',
  WORK: 'border-amber-200 bg-amber-50 text-amber-700',
  EDU: 'border-emerald-200 bg-emerald-50 text-emerald-700',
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
    <FuiPanel
      id="chronicle"
      code="03 // CHRONICLE"
      title="TIMELINE LOG"
      accentStripe="amber"
      className="lg:col-span-5"
    >
      <div ref={containerRef} className="relative pl-6">
        {/* Static Base Rail */}
        <div
          aria-hidden="true"
          className="absolute top-1.5 bottom-1.5 left-[8px] w-[1.5px] bg-slate-200"
        />
        {/* Scroll-Driven Glowing Sky-Cyan Progress Spine */}
        <motion.div
          aria-hidden="true"
          style={{ scaleY }}
          className="absolute top-1.5 bottom-1.5 left-[7.5px] w-[2.5px] origin-top bg-gradient-to-b from-sky-500 via-cyan-400 to-sky-300 shadow-[0_0_8px_rgba(14,165,233,0.45)]"
        />

        <ol className="space-y-6">
          {timeline.map((item, idx) => (
            <motion.li
              key={item.id}
              initial={{ opacity: 0, x: -10 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.35 }}
              transition={{ ...SPRING_GENTLE, delay: idx * 0.05 }}
              className="group/node relative"
            >
              {/* Calibrated Marker Ring */}
              <span
                aria-hidden="true"
                className="absolute top-1 -left-[22px] flex h-3.5 w-3.5 items-center justify-center rounded-full border border-sky-400 bg-white transition-transform duration-200 group-hover/node:scale-125"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
              </span>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tech text-[11px] font-semibold text-sky-700">
                  {item.period}
                </span>
                <span
                  className={`font-mono-tech border px-1.5 py-0.5 text-[9px] font-semibold tracking-wider ${TAG_STYLE[item.tag]}`}
                >
                  {item.tag}
                </span>
              </div>

              <h3 className="mt-1 text-sm font-semibold text-slate-900">{item.title}</h3>
              {item.subtitle ? (
                <p className="mt-0.5 text-xs font-medium text-slate-500">{item.subtitle}</p>
              ) : null}
              {item.content ? (
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.content}</p>
              ) : null}
            </motion.li>
          ))}
        </ol>
      </div>
    </FuiPanel>
  );
}
