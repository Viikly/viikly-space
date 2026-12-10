import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Layers, Sparkles } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { ProjectItem } from '@viikly/shared';
import { SPRING_SNAPPY } from '../fui/MotionTokens';
import { ProjectDetailModal, resolveWorkCover } from './ProjectDetailModal';

interface TrainFormationProps {
  projects: ProjectItem[];
}

function resolveCarriageLed(project: ProjectItem): {
  label: string;
  dotClass: string;
} {
  if (project.status === 'LIVE') {
    return { label: `▶ 営業中 · ${project.subdomainLabel}`, dotClass: 'bg-emerald-500' };
  }
  if (project.status === 'DEV') {
    return { label: '回送 · 整備中 DEV', dotClass: 'bg-amber-500' };
  }
  return { label: '留置 · ARCHIVED', dotClass: 'bg-slate-400' };
}

function CarriagePantograph() {
  return (
    <div aria-hidden="true" className="mb-[-1px] flex justify-center">
      <svg viewBox="0 0 84 22" width="84" height="22" fill="none">
        <path d="M18 20 L34 8 L50 8 L66 20" stroke="#0369A1" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M26 20 L42 9 L58 20" stroke="#0EA5E9" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="26" y1="6" x2="58" y2="6" stroke="#0369A1" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="16" y="19" width="52" height="3" rx="1" fill="#64748B" />
      </svg>
    </div>
  );
}

function CarriageBogie() {
  return (
    <div className="flex items-start gap-2">
      <div className="flex flex-col items-center">
        <div className="h-2.5 w-16 rounded-md bg-slate-600" />
        <div className="-mt-1 flex gap-4">
          <span className="block h-[18px] w-[18px] rounded-full border-2 border-slate-400 bg-slate-800 shadow-xs" />
          <span className="block h-[18px] w-[18px] rounded-full border-2 border-slate-400 bg-slate-800 shadow-xs" />
        </div>
      </div>
    </div>
  );
}

export function TrainFormation({ projects }: TrainFormationProps) {
  const categories = useMemo(() => {
    const unique = Array.from(new Set(projects.map((p) => p.category)));
    return ['All', ...unique];
  }, [projects]);

  const [activeCategory, setActiveCategory] = useState('All');
  const [selected, setSelected] = useState<ProjectItem | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const filtered = useMemo(() => {
    if (activeCategory === 'All') return projects;
    return projects.filter((p) => p.category === activeCategory);
  }, [projects, activeCategory]);

  const scrollCarriage = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const step = el.clientWidth < 640 ? Math.round(el.clientWidth * 0.84) : 504;
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  return (
    <>
      <section aria-label="晴空线车辆编组展示" className="space-y-4">
        {/* Top Row: Destination Filter Chips + Carriage Scroll Controls */}
        <div className="line-panel-wrap">
          <div className="line-panel flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 sm:px-5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono-tech mr-1.5 text-[10px] font-bold tracking-wider text-slate-500">
                行先 //
              </span>
              {categories.map((cat) => {
                const isActive = cat === activeCategory;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`relative rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      isActive
                        ? 'text-white'
                        : 'border border-slate-200 bg-white text-slate-600 hover:border-sky-300 hover:text-sky-700'
                    }`}
                  >
                    {isActive ? (
                      <motion.span
                        layoutId="works-destination-pill"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 rounded-full bg-sky-500 shadow-2xs"
                      />
                    ) : null}
                    <span className="relative z-10">{cat}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <span className="font-mono-tech text-[11px] font-semibold text-slate-500">
                {filtered.length} 両編成
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => scrollCarriage(-1)}
                  aria-label="上一节车厢"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:border-sky-400 hover:text-sky-700"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollCarriage(1)}
                  aria-label="下一节车厢"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:border-sky-400 hover:text-sky-700"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Horizontal Train Formation Track */}
        {filtered.length === 0 ? (
          <div className="line-panel-wrap">
            <div className="line-panel flex flex-col items-center justify-center rounded-2xl py-16 text-sm text-slate-400">
              <Layers className="mb-2 h-5 w-5 text-sky-300" />
              <span>当前行先编组暂无公开车厢</span>
            </div>
          </div>
        ) : (
          <div className="relative">
            <div
              ref={trackRef}
              className="daylight-scroll flex snap-x snap-mandatory overflow-x-auto pt-2 pb-4"
            >
              <div className="relative inline-flex min-w-full flex-col">
                <div className="flex items-end px-2 sm:px-4">
                  {filtered.map((project, idx) => {
                    const isLead = idx === 0;
                    const led = resolveCarriageLed(project);
                    const carNum = String(idx + 1).padStart(2, '0');

                    return (
                      <div key={project.id} className="flex shrink-0 snap-center items-end">
                        {/* Coupler between adjacent carriages */}
                        {idx > 0 ? (
                          <div
                            aria-hidden="true"
                            className="mb-12 flex h-12 w-5 shrink-0 items-center justify-center sm:w-6"
                          >
                            <span className="block h-5 w-full rounded-xs border-y border-slate-400 bg-slate-500/80 shadow-inner" />
                          </div>
                        ) : null}

                        {/* Single Railway Carriage */}
                        <div className="flex w-[82vw] max-w-[480px] shrink-0 flex-col md:w-[480px]">
                          {/* Roof Pantograph ONLY on Carriage 1 */}
                          {isLead ? <CarriagePantograph /> : <div className="h-[21px]" />}

                          <motion.article
                            whileHover={{ y: -4, transition: SPRING_SNAPPY }}
                            onClick={() => setSelected(project)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelected(project);
                              }
                            }}
                            className={`group relative flex cursor-pointer flex-col overflow-hidden border border-slate-300 bg-white/95 shadow-[0_18px_40px_-24px_rgba(15,23,42,0.35)] backdrop-blur-md transition-colors hover:border-sky-400 ${
                              isLead
                                ? 'rounded-tl-[44px] rounded-tr-xl rounded-b-lg'
                                : 'rounded-t-xl rounded-b-lg'
                            }`}
                          >
                            {/* Carriage Roofline */}
                            <div
                              aria-hidden="true"
                              className="h-1.5 w-full border-b border-slate-200 bg-slate-100"
                            />

                            {/* Lead Car Headlight */}
                            {isLead ? (
                              <span
                                aria-hidden="true"
                                title="先頭車ヘッドライト"
                                className="absolute top-6 left-2.5 z-20 h-3.5 w-3.5 rounded-full border border-amber-500 bg-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.9)]"
                              />
                            ) : null}

                            {/* Top LED Destination Sign */}
                            <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/90 px-4 py-2 pl-7">
                              <div className="flex min-w-0 items-center gap-2">
                                <span
                                  className={`h-2 w-2 shrink-0 rounded-full ${led.dotClass}`}
                                />
                                <span className="dot-matrix truncate text-[11px]">
                                  {led.label}
                                </span>
                              </div>
                              <span className="font-mono-tech shrink-0 rounded bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                                {project.category}
                              </span>
                            </div>

                            {/* Picture Window + Narrow Door Side Windows */}
                            <div className="flex items-stretch gap-2 px-3 pt-3 sm:px-4">
                              {/* Left Door Narrow Window */}
                              <div
                                aria-hidden="true"
                                className="hidden w-5 shrink-0 flex-col items-center justify-center rounded-md border border-slate-200 bg-slate-100/80 sm:flex"
                              >
                                <span className="h-24 w-2.5 rounded-sm border border-sky-200 bg-sky-50/90" />
                              </div>

                              {/* Main 16:9 Scenic Cover Window */}
                              <div className="relative aspect-[16/9] flex-1 overflow-hidden rounded-xl border-2 border-sky-100 bg-sky-50">
                                <img
                                  src={resolveWorkCover(project)}
                                  alt={project.title}
                                  loading="lazy"
                                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                />
                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/15 to-white/30"
                                />
                              </div>

                              {/* Right Door Narrow Window */}
                              <div
                                aria-hidden="true"
                                className="hidden w-5 shrink-0 flex-col items-center justify-center rounded-md border border-slate-200 bg-slate-100/80 sm:flex"
                              >
                                <span className="h-24 w-2.5 rounded-sm border border-sky-200 bg-sky-50/90" />
                              </div>
                            </div>

                            {/* Carriage Interior Copy */}
                            <div className="flex flex-1 flex-col justify-between px-4 pt-3 pb-3.5 sm:px-5">
                              <div>
                                <h2 className="font-editorial text-lg font-bold text-slate-900 transition-colors group-hover:text-sky-700 sm:text-xl">
                                  {project.title}
                                </h2>
                                <p className="mt-1 line-clamp-2 text-[13.5px] leading-relaxed text-slate-600">
                                  {project.summary}
                                </p>
                              </div>

                              <div className="mt-3 flex flex-wrap gap-1.5">
                                {project.techTags.slice(0, 3).map((tag) => (
                                  <span
                                    key={tag}
                                    className="rounded-md bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200/80"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            </div>

                            {/* 8px Signature Sky-Blue Waist Stripe & Car Number */}
                            <div className="flex h-2 w-full bg-[#0EA5E9]" />
                            <div className="font-mono-tech flex items-center justify-between bg-slate-50/90 px-4 py-1.5 text-[10px] font-bold text-slate-600">
                              <span>
                                CAR {carNum} · {idx + 1}号车
                              </span>
                              <span className="inline-flex items-center gap-1 text-sky-600">
                                <Sparkles className="h-3 w-3" />
                                <span>查看设定 →</span>
                              </span>
                            </div>
                          </motion.article>

                          {/* Two Bogies Under Carriage */}
                          <div className="flex justify-between px-10 sm:px-14">
                            <CarriageBogie />
                            <CarriageBogie />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Steel Rail Track Running Across Full Formation Width */}
                <div aria-hidden="true" className="rail-track w-full" />
              </div>
            </div>
          </div>
        )}
      </section>

      <ProjectDetailModal project={selected} onClose={() => setSelected(null)} />
    </>
  );
}
