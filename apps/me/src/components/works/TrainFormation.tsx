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

/** 低矮导流罩受电弓（与 BulletTrain 同款），顶到车厢上方的接触网。 */
function CarriagePantograph() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 96 30"
      width="96"
      height="30"
      fill="none"
      className="absolute -top-[29px] left-[22%] z-10"
    >
      <path d="M12 30 Q16 23 28 22 L68 22 Q80 23 84 30 Z" fill="#94A3B8" />
      <path
        d="M34 22 L56 12 L42 3"
        stroke="#334155"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx="56" cy="12" r="2" fill="#334155" />
      <rect x="28" y="0.5" width="30" height="3" rx="1.5" fill="#1E293B" />
    </svg>
  );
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

/** 车底：裙板遮住转向架，只露出车轮下沿。 */
function CarriageUnderframe() {
  return (
    <div aria-hidden="true" className="relative h-[14px]">
      {[0.17, 0.83].map((pos) => (
        <div
          key={pos}
          className="absolute top-0 flex -translate-x-1/2 gap-[18px]"
          style={{ left: `${pos * 100}%` }}
        >
          {[0, 1].map((w) => (
            <span
              key={w}
              className="block h-[14px] w-[22px] overflow-hidden"
              style={{ clipPath: 'inset(0 0 0 0)' }}
            >
              <span className="-mt-[8px] block h-[22px] w-[22px] rounded-full bg-slate-700 ring-[3px] ring-slate-500 ring-inset" />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

/** 车厢之间的贯通道风挡。 */
function Gangway() {
  return (
    <div
      aria-hidden="true"
      className="flex w-3 shrink-0 flex-col justify-center self-stretch pb-[30px] sm:w-4"
    >
      <span
        className="block h-[46%] w-full rounded-[3px] border-y border-slate-300"
        style={{
          background: 'repeating-linear-gradient(90deg, #E2E8F0 0 2px, #CBD5E1 2px 3px)',
        }}
      />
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
              className="daylight-scroll flex snap-x snap-mandatory overflow-x-auto pt-10 pb-4"
            >
              <div className="relative inline-flex min-w-full flex-col">
                {/* 接触网 */}
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 -top-[31px] h-px bg-slate-500/50"
                />
                <div className="flex items-stretch px-2 sm:px-4">
                  {filtered.map((project, idx) => {
                    const isLead = idx === 0;
                    const isTail = idx === filtered.length - 1 && filtered.length > 1;
                    const led = resolveCarriageLed(project);
                    const carNum = String(idx + 1).padStart(2, '0');

                    return (
                      <div key={project.id} className="flex shrink-0 snap-center items-stretch">
                        {idx > 0 ? <Gangway /> : null}

                        <div className="relative flex w-[82vw] max-w-[480px] shrink-0 flex-col md:w-[480px]">
                          {idx % 3 === 0 ? <CarriagePantograph /> : null}

                          <motion.article
                            whileHover={{ y: -3, transition: SPRING_SNAPPY }}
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
                              isLead
                                ? 'rounded-tl-[48px] rounded-tr-[14px] rounded-b-[10px]'
                                : isTail
                                  ? 'rounded-tl-[14px] rounded-tr-[48px] rounded-b-[10px]'
                                  : 'rounded-t-[14px] rounded-b-[10px]'
                            }`}
                          >
                            {/* 车顶高光 */}
                            <div
                              aria-hidden="true"
                              className="h-2.5 w-full bg-gradient-to-b from-slate-100 to-white"
                            />

                            {isLead ? (
                              <span
                                aria-hidden="true"
                                className="absolute top-5 left-4 z-20 h-2 w-5 -rotate-[24deg] rounded-full bg-amber-200 shadow-[0_0_10px_rgba(251,191,36,0.85)]"
                              />
                            ) : null}

                            {/* 行先 LED + 类别 */}
                            <div
                              className={`flex items-center justify-between gap-2 px-5 pt-1 pb-2 ${
                                isLead ? 'pl-12' : ''
                              } ${isTail ? 'pr-12' : ''}`}
                            >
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
                            <div className="px-4 pt-3 sm:px-5">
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

                            <div className="flex flex-1 flex-col justify-between px-4 pt-3 pb-4 sm:px-5">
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

                            {/* 涂装：金色细线 + 晴空青腰带 + 裙板 */}
                            <div aria-hidden="true" className="h-[2px] w-full bg-amber-300/90" />
                            <div className="font-mono-tech flex items-center justify-between bg-[#0EA5E9] px-4 py-1.5 text-[10px] font-bold tracking-wider text-white">
                              <span>
                                CAR {carNum} · {idx + 1}号车
                              </span>
                              <span className="inline-flex items-center gap-1 opacity-90 transition-opacity group-hover:opacity-100">
                                <Sparkles className="h-3 w-3" />
                                查看设定 →
                              </span>
                            </div>
                            <div
                              aria-hidden="true"
                              className="h-3 w-full bg-gradient-to-b from-sky-100 to-slate-200"
                            />
                          </motion.article>

                          <CarriageUnderframe />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* 高架轨道：钢轨 + 箱梁 */}
                <div aria-hidden="true" className="w-full">
                  <div className="h-[3px] w-full bg-slate-400" />
                  <div className="h-[6px] w-full bg-[repeating-linear-gradient(90deg,#CBD5E1_0_6px,transparent_6px_14px)]" />
                  <div className="h-4 w-full rounded-b-sm bg-gradient-to-b from-white/90 to-slate-200/80 ring-1 ring-slate-200/70" />
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      <ProjectDetailModal project={selected} onClose={() => setSelected(null)} />
    </>
  );
}
