import { useReducedMotion } from 'framer-motion';
import { useMemo, useState } from 'react';
import type { SkillItem } from '@viikly/shared';
import { GitBranch, List, Sparkles } from 'lucide-react';
import { LINE } from '../../lib/lineConfig';

interface MetroMapProps {
  skills: SkillItem[];
}

const LINE_PALETTE = ['#0EA5E9', '#10B981', '#F59E0B', '#6366F1', '#EF4444', '#14B8A6'] as const;

const HUB_X = 88;
const LANE_SPACING = 90;
const STATION_SPACING = 150;
const TOP_PAD = 58;
const BOTTOM_PAD = 58;

const LEVEL_TITLES: Record<number, string> = {
  1: '始发接触',
  2: '各停掌握',
  3: '快速运用',
  4: '特急主力',
  5: '本线核心',
};

interface MetroLineGroup {
  lineIndex: number;
  lineCode: string;
  category: string;
  color: string;
  skills: SkillItem[];
}

interface PositionedStation {
  skill: SkillItem;
  code: string;
  x: number;
  y: number;
  labelAbove: boolean;
  lineColor: string;
  category: string;
}

function truncateLabel(text: string, maxLen = 32): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

export function MetroMap({ skills }: MetroMapProps) {
  const [viewMode, setViewMode] = useState<'map' | 'list'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'list' : 'map'
  );
  const [selectedSkillId, setSelectedSkillId] = useState<number | null>(
    () => skills[0]?.id ?? null
  );
  const [hoveredSkillId, setHoveredSkillId] = useState<number | null>(null);
  const reducedMotion = useReducedMotion();

  const lines = useMemo<MetroLineGroup[]>(() => {
    const grouped = new Map<string, SkillItem[]>();
    const ordered = [...skills].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
    for (const item of ordered) {
      const cat = item.category.trim() || '未分类路线';
      const bucket = grouped.get(cat);
      if (bucket) {
        bucket.push(item);
      } else {
        grouped.set(cat, [item]);
      }
    }

    return Array.from(grouped.entries()).map(([category, groupSkills], idx) => ({
      lineIndex: idx,
      lineCode: `S${idx + 1}`,
      category,
      color: LINE_PALETTE[idx % LINE_PALETTE.length],
      skills: groupSkills,
    }));
  }, [skills]);

  const svgLayout = useMemo(() => {
    const count = lines.length;
    const height = Math.max(260, TOP_PAD + Math.max(count - 1, 0) * LANE_SPACING + BOTTOM_PAD);
    const yFirst = TOP_PAD;
    const yLast = TOP_PAD + Math.max(count - 1, 0) * LANE_SPACING;
    const centerY = count <= 1 ? height / 2 : (yFirst + yLast) / 2;

    const maxAbsDy = lines.reduce((acc, _, idx) => {
      const y = TOP_PAD + idx * LANE_SPACING;
      return Math.max(acc, Math.abs(y - centerY));
    }, 0);

    const firstStationX = HUB_X + maxAbsDy + 42;
    let maxStationX = firstStationX;

    const positionedLines = lines.map((line) => {
      const y = count === 1 ? centerY : TOP_PAD + line.lineIndex * LANE_SPACING;
      const dy = y - centerY;
      const bendX = HUB_X + Math.abs(dy);

      const stations: PositionedStation[] = line.skills.map((skill, sIdx) => {
        const x = firstStationX + sIdx * STATION_SPACING;
        if (x > maxStationX) maxStationX = x;
        return {
          skill,
          code: `${line.lineCode}-${String(sIdx + 1).padStart(2, '0')}`,
          x,
          y,
          labelAbove: sIdx % 2 === 0,
          lineColor: line.color,
          category: line.category,
        };
      });

      const lastX = stations[stations.length - 1]?.x ?? firstStationX;
      const trackEndX = lastX + 42;
      const capsuleTextWidth = Math.max(88, line.category.length * 10 + 44);
      const pathD =
        Math.abs(dy) < 0.5
          ? `M ${HUB_X} ${centerY} L ${trackEndX} ${y}`
          : `M ${HUB_X} ${centerY} L ${bendX} ${y} L ${trackEndX} ${y}`;

      return {
        ...line,
        y,
        pathD,
        trackEndX,
        capsuleTextWidth,
        stations,
      };
    });

    const widestEnd = positionedLines.reduce(
      (acc, l) => Math.max(acc, l.trackEndX + l.capsuleTextWidth + 28),
      firstStationX + 220
    );

    return {
      width: Math.max(620, widestEnd),
      height,
      centerY,
      lines: positionedLines,
    };
  }, [lines]);

  const activeSkillId = hoveredSkillId ?? selectedSkillId ?? skills[0]?.id ?? null;

  const activeDetail = useMemo(() => {
    for (const line of svgLayout.lines) {
      const idx = line.stations.findIndex((s) => s.skill.id === activeSkillId);
      if (idx >= 0) {
        return {
          line,
          station: line.stations[idx],
        };
      }
    }
    const firstLine = svgLayout.lines[0];
    const firstStation = firstLine?.stations[0];
    if (firstLine && firstStation) {
      return { line: firstLine, station: firstStation };
    }
    return null;
  }, [activeSkillId, svgLayout.lines]);

  if (skills.length === 0) {
    return (
      <div data-guide="能力路网" className="line-panel-wrap">
        <div className="line-panel rounded-xl px-6 py-12 text-center">
          <p className="font-mono-tech text-xs tracking-[0.2em] text-slate-400">
            ROUTE MAP STANDBY
          </p>
          <p className="mt-2 text-sm text-slate-600">星盘路线图测绘中，暂未登记技术站点。</p>
        </div>
      </div>
    );
  }

  const totalStations = skills.length;
  const transferCount = skills.filter((s) => s.level >= 4).length;

  return (
    <div data-guide="能力路网" className="flex flex-col gap-5">
      {/* Control Strip: Network Summary & Mode Toggle */}
      <div className="line-panel-wrap">
        <div className="line-panel flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="font-mono-tech rounded bg-sky-50 px-2 py-0.5 font-bold text-sky-700 ring-1 ring-sky-200/80">
              {lines.length} LINES · {totalStations} STATIONS
            </span>
            <span className="text-slate-500">
              双环节点（◎）代表主力核心能力 · 共 {transferCount} 站
            </span>
          </div>

          <div
            role="tablist"
            aria-label="能力图谱视图切换"
            className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'map'}
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-all ${
                viewMode === 'map'
                  ? 'bg-white text-sky-700 shadow-2xs ring-1 ring-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              <span>路线图</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-all ${
                viewMode === 'list'
                  ? 'bg-white text-sky-700 shadow-2xs ring-1 ring-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>清单</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content: Metro Map + Station Inspector OR Transit List */}
      {viewMode === 'map' ? (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          {/* Left / Main: Tokyo-Metro style SVG Schematic */}
          <div className="line-panel-wrap lg:col-span-8">
            <div className="line-panel overflow-hidden rounded-xl">
              <div className="flex flex-wrap items-center justify-between gap-1 border-b border-slate-100 bg-slate-50/75 px-4 py-2.5 text-[11px] text-slate-500">
                <span className="font-mono-tech font-semibold tracking-wider text-slate-700">
                  SEIKŪ NETWORK · 能力路线网
                </span>
                <span>悬停或点击任一站点查看熟练度详情</span>
              </div>

              <div className="overflow-x-auto bg-white/95 px-2 py-3">
                <svg
                  viewBox={`0 0 ${svgLayout.width} ${svgLayout.height}`}
                  style={{ minWidth: Math.min(svgLayout.width, 640) }}
                  className="block h-auto w-full select-none"
                  role="img"
                  aria-label="晴空线能力图谱地铁线路图"
                >
                  {/* Subtle Transit Grid Backdrop */}
                  <defs>
                    <pattern id="metro-grid" width="36" height="36" patternUnits="userSpaceOnUse">
                      <path d="M 36 0 L 0 0 0 36" fill="none" stroke="#F1F5F9" strokeWidth="1" />
                    </pattern>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#metro-grid)" />

                  {/* Rail Lines */}
                  {svgLayout.lines.map((line) => {
                    const isActiveLine = activeDetail?.line.category === line.category;
                    return (
                      <g key={line.category}>
                        {/* 白色描边衬底，让线路像印刷路线图一样干净 */}
                        <path
                          d={line.pathD}
                          fill="none"
                          stroke="#FFFFFF"
                          strokeWidth={isActiveLine ? 12 : 10}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d={line.pathD}
                          fill="none"
                          stroke={line.color}
                          strokeWidth={isActiveLine ? 6.5 : 5}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          opacity={isActiveLine ? 1 : 0.7}
                          style={{ transition: 'opacity 240ms ease, stroke-width 240ms ease' }}
                        />
                        {/* 沿线往返的小列车 */}
                        {!reducedMotion ? (
                          <g>
                            <rect
                              x={-9}
                              y={-3.5}
                              width={18}
                              height={7}
                              rx={3.5}
                              fill="#FFFFFF"
                              stroke={line.color}
                              strokeWidth={1.6}
                            />
                            <rect
                              x={-6}
                              y={-1.2}
                              width={9}
                              height={2.4}
                              rx={1.2}
                              fill={line.color}
                            />
                            <animateMotion
                              dur={`${6 + line.lineIndex * 1.3}s`}
                              repeatCount="indefinite"
                              rotate="auto"
                              keyPoints="0;1;1;0;0"
                              keyTimes="0;0.42;0.5;0.92;1"
                              calcMode="spline"
                              keySplines="0.45 0 0.55 1;0 0 1 1;0.45 0 0.55 1;0 0 1 1"
                              path={line.pathD}
                            />
                          </g>
                        ) : null}
                        {/* End-of-line Category Capsule */}
                        <g transform={`translate(${line.trackEndX + 10}, ${line.y - 14})`}>
                          <rect
                            width={line.capsuleTextWidth}
                            height={28}
                            rx={14}
                            fill="#FFFFFF"
                            stroke={line.color}
                            strokeWidth={2}
                          />
                          <circle cx={14} cy={14} r={4.5} fill={line.color} />
                          <text
                            x={25}
                            y={18.5}
                            fontSize="11.5"
                            fontWeight="700"
                            fill="#0F172A"
                            fontFamily="'JetBrains Mono', ui-monospace, sans-serif"
                          >
                            {line.category} ({line.skills.length})
                          </text>
                        </g>
                      </g>
                    );
                  })}

                  {/* Origin Hub Plaque: VK03 星盘 */}
                  <g transform={`translate(14, ${svgLayout.centerY - 24})`}>
                    <rect
                      width={78}
                      height={48}
                      rx={10}
                      fill="#FFFFFF"
                      stroke={LINE.color}
                      strokeWidth={3.5}
                    />
                    <text
                      x={39}
                      y={20}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="800"
                      fill="#0284C7"
                      fontFamily="'JetBrains Mono', ui-monospace, sans-serif"
                    >
                      VK03
                    </text>
                    <text
                      x={39}
                      y={37}
                      textAnchor="middle"
                      fontSize="13.5"
                      fontWeight="800"
                      fill="#0F172A"
                    >
                      星盘
                    </text>
                  </g>

                  {/* Station Nodes & Alternating Labels */}
                  {svgLayout.lines.flatMap((line) =>
                    line.stations.map((station) => {
                      const isTransfer = station.skill.level >= 4;
                      const isSelected = activeDetail?.station.skill.id === station.skill.id;
                      const labelY = station.labelAbove ? station.y - 20 : station.y + 27;

                      return (
                        <g
                          key={station.skill.id}
                          role="button"
                          tabIndex={0}
                          aria-label={`${station.skill.name} · ${station.category} · 等级 ${station.skill.level}/5`}
                          className="cursor-pointer focus:outline-none"
                          onMouseEnter={() => setHoveredSkillId(station.skill.id)}
                          onMouseLeave={() => setHoveredSkillId(null)}
                          onClick={() => setSelectedSkillId(station.skill.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedSkillId(station.skill.id);
                            }
                          }}
                        >
                          {/* Generous hit target */}
                          <circle cx={station.x} cy={station.y} r={22} fill="transparent" />

                          {/* Selection Halo */}
                          {isSelected ? (
                            <circle
                              cx={station.x}
                              cy={station.y}
                              r={16}
                              fill={station.lineColor}
                              fillOpacity={0.16}
                              stroke={station.lineColor}
                              strokeWidth={1.5}
                            >
                              {!reducedMotion ? (
                                <animate
                                  attributeName="r"
                                  values="14;19;14"
                                  dur="2.4s"
                                  repeatCount="indefinite"
                                />
                              ) : null}
                            </circle>
                          ) : null}

                          {/* Station Ring(s) */}
                          {isTransfer ? (
                            <>
                              <circle
                                cx={station.x}
                                cy={station.y}
                                r={10.5}
                                fill="#FFFFFF"
                                stroke={station.lineColor}
                                strokeWidth={3}
                              />
                              <circle
                                cx={station.x}
                                cy={station.y}
                                r={4.8}
                                fill={isSelected ? station.lineColor : '#FFFFFF'}
                                stroke="#0F172A"
                                strokeWidth={1.8}
                              />
                            </>
                          ) : (
                            <circle
                              cx={station.x}
                              cy={station.y}
                              r={7}
                              fill={isSelected ? station.lineColor : '#FFFFFF'}
                              stroke={isSelected ? '#0F172A' : station.lineColor}
                              strokeWidth={3}
                            />
                          )}

                          {/* Label Pill Backdrop + Name */}
                          <text
                            x={station.x}
                            y={labelY}
                            textAnchor="middle"
                            fontSize={isSelected ? '12.5' : '11.5'}
                            fontWeight={isSelected ? '800' : '600'}
                            fill={isSelected ? '#0F172A' : '#334155'}
                            stroke="#FFFFFF"
                            strokeWidth={4}
                            strokeLinejoin="round"
                            paintOrder="stroke"
                          >
                            <title>{`${station.skill.name} (Lv.${station.skill.level}/5)`}</title>
                            {truncateLabel(station.skill.name)}
                          </text>
                        </g>
                      );
                    })
                  )}
                </svg>
              </div>
            </div>
          </div>

          {/* Right / Bottom: Active Station Inspector */}
          {activeDetail ? (
            <div className="line-panel-wrap lg:col-span-4">
              <div className="line-panel rounded-xl p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="font-mono-tech inline-flex items-center rounded px-2 py-0.5 text-[11px] font-bold text-white"
                        style={{ backgroundColor: activeDetail.line.color }}
                      >
                        {activeDetail.station.code}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">
                        {activeDetail.line.category}
                      </span>
                    </div>
                    <h2 className="mt-2.5 text-xl font-bold text-slate-900">
                      {activeDetail.station.skill.name}
                    </h2>
                  </div>

                  {activeDetail.station.skill.level >= 4 ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-amber-800 ring-1 ring-amber-200/80">
                      <Sparkles className="h-3 w-3" />
                      主力换乘站
                    </span>
                  ) : null}
                </div>

                {/* 5-Dot Crystal Proficiency Gauge */}
                <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50/80 p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono-tech font-semibold text-slate-500">
                      PROFICIENCY · 熟练度
                    </span>
                    <span className="font-mono-tech font-bold text-slate-800">
                      Lv.{activeDetail.station.skill.level} / 5 ·{' '}
                      {LEVEL_TITLES[activeDetail.station.skill.level] ?? '常规站'}
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((dot) => {
                      const filled = dot <= activeDetail.station.skill.level;
                      return (
                        <span
                          key={dot}
                          className="h-2.5 flex-1 rounded-sm transition-colors"
                          style={{
                            backgroundColor: filled ? activeDetail.line.color : '#E2E8F0',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Badge Tag */}
                {activeDetail.station.skill.badgeText ? (
                  <div className="mt-3.5 flex flex-wrap items-center gap-2">
                    <span className="font-mono-tech text-[11px] text-slate-400">TAG</span>
                    <span className="rounded-md border border-sky-200/80 bg-sky-50/70 px-2.5 py-1 text-xs font-medium text-sky-800">
                      {activeDetail.station.skill.badgeText}
                    </span>
                  </div>
                ) : null}

                {/* Same-line Station Selector */}
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <p className="font-mono-tech text-[11px] font-semibold tracking-wider text-slate-400">
                    同线站点 · {activeDetail.line.category}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {activeDetail.line.stations.map((peer) => {
                      const current = peer.skill.id === activeDetail.station.skill.id;
                      return (
                        <button
                          key={peer.skill.id}
                          type="button"
                          onClick={() => setSelectedSkillId(peer.skill.id)}
                          className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                            current
                              ? 'border-sky-600 bg-sky-600 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-sky-400 hover:text-sky-700'
                          }`}
                        >
                          {peer.skill.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        /* Transit Line List View */
        <div className="flex flex-col gap-4">
          {svgLayout.lines.map((line) => (
            <div key={line.category} className="line-panel-wrap">
              <div className="line-panel overflow-hidden rounded-xl">
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/75 px-4 py-3 sm:px-5">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="font-mono-tech inline-flex h-6 items-center rounded px-2 text-xs font-bold text-white"
                      style={{ backgroundColor: line.color }}
                    >
                      {line.lineCode}
                    </span>
                    <h2 className="text-sm font-bold text-slate-900">{line.category}</h2>
                  </div>
                  <span className="font-mono-tech text-xs text-slate-500">
                    {line.skills.length} STATIONS
                  </span>
                </div>

                <div className="divide-y divide-slate-100">
                  {line.stations.map((station) => {
                    const isTransfer = station.skill.level >= 4;
                    const selected = activeSkillId === station.skill.id;
                    return (
                      <button
                        key={station.skill.id}
                        type="button"
                        onClick={() => setSelectedSkillId(station.skill.id)}
                        className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors sm:px-5 ${
                          selected ? 'bg-sky-50/60' : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 bg-white"
                            style={{ borderColor: line.color }}
                          >
                            {isTransfer ? (
                              <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: line.color }}
                              />
                            ) : null}
                          </span>
                          <span className="font-mono-tech shrink-0 text-[11px] font-semibold text-slate-400">
                            {station.code}
                          </span>
                          <span className="truncate text-sm font-semibold text-slate-900">
                            {station.skill.name}
                          </span>
                          {station.skill.badgeText ? (
                            <span className="hidden rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 sm:inline-block">
                              {station.skill.badgeText}
                            </span>
                          ) : null}
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <div className="flex items-center gap-1" aria-hidden="true">
                            {[1, 2, 3, 4, 5].map((dot) => (
                              <span
                                key={dot}
                                className="h-2 w-3 rounded-[2px]"
                                style={{
                                  backgroundColor:
                                    dot <= station.skill.level ? line.color : '#E2E8F0',
                                }}
                              />
                            ))}
                          </div>
                          <span className="font-mono-tech w-9 text-right text-xs font-bold text-slate-700">
                            Lv.{station.skill.level}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
