import { motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import type { SkillItem } from '@viikly/shared';
import { FuiPanel } from '../fui/FuiPanel';
import { SPRING_SNAPPY } from '../fui/MotionTokens';

interface SkillsMatrixProps {
  skills: SkillItem[];
}

interface RadarAxis {
  category: string;
  shortLabel: string;
  avg: number;
}

function CapabilityRadarChart({
  axes,
  activeCategory,
  onSelectCategory,
}: {
  axes: RadarAxis[];
  activeCategory: string;
  onSelectCategory: (cat: string) => void;
}) {
  if (axes.length < 3) return null;

  const cx = 110;
  const cy = 98;
  const maxR = 62;
  const count = axes.length;

  const pointAt = (index: number, ratio: number) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
    return {
      x: cx + Math.cos(angle) * maxR * ratio,
      y: cy + Math.sin(angle) * maxR * ratio,
    };
  };

  const dataPoints = axes.map((axis, i) => pointAt(i, axis.avg / 5));
  const polygonStr = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div className="mb-4 flex flex-col items-center justify-between gap-4 border border-slate-200/80 bg-slate-50/75 p-4 sm:flex-row">
      <div className="space-y-1.5 text-center sm:text-left">
        <p className="font-mono-tech text-[10px] font-semibold tracking-widest text-sky-600">
          RADAR // CAPABILITY INDEX
        </p>
        <p className="text-xs leading-relaxed text-slate-600">
          根据当前技能库各维度的平均熟练度实时绘制。点击或筛选分类可聚焦对应能力轴。
        </p>
        <div className="flex flex-wrap justify-center gap-2 pt-1 sm:justify-start">
          {axes.map((a) => (
            <button
              key={a.category}
              type="button"
              onClick={() =>
                onSelectCategory(activeCategory === a.category ? 'All' : a.category)
              }
              className={`font-mono-tech border px-2 py-0.5 text-[10px] transition-colors ${
                activeCategory === a.category
                  ? 'border-sky-500 bg-sky-50 text-sky-700'
                  : 'border-slate-200 bg-white text-slate-500 hover:border-sky-300'
              }`}
            >
              {a.shortLabel}: {a.avg.toFixed(1)}
            </button>
          ))}
        </div>
      </div>

      <svg viewBox="0 0 220 196" className="h-44 w-52 shrink-0 select-none" fill="none">
        {/* Concentric reference polygons */}
        {[0.33, 0.66, 1].map((ring) => {
          const pts = axes
            .map((_, i) => {
              const p = pointAt(i, ring);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(' ');
          return (
            <polygon
              key={ring}
              points={pts}
              stroke="rgba(148, 163, 184, 0.35)"
              strokeWidth="1"
              strokeDasharray={ring === 1 ? undefined : '2 3'}
            />
          );
        })}

        {/* Axis spokes & labels */}
        {axes.map((axis, i) => {
          const end = pointAt(i, 1);
          const labelPt = pointAt(i, 1.24);
          const isHighlighted = activeCategory === axis.category;
          return (
            <g key={axis.category}>
              <line
                x1={cx}
                y1={cy}
                x2={end.x}
                y2={end.y}
                stroke={isHighlighted ? '#0EA5E9' : 'rgba(148, 163, 184, 0.35)'}
                strokeWidth={isHighlighted ? '1.4' : '1'}
              />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="font-mono-tech cursor-pointer text-[8.5px] font-semibold"
                fill={isHighlighted ? '#0284C7' : '#64748B'}
                onClick={() =>
                  onSelectCategory(activeCategory === axis.category ? 'All' : axis.category)
                }
              >
                {axis.shortLabel}
              </text>
            </g>
          );
        })}

        {/* Animated Data Polygon */}
        <motion.polygon
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={SPRING_SNAPPY}
          style={{ transformOrigin: `${cx}px ${cy}px` }}
          points={polygonStr}
          fill="rgba(14, 165, 233, 0.16)"
          stroke="#0EA5E9"
          strokeWidth="1.8"
        />

        {/* Vertex markers */}
        {dataPoints.map((pt, i) => {
          const isHighlighted = activeCategory === axes[i].category;
          return (
            <g key={axes[i].category}>
              {isHighlighted ? (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="6"
                  fill="rgba(14, 165, 233, 0.25)"
                />
              ) : null}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHighlighted ? '3.5' : '2.6'}
                fill={isHighlighted ? '#F59E0B' : '#0EA5E9'}
                stroke="#FFFFFF"
                strokeWidth="1.2"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function SkillsMatrix({ skills }: SkillsMatrixProps) {
  const categories = useMemo(() => {
    const unique = Array.from(new Set(skills.map((s) => s.category)));
    return ['All', ...unique];
  }, [skills]);

  const radarAxes = useMemo<RadarAxis[]>(() => {
    const groups = new Map<string, number[]>();
    for (const s of skills) {
      const list = groups.get(s.category) ?? [];
      list.push(s.level);
      groups.set(s.category, list);
    }
    return Array.from(groups.entries()).map(([category, levels]) => ({
      category,
      shortLabel: category.split(' ')[0].toUpperCase(),
      avg: levels.reduce((acc, n) => acc + n, 0) / levels.length,
    }));
  }, [skills]);

  const [activeCategory, setActiveCategory] = useState('All');

  const filtered = useMemo(() => {
    if (activeCategory === 'All') return skills;
    return skills.filter((s) => s.category === activeCategory);
  }, [skills, activeCategory]);

  return (
    <FuiPanel
      id="skills"
      code="02 // CAPABILITY"
      title="TECHNICAL STACK MATRIX"
      className="lg:col-span-7"
      rightSlot={
        <span className="font-mono-tech text-[10px] text-slate-400">
          {String(filtered.length).padStart(2, '0')} ITEMS
        </span>
      }
    >
      <CapabilityRadarChart
        axes={radarAxes}
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
      />

      <div className="mb-4 flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/75 p-1">
        {categories.map((cat) => {
          const isActive = cat === activeCategory;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`relative rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                isActive ? 'text-sky-700' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {isActive ? (
                <motion.span
                  layoutId="skills-filter-pill"
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-md bg-white shadow-xs ring-1 ring-slate-200/80"
                />
              ) : null}
              <span className="relative z-10">{cat}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {filtered.map((skill) => (
          <motion.div
            key={skill.id}
            layout
            transition={SPRING_SNAPPY}
            className="flex flex-col justify-between border border-slate-200/85 bg-slate-50/55 p-3.5 transition-colors hover:border-sky-300 hover:bg-white"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-mono-tech text-[10px] uppercase tracking-wider text-slate-400">
                  {skill.category}
                </span>
                <p className="mt-0.5 text-sm font-semibold text-slate-800">{skill.name}</p>
              </div>
              {skill.badgeText ? (
                <span className="shrink-0 border border-sky-100 bg-sky-50 px-1.5 py-0.5 text-[10px] font-medium text-sky-700">
                  {skill.badgeText}
                </span>
              ) : null}
            </div>

            <div className="mt-3 flex items-center justify-between gap-3">
              <div className="grid flex-1 grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((segment) => {
                  const active = segment <= skill.level;
                  return (
                    <motion.span
                      key={segment}
                      initial={{ scaleX: 0.3, opacity: 0.35 }}
                      whileInView={{ scaleX: 1, opacity: 1 }}
                      viewport={{ once: true, amount: 0.4 }}
                      transition={{ ...SPRING_SNAPPY, delay: segment * 0.04 }}
                      className={`h-1.5 origin-left ${
                        active
                          ? segment === 5
                            ? 'bg-sky-500'
                            : 'bg-sky-400/90'
                          : 'bg-slate-200/80'
                      }`}
                    />
                  );
                })}
              </div>
              <span className="font-mono-tech text-[10px] font-medium text-slate-400">
                LV.{skill.level}/5
              </span>
            </div>
          </motion.div>
        ))}
      </div>
    </FuiPanel>
  );
}
