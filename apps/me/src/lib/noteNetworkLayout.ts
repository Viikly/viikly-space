import type { NoteGrowthStage, NoteNetworkPayload, NoteNetworkStation } from '@viikly/shared';

/**
 * 手记线网图布局（#40）
 *
 * 每篇手记是一个车站，每个标签是一条线路，同时属于多条线路的手记是换乘站。
 * 只用 0° / 45° / 90° 线段，纯 SVG，不引入图布局库：
 *
 * - 列：车站按发布先后从左到右排，一篇一列，所以整张图读起来也是一条时间线。
 * - 行：每条线路占一行（按车站数从多到少）。只属于一条线路的车站就停在本线那一行；
 *   换乘站放在它所属各行的平均高度上，各线从自己那一行用 45° 斜线汇入。
 *   平均高度若恰好落在别的线路行上，再下移半行，避免别的线路从站上穿过。
 * - 没有任何线路的手记归入灰色「随笔线」。
 */

export const LINE_COLORS = ['#0EA5E9', '#10B981', '#F59E0B', '#6366F1', '#EF4444', '#14B8A6', '#EC4899', '#84CC16'];
export const MISC_LINE_COLOR = '#94A3B8';
export const MISC_LINE_TAG = '随笔';
/** 线路过多会让图读不清，只画车站最多的前几条，其余标签不成线。 */
export const MAX_LINES = 8;

export const COLUMN_GAP = 132;
export const ROW_GAP = 64;
export const PAD_LEFT = 150;
export const PAD_RIGHT = 120;
export const PAD_TOP = 120;
export const PAD_BOTTOM = 56;

export interface MapLine {
  tag: string;
  color: string;
  row: number;
  y: number;
  stations: string[];
  /** SVG path through every station of the line, octilinear. */
  d: string;
  /** Line label anchor at the left edge. */
  labelY: number;
}

export interface MapStation {
  slug: string;
  title: string;
  summary: string;
  growthStage: NoteGrowthStage;
  x: number;
  y: number;
  /** Colours of the lines that stop here, in row order. */
  colors: string[];
  tags: string[];
  interchange: boolean;
  /** Vertical extent of an interchange capsule (y ± halfHeight). */
  halfHeight: number;
}

export interface NoteNetworkLayout {
  width: number;
  height: number;
  lines: MapLine[];
  stations: MapStation[];
  links: Array<{ from: string; to: string }>;
}

/** Octilinear connector: horizontal, one 45° diagonal in the middle, horizontal. */
export function octilinearSegment(x1: number, y1: number, x2: number, y2: number): string {
  const dy = y2 - y1;
  const dx = x2 - x1;
  if (Math.abs(dy) < 0.5) return ` L ${x2} ${y2}`;
  const run = Math.abs(dy);
  if (dx <= run) return ` L ${x2} ${y2}`;
  const flat = (dx - run) / 2;
  return ` L ${x1 + flat} ${y1} L ${x1 + flat + run} ${y2} L ${x2} ${y2}`;
}

export function layoutNoteNetwork(payload: NoteNetworkPayload): NoteNetworkLayout {
  const stationOrder = payload.stations;
  const known = new Set(stationOrder.map((s) => s.slug));

  const ranked = payload.lines
    .map((line) => ({ tag: line.tag, stations: line.stations.filter((slug) => known.has(slug)) }))
    .filter((line) => line.stations.length > 0)
    .sort((a, b) => b.stations.length - a.stations.length || a.tag.localeCompare(b.tag))
    .slice(0, MAX_LINES);

  const onLine = new Set(ranked.flatMap((l) => l.stations));
  const orphans = stationOrder.filter((s) => !onLine.has(s.slug)).map((s) => s.slug);
  const lineDefs = orphans.length ? [...ranked, { tag: MISC_LINE_TAG, stations: orphans }] : ranked;

  const column = new Map(stationOrder.map((s, i) => [s.slug, i] as const));
  const rowsOf = new Map<string, number[]>();
  lineDefs.forEach((line, row) => {
    for (const slug of line.stations) {
      const rows = rowsOf.get(slug) ?? [];
      rows.push(row);
      rowsOf.set(slug, rows);
    }
  });

  const rowY = (row: number) => PAD_TOP + row * ROW_GAP;
  const colorOf = (row: number) =>
    lineDefs[row].tag === MISC_LINE_TAG && row === lineDefs.length - 1 && orphans.length
      ? MISC_LINE_COLOR
      : LINE_COLORS[row % LINE_COLORS.length];

  const stations: MapStation[] = stationOrder.map((s: NoteNetworkStation) => {
    const rows = (rowsOf.get(s.slug) ?? []).sort((a, b) => a - b);
    let meanRow = rows.reduce((sum, r) => sum + r, 0) / Math.max(rows.length, 1);
    // A whole-row mean would sit on another line's row: drop half a row so that line passes by.
    if (rows.length > 1 && Number.isInteger(meanRow) && !rows.includes(meanRow)) meanRow += 0.5;
    const span = rows.length > 1 ? Math.min(rows.length - 1, 1) * 10 + 4 : 0;
    return {
      slug: s.slug,
      title: s.title,
      summary: s.summary,
      growthStage: s.growthStage,
      x: PAD_LEFT + (column.get(s.slug) ?? 0) * COLUMN_GAP,
      y: rowY(meanRow),
      colors: rows.map(colorOf),
      tags: rows.map((r) => lineDefs[r].tag),
      interchange: rows.length > 1,
      halfHeight: span,
    };
  });
  const bySlug = new Map(stations.map((s) => [s.slug, s] as const));

  const lines: MapLine[] = lineDefs.map((line, row) => {
    const y = rowY(row);
    const stops = line.stations
      .map((slug) => bySlug.get(slug))
      .filter((s): s is MapStation => Boolean(s))
      .sort((a, b) => a.x - b.x);
    const startX = PAD_LEFT - 70;
    let d = `M ${startX} ${y}`;
    let cx = startX;
    let cy = y;
    for (const stop of stops) {
      // Run along this line's own row up to the station, then bend into it.
      d += octilinearSegment(cx, cy, stop.x, stop.y);
      cx = stop.x;
      cy = stop.y;
    }
    const endX = (stops[stops.length - 1]?.x ?? startX) + 60;
    d += octilinearSegment(cx, cy, endX, y);
    return { tag: line.tag, color: colorOf(row), row, y, stations: stops.map((s) => s.slug), d, labelY: y };
  });

  const width = PAD_LEFT + Math.max(stationOrder.length - 1, 0) * COLUMN_GAP + PAD_RIGHT;
  const height = PAD_TOP + Math.max(lineDefs.length - 1, 0) * ROW_GAP + PAD_BOTTOM;
  const links = payload.links.filter((l) => bySlug.has(l.from) && bySlug.has(l.to) && l.from !== l.to);
  return { width, height, lines, stations, links };
}
