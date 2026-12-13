/**
 * 天空前景层（Canvas 2D）：鸟群与樱花瓣。
 *
 * 鸟：远景剪影，翅膀分“肩-肘-翼尖”三段，肘部相位滞后于翼尖形成柔和弯折；
 * 上扬慢、下拍快的非对称振翅，夹杂滑翔；身体随振翅反向起伏；
 * 鸟群松散 V 字，个体有相位差与轻微漂移。
 */

export interface Bird {
  ox: number;
  oy: number;
  scale: number;
  freq: number;
  phase: number;
  seed: number;
}

export interface Flock {
  startAt: number;
  duration: number;
  dir: 1 | -1;
  y0: number;
  y1: number;
  wave: number;
  size: number;
  birds: Bird[];
}

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function spawnFlock(now: number, w: number, h: number): Flock {
  const count = Math.random() < 0.35 ? Math.floor(rand(1, 3)) : Math.floor(rand(4, 8));
  const size = rand(15, 24) * (w < 720 ? 0.75 : 1);
  const birds: Bird[] = [];
  for (let i = 0; i < count; i++) {
    const rank = Math.ceil(i / 2);
    const side = i % 2 === 0 ? 1 : -1;
    birds.push({
      ox: -rank * size * rand(1.4, 2.1),
      oy: side * rank * size * rand(0.5, 0.9) + rand(-4, 4),
      scale: rand(0.82, 1.08) * (1 - rank * 0.04),
      freq: rand(2.4, 3.3),
      phase: Math.random(),
      seed: Math.random() * 100,
    });
  }
  const y0 = h * rand(0.1, 0.34);
  return {
    startAt: now,
    duration: rand(17, 26) * (w < 720 ? 0.7 : 1),
    dir: Math.random() < 0.7 ? 1 : -1,
    y0,
    y1: y0 + h * rand(-0.08, 0.04),
    wave: rand(14, 34),
    size,
    birds,
  };
}

function smoothNoise(x: number): number {
  return Math.sin(x * 1.3) * 0.5 + Math.sin(x * 2.7 + 1.7) * 0.3 + Math.sin(x * 5.1 + 0.4) * 0.2;
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/** 返回翼尖高度 -1（下）..1（上）。60% 时间上扬，40% 时间下拍。 */
function flapCurve(p: number): number {
  const f = p - Math.floor(p);
  if (f < 0.6) return -1 + 2 * easeInOut(f / 0.6);
  return 1 - 2 * easeInOut((f - 0.6) / 0.4);
}

function drawBird(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  span: number,
  dir: number,
  tip: number,
  elbow: number
) {
  const half = span / 2;
  const bob = -tip * span * 0.05;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(dir, 1);

  const tipY = -tip * span * 0.34;
  const elbowY = -elbow * span * 0.17 - span * 0.02;
  const tipBack = span * 0.06; // 翼尖略向后掠

  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(span * 0.04, 0);
    // 前缘：肩 -> 肘 -> 翼尖
    ctx.quadraticCurveTo(
      s * half * 0.28 + span * 0.02,
      elbowY - span * 0.05,
      s * half * 0.52,
      elbowY
    );
    ctx.quadraticCurveTo(
      s * half * 0.78 - tipBack * 0.3,
      (elbowY + tipY) / 2 - span * 0.03,
      s * half - tipBack,
      tipY
    );
    // 后缘：翼尖 -> 肘下 -> 肩后（羽翼厚度向翼尖收窄）
    ctx.quadraticCurveTo(
      s * half * 0.72 - tipBack,
      (elbowY + tipY) / 2 + span * 0.035,
      s * half * 0.46 - span * 0.03,
      elbowY + span * 0.06
    );
    ctx.quadraticCurveTo(s * half * 0.18 - span * 0.04, span * 0.06, -span * 0.06, span * 0.02);
    ctx.closePath();
    ctx.fill();
  }

  // 身体 + 头 + 尾
  ctx.beginPath();
  ctx.ellipse(0, span * 0.025, span * 0.14, span * 0.045, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(span * 0.15, span * 0.012, span * 0.035, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-span * 0.12, span * 0.02);
  ctx.lineTo(-span * 0.24, span * 0.0);
  ctx.lineTo(-span * 0.22, span * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawFlock(
  ctx: CanvasRenderingContext2D,
  flock: Flock,
  now: number,
  w: number,
  color: string
): boolean {
  const elapsed = now - flock.startAt;
  const prog = elapsed / flock.duration;
  if (prog > 1) return false;
  const margin = 160;
  const lx =
    flock.dir === 1 ? -margin + (w + margin * 2) * prog : w + margin - (w + margin * 2) * prog;
  const ly = flock.y0 + (flock.y1 - flock.y0) * prog + Math.sin(prog * Math.PI * 1.6) * flock.wave;

  // 入场 / 离场淡入淡出（远处空气透视）
  const fade = Math.min(1, prog * 6, (1 - prog) * 6);
  ctx.fillStyle = color;
  ctx.globalAlpha = fade;

  for (const b of flock.birds) {
    const drift = smoothNoise(elapsed * 0.35 + b.seed);
    const bx = lx + b.ox * flock.dir + drift * 6;
    const by = ly + b.oy + smoothNoise(elapsed * 0.27 + b.seed * 2) * 5;
    // 滑翔：噪声高于阈值时逐渐收翅保持轻微上反角
    const glide = Math.min(1, Math.max(0, (smoothNoise(elapsed * 0.22 + b.seed * 3) - 0.35) * 3));
    const p = elapsed * b.freq + b.phase;
    const tipFlap = flapCurve(p);
    const elbowFlap = flapCurve(p - 0.12);
    const tip = tipFlap * (1 - glide) + 0.22 * glide;
    const elbow = elbowFlap * (1 - glide) + 0.12 * glide;
    drawBird(ctx, bx, by, flock.size * b.scale, flock.dir, tip, elbow);
  }
  ctx.globalAlpha = 1;
  return true;
}

// ---------------- 樱花瓣 ----------------

export interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  spin: number;
  flip: number;
  flipSpeed: number;
  sway: number;
  hue: number;
}

/** 花瓣：从左下角随上升气流斜向右上飘，白色半透明，不用粉色。 */
export function makePetal(w: number, h: number, initial: boolean): Petal {
  const fromLeft = Math.random() < 0.55;
  return {
    x: initial ? rand(0, 1) * w : fromLeft ? rand(-0.08, -0.02) * w : rand(-0.05, 0.45) * w,
    y: initial ? rand(0.15, 1.05) * h : fromLeft ? rand(0.45, 1.0) * h : rand(1.02, 1.08) * h,
    vx: rand(38, 72),
    vy: -rand(10, 28),
    size: rand(4.5, 8.5),
    spin: rand(0, Math.PI * 2),
    flip: rand(0, Math.PI * 2),
    flipSpeed: rand(1.0, 2.4),
    sway: rand(0, 100),
    hue: rand(0, 1),
  };
}

export function stepAndDrawPetal(
  ctx: CanvasRenderingContext2D,
  p: Petal,
  dt: number,
  time: number,
  w: number,
  h: number
) {
  const gust = Math.sin(time * 0.35 + p.sway) * 0.5 + 0.5;
  p.x += p.vx * (0.7 + gust * 0.6) * dt;
  p.y += (p.vy + Math.sin(time * 1.1 + p.sway) * 9) * dt;
  p.spin += dt * 0.7;
  p.flip += dt * p.flipSpeed;
  if (p.y < -30 || p.x > w + 30) {
    Object.assign(p, makePetal(w, h, false));
  }
  const sx = Math.cos(p.flip);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.spin);
  ctx.scale(Math.max(0.15, Math.abs(sx)), 1);
  const s = p.size;
  const lit = sx > 0;
  // 白色带一点晴空青或暖白，半透明，像逆光下的花瓣
  const tint = p.hue < 0.5 ? '232, 244, 255' : '255, 250, 238';
  const g = ctx.createLinearGradient(0, -s, 0, s);
  g.addColorStop(0, `rgba(255, 255, 255, ${lit ? 0.92 : 0.78})`);
  g.addColorStop(1, `rgba(${tint}, ${lit ? 0.7 : 0.55})`);
  ctx.fillStyle = g;
  ctx.shadowColor = 'rgba(148, 190, 230, 0.35)';
  ctx.shadowBlur = 3;
  ctx.beginPath();
  ctx.moveTo(0, s);
  ctx.bezierCurveTo(s * 0.85, s * 0.35, s * 0.65, -s * 0.8, s * 0.16, -s);
  ctx.lineTo(0, -s * 0.74);
  ctx.lineTo(-s * 0.16, -s);
  ctx.bezierCurveTo(-s * 0.65, -s * 0.8, -s * 0.85, s * 0.35, 0, s);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 太阳雨：细而稀的雨丝，上淡下实，不发光
// ---------------------------------------------------------------------------

export interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
}

const RAIN_SLANT = 0.1;

export function makeRainDrop(w: number, h: number, initial: boolean): RainDrop {
  return {
    x: rand(-0.05, 1.05) * w,
    y: initial ? rand(-0.1, 1) * h : rand(-0.25, -0.02) * h,
    len: rand(18, 42),
    speed: rand(780, 1150),
    alpha: rand(0.35, 0.65),
  };
}

export function stepAndDrawRain(
  ctx: CanvasRenderingContext2D,
  drops: RainDrop[],
  dt: number,
  w: number,
  h: number,
  strength: number
) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const d of drops) {
    d.y += d.speed * dt;
    d.x -= d.speed * RAIN_SLANT * dt;
    if (d.y - d.len > h || d.x < -40) Object.assign(d, makeRainDrop(w, h, false));
    const x0 = d.x + d.len * RAIN_SLANT;
    const y0 = d.y - d.len;
    const a = d.alpha * strength;
    // 冷灰阴影衬底：在白云上也能看出雨丝
    const shade = ctx.createLinearGradient(x0, y0, d.x, d.y);
    shade.addColorStop(0, 'rgba(70, 100, 140, 0)');
    shade.addColorStop(1, `rgba(70, 100, 140, ${a * 0.32})`);
    ctx.strokeStyle = shade;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x0 + 0.8, y0);
    ctx.lineTo(d.x + 0.8, d.y);
    ctx.stroke();
    // 亮面
    const g = ctx.createLinearGradient(x0, y0, d.x, d.y);
    g.addColorStop(0, 'rgba(240, 247, 255, 0)');
    g.addColorStop(1, `rgba(240, 247, 255, ${a})`);
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(d.x, d.y);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 细雪（动漫画法）：三层视差
// - 远景：虚化的小光点，慢、淡，铺出「空气里都是雪」的密度
// - 中景：六角星结晶（三种花样），缓慢自转、左右摇曳，是画面的主角
// - 近景：极少数大片虚焦雪（散景圆片），快速斜着划过镜头前
// 所有贴图只在首次使用时预渲染一次，之后每帧只做 drawImage
// ---------------------------------------------------------------------------

type SnowLayer = 0 | 1 | 2;

export interface Snowflake {
  layer: SnowLayer;
  x: number;
  y: number;
  /** 绘制尺寸（px） */
  size: number;
  speed: number;
  sway: number;
  swayAmp: number;
  swayFreq: number;
  rot: number;
  rotSpeed: number;
  alpha: number;
  /** 中景结晶花样 0–2 */
  variant: number;
}

const SPRITE = 96;
let snowSprites: { dot: HTMLCanvasElement; crystals: HTMLCanvasElement[]; bokeh: HTMLCanvasElement } | null =
  null;

function makeCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  const c = document.createElement('canvas');
  c.width = SPRITE;
  c.height = SPRITE;
  const ctx = c.getContext('2d');
  return ctx ? [c, ctx] : null;
}

/** 六角星结晶：六条主臂 + 枝杈 + 中心小六边形；白色线条，外圈一层淡青描边让它在白云上也看得见 */
function drawCrystal(ctx: CanvasRenderingContext2D, variant: number) {
  const R = SPRITE * 0.42;
  const arm = (pass: 'shadow' | 'body') => {
    ctx.save();
    ctx.translate(SPRITE / 2, SPRITE / 2);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = pass === 'shadow' ? 'rgba(120, 166, 214, 0.32)' : 'rgba(255, 255, 255, 0.98)';
    ctx.lineWidth = pass === 'shadow' ? 6 : 3.2;
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((Math.PI / 3) * i);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -R);
      // 枝杈：花样 0 两对短枝，1 一对长枝 + 末端小叉，2 羽毛状三对
      const branches =
        variant === 0
          ? [
              [0.45, 0.26],
              [0.72, 0.18],
            ]
          : variant === 1
            ? [
                [0.55, 0.36],
                [0.88, 0.12],
              ]
            : [
                [0.32, 0.2],
                [0.56, 0.24],
                [0.78, 0.16],
              ];
      for (const [at, len] of branches) {
        const y = -R * at;
        const l = R * len;
        ctx.moveTo(0, y);
        ctx.lineTo(-l * 0.87, y - l * 0.5);
        ctx.moveTo(0, y);
        ctx.lineTo(l * 0.87, y - l * 0.5);
      }
      ctx.stroke();
      ctx.restore();
    }
    // 中心小六边形
    ctx.beginPath();
    const hr = R * (variant === 1 ? 0.2 : 0.14);
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * hr, Math.sin(a) * hr);
      else ctx.lineTo(Math.cos(a) * hr, Math.sin(a) * hr);
    }
    ctx.closePath();
    if (pass === 'body') {
      ctx.fillStyle = 'rgba(236, 246, 255, 0.95)';
      ctx.fill();
    }
    ctx.stroke();
    ctx.restore();
  };
  arm('shadow');
  arm('body');
  // 中心一点高光
  const g = ctx.createRadialGradient(SPRITE / 2, SPRITE / 2, 0, SPRITE / 2, SPRITE / 2, R * 0.5);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SPRITE, SPRITE);
}

function getSnowSprites() {
  if (snowSprites) return snowSprites;
  if (typeof document === 'undefined') return null;

  const dotC = makeCanvas();
  const bokehC = makeCanvas();
  if (!dotC || !bokehC) return null;

  // 远景：柔光小点
  {
    const [, ctx] = dotC;
    const g = ctx.createRadialGradient(SPRITE / 2, SPRITE / 2, 0, SPRITE / 2, SPRITE / 2, SPRITE / 2);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.35, 'rgba(248, 252, 255, 0.8)');
    g.addColorStop(1, 'rgba(220, 234, 248, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SPRITE, SPRITE);
  }

  // 近景：散景圆片（平顶、边缘一圈稍亮，像镜头前虚焦的雪）
  {
    const [, ctx] = bokehC;
    const c = SPRITE / 2;
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    g.addColorStop(0.62, 'rgba(255, 255, 255, 0.6)');
    g.addColorStop(0.8, 'rgba(255, 255, 255, 0.72)');
    g.addColorStop(0.9, 'rgba(240, 248, 255, 0.3)');
    g.addColorStop(1, 'rgba(240, 248, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SPRITE, SPRITE);
  }

  const crystals: HTMLCanvasElement[] = [];
  for (let v = 0; v < 3; v++) {
    const made = makeCanvas();
    if (!made) return null;
    drawCrystal(made[1], v);
    crystals.push(made[0]);
  }

  snowSprites = { dot: dotC[0], crystals, bokeh: bokehC[0] };
  return snowSprites;
}

export function makeSnowflake(w: number, h: number, initial: boolean): Snowflake {
  const roll = Math.random();
  // 约 72% 远景、25% 中景结晶、3% 近景虚焦
  const layer: SnowLayer = roll < 0.72 ? 0 : roll < 0.97 ? 1 : 2;
  const base = {
    layer,
    x: rand(-0.05, 1.05) * w,
    y: initial ? rand(-0.05, 1) * h : rand(-0.15, -0.03) * h,
    sway: rand(0, 100),
    rot: rand(0, Math.PI * 2),
    variant: Math.floor(rand(0, 3)),
  };
  if (layer === 0) {
    return { ...base, size: rand(3.5, 7), speed: rand(18, 34), swayAmp: rand(4, 10), swayFreq: rand(0.5, 0.9), rotSpeed: 0, alpha: rand(0.6, 0.9) };
  }
  if (layer === 1) {
    return { ...base, size: rand(14, 26), speed: rand(34, 62), swayAmp: rand(12, 26), swayFreq: rand(0.4, 0.75), rotSpeed: rand(-0.6, 0.6), alpha: rand(0.85, 1) };
  }
  return { ...base, size: rand(34, 62), speed: rand(120, 190), swayAmp: rand(20, 40), swayFreq: rand(0.3, 0.5), rotSpeed: 0, alpha: rand(0.3, 0.45) };
}

export function stepAndDrawSnow(
  ctx: CanvasRenderingContext2D,
  flakes: Snowflake[],
  dt: number,
  time: number,
  w: number,
  h: number,
  strength: number
) {
  const sprites = getSnowSprites();
  if (!sprites) return;
  ctx.save();
  // 按层从远到近画，近景压在最上面
  for (let layer = 0; layer < 3; layer++) {
    for (const f of flakes) {
      if (f.layer !== layer) continue;
      f.y += f.speed * dt;
      // 近景大片带一点斜向，像被风吹着掠过镜头
      if (f.layer === 2) f.x += f.speed * 0.18 * dt;
      f.rot += f.rotSpeed * dt;
      if (f.y - f.size > h || f.x - f.size > w) Object.assign(f, makeSnowflake(w, h, false));
      const x = f.x + Math.sin(time * f.swayFreq + f.sway) * f.swayAmp;
      ctx.globalAlpha = f.alpha * strength;
      const s = f.size;
      if (f.layer === 1) {
        // 结晶在摇曳时略微倾斜（压扁一侧），比单纯旋转更像在空中翻
        const tilt = 0.75 + 0.25 * Math.cos(time * f.swayFreq * 1.7 + f.sway);
        ctx.save();
        ctx.translate(x, f.y);
        ctx.rotate(f.rot);
        ctx.scale(1, tilt);
        ctx.drawImage(sprites.crystals[f.variant] ?? sprites.crystals[0], -s / 2, -s / 2, s, s);
        ctx.restore();
      } else {
        ctx.drawImage(layer === 0 ? sprites.dot : sprites.bokeh, x - s / 2, f.y - s / 2, s, s);
      }
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 朝雾：地平线附近最浓、往上渐淡，三条低雾带缓慢横向漂移；夜里雾色转为蓝灰
// ---------------------------------------------------------------------------

const FOG_BANDS = [
  { y: 0.78, h: 0.16, speed: 9, phase: 0.1, alpha: 0.55 },
  { y: 0.88, h: 0.2, speed: -6, phase: 0.55, alpha: 0.7 },
  { y: 0.64, h: 0.12, speed: 4, phase: 0.8, alpha: 0.35 },
];

export function drawFog(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  strength: number,
  time: number,
  night: number
) {
  if (strength <= 0.01) return;
  const mix = (a: number, b: number) => Math.round(a + (b - a) * night);
  const rgb = `${mix(232, 64)}, ${mix(238, 80)}, ${mix(244, 108)}`;

  ctx.save();
  const base = ctx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, `rgba(${rgb}, ${0.1 * strength})`);
  base.addColorStop(0.45, `rgba(${rgb}, ${0.28 * strength})`);
  base.addColorStop(1, `rgba(${rgb}, ${0.62 * strength})`);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  // 雾带：横向拉伸的径向渐变，两份首尾相接实现无缝循环
  for (const band of FOG_BANDS) {
    const span = w * 1.6;
    const offset = (((time * band.speed + band.phase * span) % span) + span) % span;
    const cy = band.y * h;
    const ry = band.h * h;
    for (const cx of [offset - span / 2, offset + span / 2]) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(span / 2 / ry, 1);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
      g.addColorStop(0, `rgba(${rgb}, ${band.alpha * strength})`);
      g.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(-ry, -ry, ry * 2, ry * 2);
      ctx.restore();
    }
  }
  ctx.restore();
}
