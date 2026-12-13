import type { NoteGrowthStage, NoteNetworkPayload } from '@viikly/shared';
import { ArrowUpRight, GitBranch, List } from 'lucide-react';
import { useMemo, useState } from 'react';
import { usePublicJson } from '../../hooks/usePublicJson';
import { type MapStation, layoutNoteNetwork } from '../../lib/noteNetworkLayout';

/**
 * 手记线网图 /notes/map（#40）
 *
 * 地铁图风格：标签是线路，手记是车站，同属多条线路的手记是换乘站（胶囊形）。
 * 站点描边区分生长阶段：🌱 种子虚线圈 / 🌿 生长中实线圈 / 🌳 常青加粗圈。
 * 悬停或聚焦一个站，会用虚线标出它通过 [[双链]] 连到的其他站。窄屏默认显示线路列表。
 */

const GROWTH: Record<NoteGrowthStage, { icon: string; label: string; stroke: number; dash?: string }> = {
  seedling: { icon: '🌱', label: '种子', stroke: 2.5, dash: '3 3' },
  budding: { icon: '🌿', label: '生长中', stroke: 2.5 },
  evergreen: { icon: '🌳', label: '常青', stroke: 4.5 },
};

/** 粗略估算文字宽度：CJK 约 1 em，其余约 0.6 em。 */
function textWidth(text: string, fontSize: number): number {
  let w = 0;
  for (const ch of text) w += /[\u2E80-\uFFFF]/.test(ch) ? fontSize : fontSize * 0.6;
  return w;
}

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

interface NoteNetworkMapProps {
  onOpenNote: (slug: string) => void;
}

export function NoteNetworkMap({ onOpenNote }: NoteNetworkMapProps) {
  const payload = usePublicJson<NoteNetworkPayload>('/api/public/note-network');
  const layout = useMemo(
    () => (payload?.enabled && payload.stations.length ? layoutNoteNetwork(payload) : null),
    [payload]
  );
  const [viewMode, setViewMode] = useState<'map' | 'list'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'list' : 'map'
  );
  const [focused, setFocused] = useState<string | null>(null);

  const bySlug = useMemo(() => new Map((layout?.stations ?? []).map((s) => [s.slug, s] as const)), [layout]);
  const focusStation = focused ? bySlug.get(focused) ?? null : null;
  const focusLinks = useMemo(
    () => (layout && focused ? layout.links.filter((l) => l.from === focused || l.to === focused) : []),
    [layout, focused]
  );
  const linked = useMemo(
    () => new Set(focusLinks.flatMap((l) => [l.from, l.to])),
    [focusLinks]
  );

  return (
    <section data-guide="线网图" aria-label="手记线网图" className="line-panel-wrap">
      <div className="line-panel overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/85 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="flex h-8 w-1.5 flex-col overflow-hidden rounded-full">
              <span className="flex-1 bg-[#0EA5E9]" />
              <span className="h-1 bg-amber-300" />
            </span>
            <div>
              <h2 className="dot-matrix text-base sm:text-lg">路線図 · 手记线网</h2>
              <p className="font-mono-tech mt-0.5 text-[10px] tracking-wider text-slate-500">
                标签是线路 · 手记是车站 · 同属多条线路即换乘站
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
            {(
              [
                ['map', GitBranch, '线网图'],
                ['list', List, '线路列表'],
              ] as const
            ).map(([mode, Icon, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                aria-pressed={viewMode === mode}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                  viewMode === mode ? 'bg-sky-500 text-white' : 'text-slate-600 hover:text-sky-700'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {!layout ? (
          <p className="px-6 py-12 text-center text-sm text-slate-500">
            {payload === null ? '线网图加载中，或暂时无法连接调度中心。' : '还没有已发车的手记。'}
          </p>
        ) : viewMode === 'map' ? (
          <div className="relative">
            <div className="daylight-scroll overflow-x-auto bg-white/70">
              <svg
                viewBox={`0 0 ${layout.width} ${layout.height}`}
                width={layout.width}
                height={layout.height}
                role="img"
                aria-label={`手记线网图：${layout.lines.length} 条线路，${layout.stations.length} 个车站`}
                className="block"
              >
                {layout.lines.map((line) => (
                  <g key={line.tag}>
                    <path
                      d={line.d}
                      fill="none"
                      stroke={line.color}
                      strokeWidth={6}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={focused && !line.stations.includes(focused) ? 0.28 : 1}
                    />
                    <g transform={`translate(14 ${line.labelY})`}>
                      <rect x={0} y={-11} rx={11} width={textWidth(`${clip(line.tag, 10)} 线`, 11) + 22} height={22} fill={line.color} />
                      <text x={11} y={4} fontSize={11} fontWeight={700} fill="#fff">
                        {clip(line.tag, 10)} 线
                      </text>
                    </g>
                  </g>
                ))}

                {focusStation
                  ? focusLinks.map((l) => {
                      const a = bySlug.get(l.from);
                      const b = bySlug.get(l.to);
                      if (!a || !b) return null;
                      const lift = Math.min(90, 26 + Math.abs(a.x - b.x) / 6);
                      const midX = (a.x + b.x) / 2;
                      const midY = Math.min(a.y, b.y) - lift;
                      return (
                        <path
                          key={`${l.from}>${l.to}`}
                          d={`M ${a.x} ${a.y} Q ${midX} ${midY} ${b.x} ${b.y}`}
                          fill="none"
                          stroke="#0EA5E9"
                          strokeWidth={1.75}
                          strokeDasharray="5 4"
                          markerEnd="url(#note-link-arrow)"
                        />
                      );
                    })
                  : null}
                <defs>
                  <marker id="note-link-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
                    <path d="M0 0 L8 4 L0 8 z" fill="#0EA5E9" />
                  </marker>
                </defs>

                {layout.stations.map((station) => (
                  <StationMark
                    key={station.slug}
                    station={station}
                    dimmed={Boolean(focused) && focused !== station.slug && !linked.has(station.slug)}
                    onFocus={setFocused}
                    onOpen={onOpenNote}
                  />
                ))}
              </svg>
            </div>

            {focusStation ? (
              <div className="pointer-events-none absolute right-4 bottom-4 w-[min(320px,calc(100%-2rem))] rounded-xl border border-sky-100 bg-white/95 p-3.5 shadow-lg backdrop-blur">
                <p className="text-[11px] font-semibold text-slate-500">
                  {GROWTH[focusStation.growthStage].icon} {GROWTH[focusStation.growthStage].label}
                  {focusStation.interchange ? ' · 换乘站' : ''}
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">{focusStation.title}</p>
                <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-slate-600">{focusStation.summary}</p>
                <p className="mt-2 flex flex-wrap gap-1">
                  {focusStation.tags.map((tag, i) => (
                    <span
                      key={tag}
                      className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
                      style={{ backgroundColor: focusStation.colors[i] }}
                    >
                      {tag}
                    </span>
                  ))}
                </p>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200/80 bg-white/75 px-5 py-2.5 text-[11px] text-slate-500 sm:px-6">
              {(Object.keys(GROWTH) as NoteGrowthStage[]).map((stage) => (
                <span key={stage} className="inline-flex items-center gap-1.5">
                  <svg width="14" height="14" aria-hidden="true">
                    <circle cx="7" cy="7" r="5" fill="#fff" stroke="#334155" strokeWidth={GROWTH[stage].stroke * 0.6} strokeDasharray={GROWTH[stage].dash ? '2 2' : undefined} />
                  </svg>
                  {GROWTH[stage].icon} {GROWTH[stage].label}
                </span>
              ))}
              <span className="inline-flex items-center gap-1.5">
                <svg width="20" height="14" aria-hidden="true">
                  <rect x="2" y="1" width="16" height="12" rx="6" fill="#fff" stroke="#334155" strokeWidth="1.8" />
                </svg>
                换乘站
              </span>
              <span className="inline-flex items-center gap-1.5">
                <svg width="22" height="10" aria-hidden="true">
                  <path d="M1 7 Q 11 0 21 7" fill="none" stroke="#0EA5E9" strokeWidth="1.5" strokeDasharray="3 2" />
                </svg>
                [[双链]]（悬停站点显示）
              </span>
            </div>
          </div>
        ) : (
          <ol className="flex flex-col divide-y divide-slate-100 bg-white/75">
            {layout.lines.map((line) => (
              <li key={line.tag} className="px-5 py-3.5 sm:px-6">
                <p className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <span className="h-2.5 w-6 rounded-full" style={{ backgroundColor: line.color }} />
                  {line.tag} 线
                  <span className="font-mono-tech font-normal text-slate-400">{line.stations.length} 站</span>
                </p>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {line.stations.map((slug) => {
                    const s = bySlug.get(slug);
                    if (!s) return null;
                    return (
                      <li key={slug}>
                        <button
                          type="button"
                          onClick={() => onOpenNote(slug)}
                          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 transition-colors hover:border-sky-300 hover:text-sky-700"
                        >
                          <span aria-hidden="true">{GROWTH[s.growthStage].icon}</span>
                          {clip(s.title, 22)}
                          {s.interchange ? <span className="text-[10px] text-sky-600">换乘</span> : null}
                          <ArrowUpRight className="h-3 w-3 text-slate-400" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

function StationMark({
  station,
  dimmed,
  onFocus,
  onOpen,
}: {
  station: MapStation;
  dimmed: boolean;
  onFocus: (slug: string | null) => void;
  onOpen: (slug: string) => void;
}) {
  const g = GROWTH[station.growthStage];
  const labelX = station.x + 4;
  const labelY = station.y - (station.interchange ? station.halfHeight + 12 : 14);
  return (
    <g
      role="link"
      tabIndex={0}
      aria-label={`${station.title}（${g.label}${station.interchange ? '，换乘站' : ''}）`}
      className="cursor-pointer outline-none"
      opacity={dimmed ? 0.35 : 1}
      onMouseEnter={() => onFocus(station.slug)}
      onMouseLeave={() => onFocus(null)}
      onFocus={() => onFocus(station.slug)}
      onBlur={() => onFocus(null)}
      onClick={() => onOpen(station.slug)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(station.slug);
        }
      }}
    >
      {station.interchange ? (
        <rect
          x={station.x - 11}
          y={station.y - station.halfHeight - 9}
          width={22}
          height={station.halfHeight * 2 + 18}
          rx={11}
          fill="#fff"
          stroke="#1E293B"
          strokeWidth={g.stroke}
          strokeDasharray={g.dash}
        />
      ) : (
        <circle
          cx={station.x}
          cy={station.y}
          r={8}
          fill="#fff"
          stroke={station.colors[0] ?? '#1E293B'}
          strokeWidth={g.stroke}
          strokeDasharray={g.dash}
        />
      )}
      {/* 加大命中区域 */}
      <circle cx={station.x} cy={station.y} r={18} fill="transparent" />
      <text
        x={labelX}
        y={labelY}
        transform={`rotate(-32 ${labelX} ${labelY})`}
        fontSize={12}
        fontWeight={600}
        fill="#0F172A"
        paintOrder="stroke"
        stroke="#fff"
        strokeWidth={3}
      >
        {clip(station.title, 14)}
      </text>
    </g>
  );
}
