/**
 * 晴空线鼠标拖尾：「光片喷溅」。
 *
 * 鼠标移动时每隔一小段距离在指针处溅出 2–3 片圆角方形小光片
 * （白芯 + 晴空青辉光，少量暖金），向来势后方两侧散开，二三十像素内就停住，
 * 不到半秒淡出，所以不会在身后留下线条。点击时迸开一小圈光片和一团柔光。
 *
 * 与 viikly.com 首页的四角星芒拖尾刻意区分：没有星形，也没有线。
 * 光片用预渲染的发光贴图绘制（不用 shadowBlur），快速移动也保持顺滑。
 */

interface Chip {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  size: number;
  age: number;
  life: number;
  warm: boolean;
}

interface Flash {
  x: number;
  y: number;
  age: number;
}

const MAX_CHIPS = 160;
const SPLASH_SPACING = 20; // px：每移动这么远溅出一簇
const SPRITE = 48;

function makeSprite(core: string, glow: string, edge: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = SPRITE;
  c.height = SPRITE;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const mid = SPRITE / 2;
  const g = ctx.createRadialGradient(mid, mid, 0, mid, mid, mid);
  g.addColorStop(0, glow.replace('A', '0.9'));
  g.addColorStop(0.3, glow.replace('A', '0.42'));
  g.addColorStop(0.6, glow.replace('A', '0.12'));
  g.addColorStop(1, glow.replace('A', '0'));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SPRITE, SPRITE);
  // 圆角方形内芯
  const s = SPRITE * 0.22;
  const r = s * 0.32;
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.moveTo(mid - s + r, mid - s);
  ctx.arcTo(mid + s, mid - s, mid + s, mid + s, r);
  ctx.arcTo(mid + s, mid + s, mid - s, mid + s, r);
  ctx.arcTo(mid - s, mid + s, mid - s, mid - s, r);
  ctx.arcTo(mid - s, mid - s, mid + s, mid - s, r);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  return c;
}

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export class SkyTrail {
  private chips: Chip[] = [];
  private flashes: Flash[] = [];
  private lastX = NaN;
  private lastY = NaN;
  private lastT = 0;
  private carry = 0;
  private lastDraw = 0;
  private cool = makeSprite(
    'rgba(255, 255, 255, 1)',
    'rgba(56, 189, 248, A)',
    'rgba(14, 165, 233, 0.85)'
  );
  private warm = makeSprite(
    'rgba(255, 252, 240, 1)',
    'rgba(251, 191, 36, A)',
    'rgba(245, 158, 11, 0.85)'
  );

  private push(chip: Chip) {
    if (this.chips.length >= MAX_CHIPS) this.chips.shift();
    this.chips.push(chip);
  }

  move(x: number, y: number, now: number) {
    if (Number.isNaN(this.lastX) || now - this.lastT > 0.25) {
      this.lastX = x;
      this.lastY = y;
      this.lastT = now;
      this.carry = 0;
      return;
    }
    const dx = x - this.lastX;
    const dy = y - this.lastY;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.5) return;
    const back = Math.atan2(-dy, -dx);
    this.carry += dist;
    // 每移动一小段距离在指针处“溅”出一小簇光片，向后方两侧散开后很快停住消失
    if (this.carry >= SPLASH_SPACING) {
      this.carry = 0;
      const n = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) {
        const ang = back + rand(-1.3, 1.3);
        const sp = rand(60, 130);
        this.push({
          x: x + rand(-2, 2),
          y: y + rand(-2, 2),
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp,
          rot: rand(0, Math.PI),
          spin: rand(-4, 4),
          size: rand(2.6, 5),
          age: 0,
          life: rand(0.26, 0.4),
          warm: Math.random() < 0.18,
        });
      }
    }
    this.lastX = x;
    this.lastY = y;
    this.lastT = now;
  }

  click(x: number, y: number, _now: number) {
    const n = 10;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + rand(-0.25, 0.25);
      const sp = rand(90, 170);
      this.push({
        x,
        y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        rot: rand(0, Math.PI),
        spin: rand(-4, 4),
        size: rand(3.5, 6),
        age: 0,
        life: rand(0.35, 0.5),
        warm: i % 4 === 0,
      });
    }
    this.flashes.push({ x, y, age: 0 });
    if (this.flashes.length > 3) this.flashes.shift();
  }

  get active(): boolean {
    return this.chips.length > 0 || this.flashes.length > 0;
  }

  draw(ctx: CanvasRenderingContext2D, now: number) {
    const dt = this.lastDraw ? Math.min(0.05, now - this.lastDraw) : 0.016;
    this.lastDraw = now;
    if (!this.chips.length && !this.flashes.length) return;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.age += dt;
      const p = f.age / 0.25;
      if (p >= 1) {
        this.flashes.splice(i, 1);
        continue;
      }
      const r = 8 + 18 * (1 - Math.pow(1 - p, 3));
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
      g.addColorStop(0, `rgba(255, 255, 255, ${0.5 * (1 - p)})`);
      g.addColorStop(0.5, `rgba(125, 211, 252, ${0.22 * (1 - p)})`);
      g.addColorStop(1, 'rgba(125, 211, 252, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const base = ctx.getTransform();
    const drag = Math.pow(0.004, dt); // 迸开后迅速停住，射程只有二三十像素
    for (let i = this.chips.length - 1; i >= 0; i--) {
      const c = this.chips[i];
      c.age += dt;
      if (c.age >= c.life) {
        this.chips.splice(i, 1);
        continue;
      }
      c.vx *= drag;
      c.vy *= drag;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.spin * dt;
      const p = c.age / c.life;
      const alpha = Math.min(1, p * 12) * Math.pow(1 - p, 2);
      const size = c.size * (1 - p * 0.6) * (SPRITE / (SPRITE * 0.44));
      const sprite = c.warm ? this.warm : this.cool;
      if (!sprite) continue;
      ctx.globalAlpha = alpha;
      ctx.setTransform(base);
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
    }
    ctx.restore();
  }
}
