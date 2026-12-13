import type { NoteItem } from '@viikly/shared';
import { type TicketData, ticketData } from './noteTicket';

/**
 * 硬券 OG 图的 Canvas 画法（#35）。只被后台（懒加载的 ManagePortal）引用，不进公开主包。
 */

export const TICKET_W = 1200;
export const TICKET_H = 630;

const SERIF = '"Noto Serif SC", "Songti SC", "STSong", serif';
const SANS = '"Plus Jakarta Sans", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';
const INK = '#1E293B';
const PAPER = '#FBF8F0';

const NO_LINE_START = '，。、：；！？）》」』〉,.!?:;)]}…';

/** 按宽度断行，最多 maxLines 行，超出加省略号。逐字断，中英文都适用。 */
export function wrapText(
  measure: (s: string) => number,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const lines: string[] = [];
  let current = '';
  for (const ch of Array.from(text)) {
    // 行首禁则：标点不放到行首，宁可让上一行略微超出
    if (measure(current + ch) > maxWidth && current && !NO_LINE_START.includes(ch)) {
      lines.push(current);
      current = ch.trimStart();
      if (lines.length === maxLines) break;
    } else {
      current += ch;
    }
  }
  if (lines.length < maxLines && current) lines.push(current);
  const consumed = lines.join('').length;
  if (consumed < text.replace(/^\s+/, '').length && lines.length) {
    let last = lines[lines.length - 1];
    while (last && measure(`${last}…`) > maxWidth) last = last.slice(0, -1);
    lines[lines.length - 1] = `${last}…`;
  }
  return lines;
}

function roundedTicketPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, notch: number) {
  const midY = y + h / 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, midY - notch);
  ctx.arc(x + w, midY, notch, -Math.PI / 2, Math.PI / 2, true);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, midY + notch);
  ctx.arc(x, midY, notch, Math.PI / 2, -Math.PI / 2, true);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

export function drawTicket(ctx: CanvasRenderingContext2D, t: TicketData): void {
  const p = t.palette;

  // 外框：时段天空色渐变
  const bg = ctx.createLinearGradient(0, 0, TICKET_W, TICKET_H);
  bg.addColorStop(0, p.sky);
  bg.addColorStop(1, p.soft);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, TICKET_W, TICKET_H);

  const X = 56;
  const Y = 52;
  const W = TICKET_W - X * 2;
  const H = TICKET_H - Y * 2;
  const STUB = 230; // 右侧存根宽度

  // 票面投影 + 纸面
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  roundedTicketPath(ctx, X, Y, W, H, 18, 26);
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundedTicketPath(ctx, X, Y, W, H, 18, 26);
  ctx.clip();

  // 细网纹防伪底纹
  ctx.strokeStyle = p.soft;
  ctx.lineWidth = 1.2;
  for (let row = 0; row < 26; row += 1) {
    ctx.beginPath();
    const baseY = Y + 86 + row * 18;
    for (let x = X; x <= X + W; x += 6) {
      const y = baseY + Math.sin((x + row * 23) / 34) * 5;
      if (x === X) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // 顶栏
  ctx.fillStyle = p.main;
  ctx.fillRect(X, Y, W, 70);
  ctx.fillStyle = '#fff';
  ctx.font = `700 30px ${SERIF}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('晴空線', X + 36, Y + 36);
  ctx.font = `600 15px ${MONO}`;
  ctx.fillText('SEIKŪ LINE · FIELD NOTES TICKET', X + 150, Y + 38);
  ctx.textAlign = 'right';
  ctx.font = `700 22px ${MONO}`;
  ctx.fillText(t.serial, X + W - 34, Y + 37);
  ctx.textAlign = 'left';

  // 存根分隔：竖向打孔虚线
  const stubX = X + W - STUB;
  ctx.setLineDash([2, 9]);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(stubX, Y + 92);
  ctx.lineTo(stubX, Y + H - 24);
  ctx.stroke();
  ctx.setLineDash([]);

  // 主体：晴空線 → 《标题》
  const bodyX = X + 40;
  const bodyW = stubX - bodyX - 36;
  ctx.fillStyle = INK;
  ctx.font = `600 22px ${SANS}`;
  ctx.fillText('VK00 晴空線 始发', bodyX, Y + 122);
  ctx.fillStyle = p.main;
  ctx.font = `700 40px ${SANS}`;
  ctx.fillText('→', bodyX, Y + 172);

  let size = 56;
  let lines: string[] = [];
  for (; size >= 38; size -= 4) {
    ctx.font = `700 ${size}px ${SERIF}`;
    lines = wrapText((s) => ctx.measureText(s).width, `《${t.title}》`, bodyW - 56, 2);
    if (lines.length < 2 || size === 38) break;
  }
  ctx.font = `700 ${size}px ${SERIF}`;
  ctx.fillStyle = INK;
  const titleTop = Y + 176;
  lines.forEach((line, i) => ctx.fillText(line, bodyX + 56, titleTop + i * (size * 1.28)));

  // 底部信息
  const infoY = Y + H - 96;
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(bodyX, infoY - 26);
  ctx.lineTo(stubX - 36, infoY - 26);
  ctx.stroke();

  const cells: Array<[string, string]> = [
    ['发行', t.issued],
    ['乘车时长', `約 ${t.rideMinutes} 分`],
    ['经由', t.via.length ? t.via.join('・') : '直通'],
  ];
  let cx = bodyX;
  for (const [k, v] of cells) {
    ctx.fillStyle = '#64748B';
    ctx.font = `600 16px ${SANS}`;
    ctx.fillText(k, cx, infoY);
    ctx.fillStyle = INK;
    ctx.font = `700 22px ${SANS}`;
    const value = wrapText((s) => ctx.measureText(s).width, v, 250, 1)[0] ?? v;
    ctx.fillText(value, cx, infoY + 32);
    cx += Math.max(ctx.measureText(value).width, ctx.measureText(k).width) + 48;
  }
  ctx.fillStyle = '#94A3B8';
  ctx.font = `500 15px ${MONO}`;
  const shortUrl = t.url.replace(/^https?:\/\//, '');
  ctx.fillText(wrapText((s) => ctx.measureText(s).width, shortUrl, bodyW, 1)[0] ?? shortUrl, bodyX, Y + H - 22);

  // 存根：时段大字
  const stubCx = stubX + STUB / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = p.main;
  ctx.font = `700 120px ${SERIF}`;
  ctx.fillText(p.kanji, stubCx, Y + 220);
  ctx.fillStyle = INK;
  ctx.font = `700 22px ${SANS}`;
  ctx.fillText(`${p.label} · 片道`, stubCx, Y + 318);
  ctx.fillStyle = '#64748B';
  ctx.font = `600 15px ${SANS}`;
  ctx.fillText('途中下车自由', stubCx, Y + 352);
  // 检票印
  ctx.strokeStyle = p.main;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(stubCx, Y + H - 78, 38, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = p.main;
  ctx.font = `700 15px ${MONO}`;
  ctx.fillText('VIIKLY', stubCx, Y + H - 86);
  ctx.font = `700 13px ${MONO}`;
  ctx.fillText(t.issued.slice(2), stubCx, Y + H - 66);
  ctx.textAlign = 'left';

  ctx.restore();
}

/** 等字体就绪后画成 PNG。字体加载失败时用系统回退字体照画。 */
export async function renderTicketPng(note: NoteItem, siteOrigin?: string): Promise<Blob> {
  const data = ticketData(note, siteOrigin);
  if (typeof document !== 'undefined' && document.fonts?.load) {
    const sample = `晴空線《${note.title}》${data.via.join('')}発行乘车时长经由朝昼暮夜片道途中下车自由0123456789`;
    await Promise.allSettled([
      document.fonts.load(`700 56px "Noto Serif SC"`, sample),
      document.fonts.load(`700 22px "Noto Sans SC"`, sample),
      document.fonts.load(`600 16px "Noto Sans SC"`, sample),
      document.fonts.load(`700 22px "Plus Jakarta Sans"`, sample),
      document.fonts.load(`700 22px "JetBrains Mono"`, 'No. 0123456789'),
    ]);
  }
  const canvas = document.createElement('canvas');
  canvas.width = TICKET_W;
  canvas.height = TICKET_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 不可用');
  drawTicket(ctx, data);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('车票图片生成失败');
  return blob;
}
