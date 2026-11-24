import { motion, useMotionTemplate, useMotionValue, useSpring } from 'framer-motion';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import type { MouseEvent } from 'react';
import { useRef, useState } from 'react';
import type { ProjectItem } from '@viikly/shared';

interface PortalCardProps {
  project: ProjectItem;
  index: number;
}

const STATUS_LABEL: Record<ProjectItem['status'], { text: string; dotClass: string }> = {
  LIVE: { text: 'ONLINE', dotClass: 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.65)]' },
  DEV: { text: 'BUILDING', dotClass: 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.55)]' },
  ARCHIVED: { text: 'ARCHIVE', dotClass: 'bg-slate-400' },
};

const SPRING_TILT = { stiffness: 320, damping: 26, mass: 0.7 };

export function PortalCard({ project, index }: PortalCardProps) {
  const cardRef = useRef<HTMLAnchorElement | null>(null);
  const [hovered, setHovered] = useState(false);
  const badge = STATUS_LABEL[project.status];

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rotateX = useSpring(rawRotateX, SPRING_TILT);
  const rotateY = useSpring(rawRotateY, SPRING_TILT);

  const pointerX = useMotionValue(50);
  const pointerY = useMotionValue(25);
  const innerGlare = useMotionTemplate`radial-gradient(320px circle at ${pointerX}% ${pointerY}%, rgba(255,255,255,0.72), rgba(186,230,253,0.18) 42%, transparent 72%)`;
  const prismEdge = useMotionTemplate`radial-gradient(240px circle at ${pointerX}% ${pointerY}%, rgba(56,189,248,0.85), rgba(255,255,255,0.95) 35%, rgba(253,224,71,0.55) 62%, transparent 78%)`;

  const handleMouseMove = (e: MouseEvent<HTMLAnchorElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const py = (e.clientY - rect.top) / Math.max(rect.height, 1);

    pointerX.set(px * 100);
    pointerY.set(py * 100);

    // Subtle 3D prism tilt (±6deg) only on fine-pointer desktops
    if (window.matchMedia('(pointer: fine)').matches) {
      rawRotateX.set((0.5 - py) * 11);
      rawRotateY.set((px - 0.5) * 11);
    }
  };

  const handleMouseLeave = () => {
    setHovered(false);
    rawRotateX.set(0);
    rawRotateY.set(0);
  };

  return (
    <motion.div
      style={{ perspective: 950 }}
      initial={{ opacity: 0, y: 26, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        type: 'spring',
        stiffness: 260,
        damping: 24,
        delay: 0.28 + index * 0.09,
      }}
    >
      <motion.a
        ref={cardRef}
        href={project.subdomainUrl}
        target="_blank"
        rel="noopener noreferrer"
        style={{ rotateX, rotateY }}
        onMouseEnter={() => setHovered(true)}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        whileTap={{ scale: 0.985 }}
        className="prism-card group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl p-6 transition-shadow duration-300 hover:shadow-[0_28px_60px_-20px_rgba(14,116,184,0.42)]"
      >
        {/* Dynamic cursor-tracked 1px prismatic border sheen */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-2xl p-[1.5px] transition-opacity duration-300"
          style={{
            opacity: hovered ? 1 : 0,
            background: prismEdge,
            WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
            WebkitMaskComposite: 'xor',
            maskComposite: 'exclude',
          }}
        />

        {/* Optical inner daylight glare */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: hovered ? 1 : 0,
            background: innerGlare,
          }}
        />

        <div className="relative z-10" style={{ transform: 'translateZ(18px)' }}>
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono-tech inline-flex items-center gap-2 rounded-full border border-sky-200/90 bg-white/85 px-3 py-1 text-[11px] font-medium tracking-wider text-sky-900 shadow-xs">
              <span className={`h-1.5 w-1.5 rounded-full ${badge.dotClass}`} />
              {project.subdomainLabel}
            </span>

            <span className="font-mono-tech text-[11px] tracking-widest text-slate-400">
              GATE // {String(index + 1).padStart(2, '0')}
            </span>
          </div>

          <div className="mt-5 flex items-start justify-between gap-3">
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 transition-colors group-hover:text-sky-700">
              {project.title}
            </h2>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-sky-200/90 bg-white/85 text-sky-700 shadow-xs transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:border-sky-500 group-hover:bg-sky-500 group-hover:text-white">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>

          <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{project.summary}</p>
        </div>

        <div
          className="relative z-10 mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-sky-900/10 pt-4"
          style={{ transform: 'translateZ(12px)' }}
        >
          <div className="flex flex-wrap gap-1.5">
            {project.techTags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-sky-50/90 px-2 py-0.5 text-[11px] font-medium text-sky-800/90 ring-1 ring-sky-200/70"
              >
                {tag}
              </span>
            ))}
          </div>

          <span className="font-mono-tech inline-flex items-center gap-1 text-[11px] font-semibold tracking-wider text-sky-700">
            <span className="transition-all duration-300 group-hover:hidden">{badge.text}</span>
            <span className="hidden items-center gap-1 text-sky-600 group-hover:inline-flex">
              ENTER GATEWAY
              <ArrowRight className="h-3 w-3" />
            </span>
          </span>
        </div>
      </motion.a>
    </motion.div>
  );
}
