import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Layers, Sparkles } from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';
import type { ProjectItem } from '@viikly/shared';
import { SPRING_SNAPPY } from '../fui/MotionTokens';
import {
  BELT_BAND,
  CAB_W,
  CabEnd,
  CarriageUnderframe,
  Catenary,
  Gangway,
  RoofGear,
  SKIRT,
  Viaduct,
} from './CarParts';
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

/** 小方窗带：沿车身上部一排，夜晚/白天都只是淡淡的玻璃色。 */
function WindowBand() {
  return (
    <div aria-hidden="true" className="flex items-center gap-[5px] px-5 sm:px-6">
      {Array.from({ length: 16 }, (_, i) => (
        <span
          key={i}
          className="h-[7px] flex-1 rounded-[2px] bg-gradient-to-b from-sky-200/90 to-sky-400/70"
        />
      ))}
    </div>
  );
}

/** 车轮周长（px）：滚动这么远车轮转一圈 */
const WHEEL_CIRCUMFERENCE = Math.PI * 18;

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

  const rafRef = useRef(0);
  const handleScroll = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      const el = trackRef.current;
      if (!el) return;
      const deg = (el.scrollLeft / WHEEL_CIRCUMFERENCE) * 360;
      el.style.setProperty('--wheel-rot', `${deg.toFixed(1)}deg`);
    });
  }, []);

  const scrollCarriage = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const step = el.clientWidth < 640 ? Math.round(el.clientWidth * 0.84) : 504;
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  return (
    <>
      <section data-guide="车厢编组" aria-label="晴空线车辆编组展示" className="space-y-4">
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
              onScroll={handleScroll}
              className="daylight-scroll flex snap-x snap-mandatory overflow-x-auto pt-12 pb-2"
            >
              {/* 不收缩、按内容撑宽：接触网与高架随整列车一起延伸 */}
              <div className="relative flex w-max min-w-full shrink-0 flex-col">
                <Catenary />
                <div
                  className="flex items-stretch"
                  style={{ paddingInline: CAB_W + 12 }}
                >
                  {filtered.map((project, idx) => {
                    const isLead = idx === 0;
                    const isTail = idx === filtered.length - 1;
                    const led = resolveCarriageLed(project);
                    const carNum = String(idx + 1).padStart(2, '0');

                    return (
                      <div key={project.id} className="flex shrink-0 snap-center items-stretch">
                        {idx > 0 ? <Gangway /> : null}

                        <div className="relative flex w-[82vw] max-w-[480px] shrink-0 flex-col md:w-[480px]">
                          <motion.div
                            whileHover={{ y: -3, transition: SPRING_SNAPPY }}
                            className="relative flex flex-1 flex-col"
                          >
                            <RoofGear pantograph={idx % 2 === 0} />
                            {isLead ? <CabEnd /> : null}
                            {isTail ? <CabEnd tail /> : null}

                            <article
                              onClick={() => setSelected(project)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setSelected(project);
                                }
                              }}
                              className={`group relative flex flex-1 cursor-pointer flex-col overflow-hidden bg-white shadow-[0_22px_44px_-26px_rgba(15,23,42,0.4)] ring-1 ring-slate-200 transition-shadow hover:ring-sky-300 ${
                                isLead ? 'rounded-tl-none' : 'rounded-tl-[12px]'
                              } ${isTail ? 'rounded-tr-none' : 'rounded-tr-[12px]'}`}
                            >
                              {/* 车顶高光 + 雨檐线 */}
                              <div
                                aria-hidden="true"
                                className="h-2.5 w-full border-b border-slate-200/70 bg-gradient-to-b from-slate-100 to-white"
                              />

                              {/* 行先 LED + 类别 */}
                              <div className="flex items-center justify-between gap-2 px-5 pt-1.5 pb-2 sm:px-6">
                                <div className="flex min-w-0 items-center gap-2 rounded-md bg-slate-50 px-2 py-1 ring-1 ring-slate-200/80">
                                  <span
                                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${led.dotClass}`}
                                  />
                                  <span className="dot-matrix truncate text-[10.5px]">
                                    {led.label}
                                  </span>
                                </div>
                                <span className="font-mono-tech shrink-0 text-[10px] font-bold tracking-wider text-sky-600">
                                  {project.category}
                                </span>
                              </div>

                              <WindowBand />

                              {/* 景观大窗 */}
                              <div className="px-4 pt-3 sm:px-6">
                                <div className="relative aspect-[16/9] overflow-hidden rounded-[10px] bg-sky-50 ring-1 ring-sky-100">
                                  <img
                                    src={resolveWorkCover(project)}
                                    alt={project.title}
                                    loading="lazy"
                                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                                  />
                                  <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,0)_40%,rgba(255,255,255,0.35)_48%,rgba(255,255,255,0)_56%)] opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                                  />
                                </div>
                              </div>

                              <div className="flex flex-1 flex-col justify-between px-4 pt-3 pb-4 sm:px-6">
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

                              {/* 涂装：金色细线 + 晴空青腰带 + 裙板（高度与车头端盖对齐） */}
                              <div aria-hidden="true" className="h-[2px] w-full bg-amber-300/90" />
                              <div
                                className="font-mono-tech relative flex items-center justify-between bg-[#0EA5E9] px-4 text-[10px] font-bold tracking-wider text-white"
                                style={{ height: BELT_BAND }}
                              >
                                <span aria-hidden="true" className="absolute inset-x-0 top-[5px] h-px bg-white/45" />
                                <span className="relative">
                                  CAR {carNum} · {idx + 1}号车
                                </span>
                                <span className="relative inline-flex items-center gap-1 opacity-90 transition-opacity group-hover:opacity-100">
                                  <Sparkles className="h-3 w-3" />
                                  查看设定 →
                                </span>
                              </div>
                              <div
                                aria-hidden="true"
                                className="w-full bg-gradient-to-b from-slate-200 to-slate-400"
                                style={{ height: SKIRT }}
                              />
                            </article>
                          </motion.div>

                          <CarriageUnderframe />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <Viaduct />
              </div>
            </div>
          </div>
        )}
      </section>

      <ProjectDetailModal project={selected} onClose={() => setSelected(null)} />
    </>
  );
}
