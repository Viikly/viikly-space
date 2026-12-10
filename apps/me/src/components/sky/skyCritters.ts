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
  return (
    Math.sin(x * 1.3) * 0.5 +
    Math.sin(x * 2.7 + 1.7) * 0.3 +
    Math.sin(x * 5.1 + 0.4) * 0.2
  );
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
    flock.dir === 1
      ? -margin + (w + margin * 2) * prog
      : w + margin - (w + margin * 2) * prog;
  const ly =
    flock.y0 + (flock.y1 - flock.y0) * prog + Math.sin(prog * Math.PI * 1.6) * flock.wave;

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

export function makePetal(w: number, h: number, initial: boolean): Petal {
  return {
    x: rand(-0.1, 1.0) * w,
    y: initial ? rand(-0.1, 1) * h : rand(-0.15, -0.02) * h,
    vx: rand(18, 46),
    vy: rand(26, 58),
    size: rand(6, 12),
    spin: rand(0, Math.PI * 2),
    flip: rand(0, Math.PI * 2),
    flipSpeed: rand(1.2, 3.2),
    sway: rand(0, 100),
    hue: rand(-6, 8),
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
  const gust = Math.sin(time * 0.4 + p.sway) * 0.5 + 0.5;
  p.x += (p.vx * (0.6 + gust * 0.8) + Math.sin(time * 1.3 + p.sway) * 14) * dt;
  p.y += p.vy * dt;
  p.spin += dt * 0.9;
  p.flip += dt * p.flipSpeed;
  if (p.y > h + 20 || p.x > w + 40) {
    Object.assign(p, makePetal(w, h, false));
  }
  const sx = Math.cos(p.flip);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.spin);
  ctx.scale(Math.max(0.12, Math.abs(sx)), 1);
  const s = p.size;
  const lightSide = sx > 0;
  const g = ctx.createLinearGradient(0, -s, 0, s);
  g.addColorStop(0, `hsla(${345 + p.hue}, 90%, ${lightSide ? 96 : 90}%, 0.95)`);
  g.addColorStop(1, `hsla(${340 + p.hue}, 80%, ${lightSide ? 86 : 78}%, 0.9)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, s);
  ctx.bezierCurveTo(s * 0.9, s * 0.4, s * 0.7, -s * 0.8, s * 0.18, -s);
  ctx.lineTo(0, -s * 0.72);
  ctx.lineTo(-s * 0.18, -s);
  ctx.bezierCurveTo(-s * 0.7, -s * 0.8, -s * 0.9, s * 0.4, 0, s);
  ctx.fill();
  ctx.restore();
}
