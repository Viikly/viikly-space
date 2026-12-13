import { LINE, STATIONS } from './lineConfig';
import type { ObservatoryDeck } from './router';

/**
 * 駅スタンプラリー · 车站盖章集邮（#33）
 *
 * 每个站台一枚印章，另有几枚隐藏印章。纯前端：只在本机 localStorage 记下「哪枚章、哪天盖的」，
 * 不上传任何数据；清空浏览器数据即重置。印章是代码生成的原创 SVG（单色晴空青），
 * 不使用任何真实铁路公司的标志或印章图案。
 */

export type StampId = ObservatoryDeck | 'night-owl' | 'four-skies' | 'rain-walk' | 'read-through';

export interface StampDef {
  id: StampId;
  /** 印章上方弧形文字 */
  code: string;
  /** 印章中央站名 */
  name: string;
  /** 印章本上的说明（隐藏站未收集前显示的是 hint） */
  caption: string;
  hidden: boolean;
  /** 未收集时给访客的提示 */
  hint: string;
  motif: string;
}

/** 36×36 盒子里的线描小插画，统一描边 */
const MOTIFS: Record<StampId, string> = {
  // 晴空：地平线上的太阳
  lobby:
    '<circle cx="18" cy="19" r="6.5"/><path d="M2 29 H34 M18 5 V8 M7 9 L9 11 M29 9 L27 11 M4 19 H7 M29 19 H32"/>',
  // 造物：车头正面
  works:
    '<rect x="7" y="5" width="22" height="23" rx="5"/><path d="M10 11 H26 V17 H10 Z M12 23 H13 M23 23 H24 M10 32 L13 28 M26 32 L23 28"/>',
  // 手记：摊开的书
  notes:
    '<path d="M18 10 C13 6 7 6 3 8 V29 C7 27 13 27 18 31 C23 27 29 27 33 29 V8 C29 6 23 6 18 10 Z M18 10 V31"/>',
  // 星盘：雷达扫描
  radar:
    '<circle cx="18" cy="18" r="14"/><circle cx="18" cy="18" r="8"/><path d="M18 18 L28 8"/><circle cx="24" cy="21" r="1.6"/>',
  // 留言：信封
  guestbook: '<rect x="4" y="8" width="28" height="20" rx="2"/><path d="M4 10 L18 20 L32 10"/>',
  // 终点：终点旗
  log: '<path d="M9 33 V3 M9 5 H29 L25 11 L29 17 H9"/>',
  // 深夜便：弯月与星
  'night-owl': '<path d="M23 6 A13 13 0 1 0 31 25 A10 10 0 1 1 23 6 Z"/><path d="M28 6 V10 M26 8 H30"/>',
  // 四时：钟面
  'four-skies': '<circle cx="18" cy="18" r="14"/><path d="M18 9 V18 L24 22 M18 4 V6 M18 30 V32 M4 18 H6 M30 18 H32"/>',
  // 雨中：雨伞
  'rain-walk': '<path d="M3 18 A15 15 0 0 1 33 18 Z M18 18 V29 A3 3 0 0 1 12 29 M18 3 V5"/>',
  // 読了：书签
  'read-through': '<path d="M10 3 H26 V33 L18 26 L10 33 Z M14 10 H22"/>',
};

const STATION_STAMPS: StampDef[] = STATIONS.map((st) => ({
  id: st.deck,
  code: `${st.code} · ${st.romaji.toUpperCase()}`,
  name: st.zh,
  caption: st.tagline,
  hidden: false,
  hint: `在 ${st.zh} 站停留片刻`,
  motif: MOTIFS[st.deck],
}));

const HIDDEN_STAMPS: StampDef[] = [
  {
    id: 'night-owl',
    code: 'LATE · 深夜便',
    name: '深夜便',
    caption: '凌晨零点到五点之间搭乘',
    hidden: true,
    hint: '只在某个安静的时段开行',
    motif: MOTIFS['night-owl'],
  },
  {
    id: 'four-skies',
    code: 'SKY · 四時',
    name: '四時',
    caption: '把黎明、白昼、黄昏、夜四种天空都看了一遍',
    hidden: true,
    hint: '天空不止一种颜色',
    motif: MOTIFS['four-skies'],
  },
  {
    id: 'rain-walk',
    code: 'RAIN · 雨天',
    name: '雨天',
    caption: '在雨中的晴空线停留',
    hidden: true,
    hint: '晴空线也会下雨',
    motif: MOTIFS['rain-walk'],
  },
  {
    id: 'read-through',
    code: 'NOTE · 読了',
    name: '読了',
    caption: '读完一篇手记，列车到达终点',
    hidden: true,
    hint: '把一段旅程读到终点',
    motif: MOTIFS['read-through'],
  },
];

export const STAMPS: StampDef[] = [...STATION_STAMPS, ...HIDDEN_STAMPS];
export const STATION_STAMP_COUNT = STATION_STAMPS.length;

/** 印章 id → 首次盖章时间（ISO） */
export type StampRecord = Partial<Record<StampId, string>>;

const STORAGE_KEY = 'viikly_stamps_v1';
const PHASES_KEY = 'viikly_stamp_phases_v1';
export const STAMP_EVENT = 'viikly:stamp';

export interface StampEventDetail {
  id: StampId;
  at: string;
}

const VALID_IDS = new Set<string>(STAMPS.map((s) => s.id));

export function readStamps(): StampRecord {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: StampRecord = {};
    for (const [id, at] of Object.entries(parsed as Record<string, unknown>)) {
      if (VALID_IDS.has(id) && typeof at === 'string' && !Number.isNaN(Date.parse(at))) {
        out[id as StampId] = at;
      }
    }
    return out;
  } catch {
    return {};
  }
}

/** 盖章：已收集过的不会覆盖首次日期。新盖时广播 STAMP_EVENT 并返回 true。 */
export function collectStamp(id: StampId): boolean {
  if (typeof window === 'undefined') return false;
  const stamps = readStamps();
  if (stamps[id]) return false;
  const at = new Date().toISOString();
  stamps[id] = at;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stamps));
  } catch {
    // 隐私模式等写不进去时，本次会话里照样弹出盖章提示
  }
  window.dispatchEvent(new CustomEvent<StampEventDetail>(STAMP_EVENT, { detail: { id, at } }));
  return true;
}

/** 天空四时（与插画四张底图对应）：黎明 / 白昼 / 黄昏 / 夜 */
export type SkyQuarter = 'dawn' | 'day' | 'dusk' | 'night';

export function skyQuarter(hour: number): SkyQuarter {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}

/** 记下看过的天空时段，四种都看过时返回 true */
export function recordSkyQuarter(quarter: SkyQuarter): boolean {
  let seen: string[] = [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(PHASES_KEY) ?? '[]');
    if (Array.isArray(parsed)) seen = parsed.filter((v): v is string => typeof v === 'string');
  } catch {
    seen = [];
  }
  if (!seen.includes(quarter)) {
    seen.push(quarter);
    try {
      window.localStorage.setItem(PHASES_KEY, JSON.stringify(seen));
    } catch {
      // ignore
    }
  }
  return ['dawn', 'day', 'dusk', 'night'].every((q) => seen.includes(q));
}

export function formatStampDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

function escapeXml(text: string): string {
  return text.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** 同一枚章每次都歪同样的角度，像是手盖的 */
function tiltFor(id: string): number {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (h % 17) - 8;
}

/**
 * 生成印章 SVG 字符串。印章本与纪念卡共用同一份图形：
 * 页面里作为 <img> 显示，纪念卡把它画进 Canvas。
 */
export function stampSvg(stamp: StampDef, at: string | undefined, size = 120): string {
  const ink = stamp.hidden ? LINE.colorDeep : LINE.color;
  const seed = (tiltFor(stamp.id) + 20) % 97;
  const date = at ? formatStampDate(at) : '';
  const inner = stamp.hidden
    ? `<circle cx="60" cy="60" r="48.5" stroke-width="1.4" stroke-dasharray="3 2.4"/>`
    : `<circle cx="60" cy="60" r="48.5" stroke-width="1.4"/>`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}">`,
    '<defs>',
    `<filter id="ink" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="${seed}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.6"/></filter>`,
    '<path id="arc" d="M 22.5 60 A 37.5 37.5 0 0 1 97.5 60"/>',
    '</defs>',
    `<g filter="url(#ink)" transform="rotate(${tiltFor(stamp.id)} 60 60)" opacity="0.9">`,
    `<g fill="none" stroke="${ink}">`,
    '<circle cx="60" cy="60" r="55" stroke-width="4"/>',
    inner,
    `<g transform="translate(42 33)" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${stamp.motif}</g>`,
    '<path d="M30 72 H90" stroke-width="1.2"/>',
    '</g>',
    `<g fill="${ink}" font-family="'Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif" text-anchor="middle">`,
    `<text font-size="8" font-weight="700" letter-spacing="1.1"><textPath href="#arc" startOffset="50%">${escapeXml(stamp.code)}</textPath></text>`,
    `<text x="60" y="88" font-size="15" font-weight="800">${escapeXml(stamp.name)}</text>`,
    date
      ? `<text x="60" y="101" font-size="8" font-family="ui-monospace,'JetBrains Mono',monospace" letter-spacing="0.6">${date}</text>`
      : '',
    '</g>',
    '</g>',
    '</svg>',
  ].join('');
}

export function stampDataUrl(stamp: StampDef, at: string | undefined): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(stampSvg(stamp, at))}`;
}
