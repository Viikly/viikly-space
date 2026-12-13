import type { NoteItem } from '@viikly/shared';

/**
 * 硬券 // TICKET（#35）
 *
 * 每篇手记一张原创「晴空线」硬纸车票：票号 = 手记序号，票面主色按发布时段取晨 / 昼 / 暮 / 夜，
 * 阅读时长换算成「乘车时长」，标签当作「经由」站。
 *
 * 同一份数据有两种画法：
 * - 后台保存手记时在浏览器里用 Canvas 画成 1200×630 PNG，上传到 R2 作为 og:image（零运行时成本）；
 * - 文章底部用 HTML/CSS 画一张同款小票（NoteTicket.tsx）。
 *
 * 票面是原创设计，不使用任何真实铁路公司的车票样式或标志。
 */

export type TicketPeriod = 'dawn' | 'day' | 'dusk' | 'night';

export interface TicketPalette {
  period: TicketPeriod;
  kanji: string;
  label: string;
  /** 主色（顶栏、箭头） */
  main: string;
  /** 浅色（底纹、外框渐变） */
  soft: string;
  /** 外框渐变的另一端 */
  sky: string;
}

export const TICKET_PALETTES: Record<TicketPeriod, TicketPalette> = {
  dawn: { period: 'dawn', kanji: '朝', label: '晨发', main: '#F0806B', soft: '#FCE1D6', sky: '#FFF1E0' },
  day: { period: 'day', kanji: '昼', label: '昼发', main: '#0EA5E9', soft: '#D6F0FC', sky: '#E8F7FF' },
  dusk: { period: 'dusk', kanji: '暮', label: '暮发', main: '#EA7A1F', soft: '#FDE3C8', sky: '#FFEBD6' },
  night: { period: 'night', kanji: '夜', label: '夜发', main: '#4F5BD5', soft: '#DFE2FA', sky: '#ECEEFF' },
};

export interface TicketData {
  serial: string;
  title: string;
  slug: string;
  issued: string;
  rideMinutes: number;
  via: string[];
  palette: TicketPalette;
  url: string;
}

function parseD1(raw: string): Date {
  const iso = /[zZ]|[+-]\d\d:?\d\d$/.test(raw) ? raw : `${raw.replace(' ', 'T')}Z`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? new Date(0) : d;
}

/** 发布时段按东八区（站长所在时区）算，不随浏览者时区变化。 */
export function ticketPeriod(createdAt: string): TicketPeriod {
  const hour = (parseD1(createdAt).getUTCHours() + 8) % 24;
  if (hour >= 5 && hour < 10) return 'dawn';
  if (hour >= 10 && hour < 16) return 'day';
  if (hour >= 16 && hour < 19) return 'dusk';
  return 'night';
}

export function ticketData(note: NoteItem, siteOrigin = 'https://me.viikly.com'): TicketData {
  const d = parseD1(note.createdAt);
  const local = new Date(d.getTime() + 8 * 3600_000);
  const issued = `${local.getUTCFullYear()}.${String(local.getUTCMonth() + 1).padStart(2, '0')}.${String(local.getUTCDate()).padStart(2, '0')}`;
  return {
    serial: `No. ${String(note.id).padStart(6, '0')}`,
    title: note.title,
    slug: note.slug,
    issued,
    rideMinutes: Math.max(1, note.readingMinutes),
    via: note.tags.slice(0, 3),
    palette: TICKET_PALETTES[ticketPeriod(note.createdAt)],
    url: `${siteOrigin.replace(/\/+$/, '')}/notes/${note.slug}`,
  };
}
