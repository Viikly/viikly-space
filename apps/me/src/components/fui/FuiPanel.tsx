import { motion, useMotionTemplate, useMotionValue } from 'framer-motion';
import type { MouseEvent, ReactNode } from 'react';
import { useState } from 'react';
import { BENTO_ITEM, SPRING_SNAPPY } from './MotionTokens';

interface FuiPanelProps {
  code: string;
  title: string;
  rightSlot?: ReactNode;
  children: ReactNode;
  className?: string;
  accentStripe?: 'cyan' | 'amber' | 'none';
  interactive?: boolean;
  id?: string;
}

export function FuiPanel({
  code,
  title,
  rightSlot,
  children,
  className = '',
  accentStripe = 'cyan',
  interactive = false,
  id,
}: FuiPanelProps) {
  const [hovered, setHovered] = useState(false);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const spotlightBorder = useMotionTemplate`radial-gradient(280px circle at ${mouseX}px ${mouseY}px, rgba(14, 165, 233, 0.58), rgba(56, 189, 248, 0.16) 45%, transparent 72%)`;
  const spotlightSurface = useMotionTemplate`radial-gradient(380px circle at ${mouseX}px ${mouseY}px, rgba(224, 242, 254, 0.26), transparent 65%)`;

  const handleMouseMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  return (
    <motion.section
      id={id}
      variants={BENTO_ITEM}
      whileHover={interactive ? { y: -3, transition: SPRING_SNAPPY } : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setHovered(false)}
      className={`fui-chamfer group relative overflow-hidden bg-white shadow-[0_10px_30px_-20px_rgba(15,23,42,0.18)] ${className}`}
    >
      {/* Base 1px architectural border + 45deg top-right chamfer corner stroke */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 border border-[#D9E2EC] transition-colors duration-300 group-hover:border-sky-300/75"
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 18 18"
        className="pointer-events-none absolute top-0 right-0 z-20 h-[18px] w-[18px] text-[#D9E2EC] transition-colors duration-300 group-hover:text-sky-400"
        fill="none"
      >
        <path d="M1 0 L18 17" stroke="currentColor" strokeWidth="1.5" />
      </svg>

      {/* Daylight Spotlight Border */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 p-[1px] transition-opacity duration-300"
        style={{
          opacity: hovered ? 1 : 0,
          background: spotlightBorder,
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
        }}
      />

      {/* Ultra-subtle daylight surface sheen */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: hovered ? 1 : 0,
          background: spotlightSurface,
        }}
      />

      {/* Top Module Header Strip */}
      <header className="relative z-10 flex items-center justify-between gap-3 border-b border-slate-200/75 bg-slate-50/85 px-5 py-3 pr-7">
        <div className="flex items-center gap-2.5">
          <span className="h-3.5 w-1 bg-sky-500" />
          <span className="font-mono-tech text-[11px] font-bold tracking-widest text-sky-600">
            {code}
          </span>
          <span className="hidden text-slate-300 sm:inline">/</span>
          <span className="text-xs font-medium tracking-wide text-slate-500">{title}</span>
        </div>

        <div className="flex items-center gap-2.5">
          {rightSlot}
          {accentStripe !== 'none' ? (
            <div
              aria-hidden="true"
              className={`hidden h-3 w-11 sm:block ${
                accentStripe === 'amber' ? 'fui-stripe-amber' : 'fui-stripe'
              }`}
            />
          ) : null}
        </div>
      </header>

      <div className="relative z-10 p-5 sm:p-6">{children}</div>
    </motion.section>
  );
}
