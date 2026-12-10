/**
 * 晴空线鼠标拖尾：鼠标划过时留下一段细细的“线路”，
 * 每隔一段距离落下一个小站点；点击时站点轻轻弹开一圈，
 * 外加几道短促的刻度光线向外散开。
 *
 * 刻意与 viikly.com 首页的星芒拖尾区分：这里是线与站点的语言。
 */

interface TrailPoint {
  x: number;
  y: number;
  t: number;
}

interface StationDot {
  x: number;
  y: number;
  t: number;
}

interface Burst {
  x: number;
  y: number;
  t: number;
  angle: number;
}

const TRAIL_LIFE = 0.45; // s
const DOT_LIFE = 0.9;
const BURST_LIFE = 0.6;
const DOT_SPACING = 72; // px
const ACCENT = '14, 165, 233';
const GOLD = '251, 191, 36';

export class SkyTrail {
  private points: TrailPoint[] = [];
  private dots: StationDot[] = [];
  private bursts: Burst[] = [];
  private sinceDot = 0;

  move(x: number, y: number, now: number) {
    const last = this.points[this.points.length - 1];
    if (last) {
      const d = Math.hypot(x - last.x, y - last.y);
      if (d < 2) return;
      // 长时间停顿后不连到旧点
      if (now - last.t > TRAIL_LIFE) this.points.length = 0;
      else {
        this.sinceDot += d;
        if (this.sinceDot >= DOT_SPACING) {
          this.sinceDot = 0;
          this.dots.push({ x, y, t: now });
          if (this.dots.length > 8) this.dots.shift();
        }
      }
    }
    this.points.push({ x, y, t: now });
    if (this.points.length > 48) this.points.shift();
  }

  click(x: number, y: number, now: number) {
    this.bursts.push({ x, y, t: now, angle: Math.random() * Math.PI });
    if (this.bursts.length > 4) this.bursts.shift();
    this.sinceDot = 0;
  }

  get active(): boolean {
    return this.points.length > 0 || this.dots.length > 0 || this.bursts.length > 0;
  }

  draw(ctx: CanvasRenderingContext2D, now: number) {
    while (this.points.length && now - this.points[0].t > TRAIL_LIFE) this.points.shift();
    while (this.dots.length && now - this.dots[0].t > DOT_LIFE) this.dots.shift();
    while (this.bursts.length && now - this.bursts[0].t > BURST_LIFE) this.bursts.shift();

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 线路：白色内芯 + 晴空青描边，尾端变细变淡
    const pts = this.points;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const k = 1 - (now - b.t) / TRAIL_LIFE;
      if (k <= 0) continue;
      const along = i / pts.length;
      ctx.strokeStyle = `rgba(${ACCENT}, ${0.55 * k * along})`;
      ctx.lineWidth = 0.6 + 2.2 * k * along;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.85 * k * along})`;
      ctx.lineWidth = 0.4 + 0.9 * k * along;
      ctx.stroke();
    }

    // 站点：白底青环的小圆点，淡出时略微缩小
    for (const d of this.dots) {
      const p = (now - d.t) / DOT_LIFE;
      const k = 1 - p;
      const r = 3.2 * (0.6 + 0.4 * Math.min(1, p * 8)) * (1 - p * 0.3);
      ctx.fillStyle = `rgba(255, 255, 255, ${0.95 * k})`;
      ctx.strokeStyle = `rgba(${ACCENT}, ${0.9 * k})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(d.x, d.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 点击：一圈细环轻轻弹开 + 8 道短刻度向外散开（金/青交替）
    for (const b of this.bursts) {
      const p = (now - b.t) / BURST_LIFE;
      const e = 1 - Math.pow(1 - p, 3);
      const k = 1 - p;
      ctx.strokeStyle = `rgba(${ACCENT}, ${0.7 * k})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 4 + 14 * e, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 255, 255, ${k})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 2.4 * k + 0.6, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 8; i++) {
        const ang = b.angle + (i / 8) * Math.PI * 2;
        const r0 = 9 + 16 * e;
        const len = 5 * k + 1;
        const cx = Math.cos(ang);
        const cy = Math.sin(ang);
        ctx.strokeStyle =
          i % 2 === 0 ? `rgba(${ACCENT}, ${0.8 * k})` : `rgba(${GOLD}, ${0.85 * k})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(b.x + cx * r0, b.y + cy * r0);
        ctx.lineTo(b.x + cx * (r0 + len), b.y + cy * (r0 + len));
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
