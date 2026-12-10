import { useReducedMotion } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { playSkyRipple } from '../../lib/lineAudio';
import { interpolateSky, sunPosition, wrapHour, type Weather } from '../../lib/skyClock';

interface LivingSkyProps {
  hour: number;
  weather: Weather;
  soundEnabled: boolean;
}

interface PuffSpec {
  dx: number;
  dy: number;
  r: number;
}

interface CloudEntity {
  x: number;
  y: number;
  baseWidth: number;
  baseHeight: number;
  speed: number;
  depth: number;
  isCirrus: boolean;
  isDistant: boolean;
  puffs: PuffSpec[];
  offscreen: HTMLCanvasElement | null;
}

interface StarSpec {
  x: number;
  y: number;
  r: number;
  phase: number;
  tint: string;
}

interface RainStreak {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
}

interface PetalSpec {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  phase: number;
  kind: 'petal' | 'dust';
}

interface BirdFlock {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  count: number;
  nextSpawnAt: number;
}

interface ContrailState {
  active: boolean;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  startedAt: number;
  nextSpawnAt: number;
}

interface ClickRipple {
  x: number;
  y: number;
  createdAt: number;
  duration: number;
  maxRadius: number;
  weather: Weather;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function buildCumulusPuffs(count: number, spanW: number, spanH: number): PuffSpec[] {
  const puffs: PuffSpec[] = [];
  for (let i = 0; i < count; i++) {
    const ratio = i / Math.max(count - 1, 1);
    const arc = Math.sin(ratio * Math.PI);
    const dx = (ratio - 0.5) * spanW * 0.72 + (Math.random() - 0.5) * (spanW * 0.08);
    const dy = -arc * spanH * 0.34 + (Math.random() - 0.35) * (spanH * 0.14);
    const r = (spanH * 0.28 + arc * spanH * 0.26) * (0.85 + Math.random() * 0.28);
    puffs.push({ dx, dy, r });
  }
  return puffs;
}

function bakeCloudBitmap(
  cloud: CloudEntity,
  cloudShade: string,
  cloudLight: string,
  dpr: number
): HTMLCanvasElement {
  const pad = 72;
  const w = Math.ceil(cloud.baseWidth + pad * 2);
  const h = Math.ceil(cloud.baseHeight * 1.45 + pad * 2);
  const off = cloud.offscreen ?? document.createElement('canvas');
  off.width = Math.max(1, Math.floor(w * dpr));
  off.height = Math.max(1, Math.floor(h * dpr));
  const octx = off.getContext('2d');
  if (!octx) return off;

  octx.setTransform(dpr, 0, 0, dpr, 0, 0);
  octx.clearRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h * 0.62;

  if (cloud.isCirrus) {
    octx.save();
    octx.globalAlpha = 0.32;
    octx.fillStyle = cloudLight;
    octx.beginPath();
    octx.ellipse(cx, cy, cloud.baseWidth * 0.44, cloud.baseHeight * 0.22, -0.06, 0, Math.PI * 2);
    octx.fill();
    octx.globalAlpha = 0.2;
    octx.beginPath();
    octx.ellipse(
      cx + cloud.baseWidth * 0.12,
      cy - 6,
      cloud.baseWidth * 0.28,
      cloud.baseHeight * 0.14,
      -0.04,
      0,
      Math.PI * 2
    );
    octx.fill();
    octx.restore();
    return off;
  }

  // 1. Softly blurred volumetric cloud puffs using off-center radial gradients (no shifted shadow sticker layer)
  octx.save();
  octx.filter = 'blur(1.2px)';
  const edgeColor = hexToRgba(cloudLight, 0.85);
  for (const p of cloud.puffs) {
    const px = cx + p.dx;
    const py = cy + p.dy;
    const grad = octx.createRadialGradient(
      px - p.r * 0.25,
      py - p.r * 0.25,
      p.r * 0.08,
      px,
      py,
      p.r
    );
    grad.addColorStop(0, cloudLight);
    grad.addColorStop(1, edgeColor);
    octx.fillStyle = grad;
    octx.beginPath();
    octx.arc(px, py, p.r, 0, Math.PI * 2);
    octx.fill();
  }
  octx.filter = 'none';
  octx.restore();

  // 2. Crisp flat cumulus base using destination-out below cy + baseHeight * 0.18
  const flatBottomY = cy + cloud.baseHeight * 0.18;
  octx.save();
  octx.globalCompositeOperation = 'destination-out';
  octx.fillStyle = '#000000';
  octx.fillRect(0, flatBottomY, w, h - flatBottomY);
  octx.restore();

  // 3. Bottom atmospheric shading inside existing cloud silhouette (source-atop)
  const shadeStartY = flatBottomY - cloud.baseHeight * 0.48;
  octx.save();
  octx.globalCompositeOperation = 'source-atop';
  const bottomGrad = octx.createLinearGradient(0, shadeStartY, 0, flatBottomY);
  bottomGrad.addColorStop(0, hexToRgba(cloudShade, 0));
  bottomGrad.addColorStop(1, hexToRgba(cloudShade, 0.8));
  octx.fillStyle = bottomGrad;
  octx.fillRect(0, shadeStartY, w, flatBottomY - shadeStartY);
  octx.restore();

  // 4. Subtle sunlit top rim highlights on only upper 1/3 puffs (alpha 0.45)
  const sortedByTop = [...cloud.puffs].sort((a, b) => a.dy - a.r - (b.dy - b.r));
  const topThird = sortedByTop.slice(0, Math.max(2, Math.ceil(sortedByTop.length / 3)));
  octx.save();
  octx.fillStyle = '#FFFFFF';
  octx.globalAlpha = 0.45;
  for (const p of topThird) {
    octx.beginPath();
    octx.arc(cx + p.dx - p.r * 0.14, cy + p.dy - p.r * 0.2, p.r * 0.65, 0, Math.PI * 2);
    octx.fill();
  }
  octx.restore();

  return off;
}

export function LivingSky({ hour, weather, soundEnabled }: LivingSkyProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetHourRef = useRef<number>(wrapHour(hour));
  const weatherRef = useRef<Weather>(weather);
  const soundRef = useRef<boolean>(soundEnabled);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    targetHourRef.current = wrapHour(hour);
  }, [hour]);

  useEffect(() => {
    weatherRef.current = weather;
  }, [weather]);

  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let displayHour = targetHourRef.current;
    let lastBakedHour = -999;

    let normX = 0;
    let normY = 0;
    let smoothNormX = 0;
    let smoothNormY = 0;

    const isNarrow = () => width < 768;

    // 7 cumulus in lower 40% + 3 distant small cumulus (y 0.55-0.62) + 2 high cirrus
    const clouds: CloudEntity[] = [
      ...Array.from({ length: 3 }, (_, i) => {
        const bw = 115 + i * 16;
        const bh = 58 + i * 8;
        return {
          x: 0.14 + i * 0.34,
          y: 0.55 + (i % 2) * 0.05,
          baseWidth: bw,
          baseHeight: bh,
          speed: 0.000008,
          depth: 0.15,
          isCirrus: false,
          isDistant: true,
          puffs: buildCumulusPuffs(10 + i, bw, bh),
          offscreen: null,
        };
      }),
      ...Array.from({ length: 7 }, (_, i) => {
        const bw = 240 + (i % 3) * 85;
        const bh = 120 + (i % 2) * 40;
        return {
          x: (i / 7) * 1.25 - 0.12,
          y: 0.64 + (i % 3) * 0.1 + Math.random() * 0.05,
          baseWidth: bw,
          baseHeight: bh,
          speed: 0.000014 + (i % 3) * 0.000008,
          depth: 0.35 + (i % 4) * 0.2,
          isCirrus: false,
          isDistant: false,
          puffs: buildCumulusPuffs(14 + (i % 5), bw, bh),
          offscreen: null,
        };
      }),
      ...Array.from({ length: 2 }, (_, i) => ({
        x: 0.15 + i * 0.48,
        y: 0.16 + i * 0.11,
        baseWidth: 320 + i * 60,
        baseHeight: 90,
        speed: 0.000009,
        depth: 0.25,
        isCirrus: true,
        isDistant: false,
        puffs: [],
        offscreen: null,
      })),
    ];

    // Offscreen 60x60 moon canvas with clean destination-out crescent cutout
    const moonCanvas = document.createElement('canvas');

    const stars: StarSpec[] = Array.from({ length: 60 }, (_, i) => ({
      x: Math.random(),
      y: Math.random() * 0.72,
      r: 0.9 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      tint: i % 4 === 0 ? '#E0E7FF' : '#FFFFFF',
    }));

    const rainStreaks: RainStreak[] = Array.from({ length: 56 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 16 + Math.random() * 18,
      speed: 0.009 + Math.random() * 0.007,
      alpha: 0.22 + Math.random() * 0.25,
    }));

    const petals: PetalSpec[] = Array.from({ length: 34 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      vx: 0.00025 + Math.random() * 0.00035,
      vy: 0.00045 + Math.random() * 0.00045,
      size: 3.5 + Math.random() * 3.5,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.035,
      phase: Math.random() * Math.PI * 2,
      kind: i % 4 === 0 ? 'dust' : 'petal',
    }));

    const birds: BirdFlock = {
      active: false,
      x: -0.06,
      y: 0.3,
      vx: 0.00075,
      vy: -0.00012,
      count: 4,
      nextSpawnAt: performance.now() + 7000,
    };

    const contrail: ContrailState = {
      active: false,
      x0: 0.14,
      y0: 0.26,
      x1: 0.76,
      y1: 0.11,
      startedAt: 0,
      nextSpawnAt: performance.now() + 18000,
    };

    const ripples: ClickRipple[] = [];

    const bakeClouds = (shade: string, light: string) => {
      for (const c of clouds) {
        c.offscreen = bakeCloudBitmap(c, shade, light, dpr);
      }
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Bake crescent moon once into 60x60 offscreen bitmap
      moonCanvas.width = Math.floor(60 * dpr);
      moonCanvas.height = Math.floor(60 * dpr);
      const mctx = moonCanvas.getContext('2d');
      if (mctx) {
        mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        mctx.clearRect(0, 0, 60, 60);
        mctx.fillStyle = '#F8FAFC';
        mctx.beginPath();
        mctx.arc(30, 30, 18, 0, Math.PI * 2);
        mctx.fill();
        mctx.globalCompositeOperation = 'destination-out';
        mctx.fillStyle = '#000000';
        mctx.beginPath();
        mctx.arc(37, 25, 15, 0, Math.PI * 2);
        mctx.fill();
        mctx.globalCompositeOperation = 'source-over';
      }

      const sky = interpolateSky(displayHour);
      bakeClouds(sky.cloudShade, sky.cloudLight);
      lastBakedHour = displayHour;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (width > 0 && height > 0) {
        normX = (e.clientX / width - 0.5) * 2;
        normY = (e.clientY / height - 0.5) * 2;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          'a, button, input, textarea, select, [role="button"], [role="dialog"], pre, code'
        )
      ) {
        return;
      }
      const w = weatherRef.current;
      ripples.push({
        x: e.clientX,
        y: e.clientY,
        createdAt: performance.now(),
        duration: w === 'rain' ? 1200 : 950,
        maxRadius: w === 'rain' ? 96 : 82,
        weather: w,
      });
      if (ripples.length > 14) ripples.shift();
      playSkyRipple(w, soundRef.current);
    };

    const drawFrame = (now: number) => {
      const t = now / 1000;
      const reduced = Boolean(prefersReducedMotion);
      const w = weatherRef.current;

      // Smoothly ease displayHour toward targetHour across shortest midnight path
      const targetH = targetHourRef.current;
      let diff = targetH - displayHour;
      if (diff > 12) diff -= 24;
      if (diff < -12) diff += 24;
      if (reduced || Math.abs(diff) < 0.003) {
        displayHour = targetH;
      } else {
        displayHour = wrapHour(displayHour + diff * 0.14);
      }

      const sky = interpolateSky(displayHour);
      if (Math.abs(displayHour - lastBakedHour) > 0.05) {
        bakeClouds(sky.cloudShade, sky.cloudLight);
        lastBakedHour = displayHour;
      }

      smoothNormX += (normX - smoothNormX) * 0.05;
      smoothNormY += (normY - smoothNormY) * 0.05;

      // 1. 3-Stop Continuous Linear Sky Gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, sky.top);
      skyGrad.addColorStop(0.55, sky.mid);
      skyGrad.addColorStop(1, sky.horizon);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Stars (fade smoothly during dawn/dusk transitions)
      if (sky.starAlpha > 0.01) {
        const starLimit = isNarrow() ? 32 : stars.length;
        ctx.save();
        for (let i = 0; i < starLimit; i++) {
          const s = stars[i];
          const twinkle = reduced ? 0.85 : 0.55 + 0.45 * Math.sin(t * 1.9 + s.phase);
          ctx.globalAlpha = sky.starAlpha * twinkle;
          ctx.fillStyle = s.tint;
          ctx.beginPath();
          ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 3. Sun + Shinkai Lens Flare OR Crescent Moon
      const celestial = sunPosition(displayHour);
      if (celestial.visible) {
        const cx = celestial.x * width + smoothNormX * 8;
        const cy = celestial.y * height + smoothNormY * 6;

        if (celestial.kind === 'sun') {
          const halo = ctx.createRadialGradient(cx, cy, 18, cx, cy, 170);
          halo.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
          halo.addColorStop(0.24, sky.sunGlow);
          halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.save();
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(cx, cy, 170, 0, Math.PI * 2);
          ctx.fill();

          // White core r=26
          ctx.globalAlpha = 0.98;
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(cx, cy, 26, 0, Math.PI * 2);
          ctx.fill();

          // 3 Shinkai Lens Flares along axis toward viewport center
          const centerX = width * 0.5;
          const centerY = height * 0.5;
          const flareSpecs = [
            { factor: 0.42, r: 14, alpha: 0.14 },
            { factor: 0.78, r: 28, alpha: 0.08 },
            { factor: 1.24, r: 9, alpha: 0.12 },
          ];
          for (const f of flareSpecs) {
            const fx = cx + (centerX - cx) * f.factor;
            const fy = cy + (centerY - cy) * f.factor;
            ctx.globalAlpha = f.alpha;
            ctx.fillStyle = sky.sunGlow;
            ctx.beginPath();
            ctx.arc(fx, fy, f.r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else {
          // Moon halo + clean destination-out offscreen crescent
          ctx.save();
          const moonHalo = ctx.createRadialGradient(cx, cy, 10, cx, cy, 85);
          moonHalo.addColorStop(0, 'rgba(255, 255, 255, 0.48)');
          moonHalo.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = moonHalo;
          ctx.beginPath();
          ctx.arc(cx, cy, 85, 0, Math.PI * 2);
          ctx.fill();

          ctx.drawImage(moonCanvas, cx - 30, cy - 30, 60, 60);
          ctx.restore();
        }
      }

      // 4. Contrail (every 25-40s in upper sky)
      if (!reduced && !isNarrow()) {
        if (!contrail.active && now >= contrail.nextSpawnAt) {
          contrail.active = true;
          contrail.startedAt = now;
          const leftToRight = Math.random() > 0.4;
          contrail.x0 = leftToRight ? 0.08 : 0.92;
          contrail.x1 = leftToRight ? 0.78 : 0.22;
          contrail.y0 = 0.22 + Math.random() * 0.12;
          contrail.y1 = 0.09 + Math.random() * 0.1;
        }
        if (contrail.active) {
          const elapsed = (now - contrail.startedAt) / 1000;
          if (elapsed > 11) {
            contrail.active = false;
            contrail.nextSpawnAt = now + 25000 + Math.random() * 15000;
          } else {
            const drawFrac = Math.min(elapsed / 6, 1);
            const alphaFade = elapsed <= 6 ? 0.52 : Math.max(0, 0.52 * (1 - (elapsed - 6) / 5));
            const sx = contrail.x0 * width;
            const sy = contrail.y0 * height;
            const ex = (contrail.x0 + (contrail.x1 - contrail.x0) * drawFrac) * width;
            const ey = (contrail.y0 + (contrail.y1 - contrail.y0) * drawFrac) * height;
            ctx.save();
            ctx.globalAlpha = alphaFade;
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(ex, ey);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // 5. Baked Offscreen Cumulus + Cirrus Clouds (lower 40% concentration)
      const cloudLimit = isNarrow() ? 5 : clouds.length;
      for (let i = 0; i < cloudLimit; i++) {
        const c = clouds[i];
        if (!reduced) {
          c.x += c.speed;
          if (c.x > 1.24) c.x = -0.24;
        }
        if (!c.offscreen) continue;
        const drawW = c.offscreen.width / dpr;
        const drawH = c.offscreen.height / dpr;
        const px = c.x * width + smoothNormX * 22 * c.depth - drawW / 2;
        const py = c.y * height + smoothNormY * 12 * c.depth - drawH / 2;
        if (c.isDistant) {
          ctx.save();
          ctx.globalAlpha = 0.55;
          ctx.drawImage(c.offscreen, px, py, drawW, drawH);
          ctx.restore();
        } else {
          ctx.drawImage(c.offscreen, px, py, drawW, drawH);
        }
      }

      // 6. Weather Layer (Clear birds / Rain streaks / Petals)
      if (w === 'clear' && !reduced && !isNarrow()) {
        if (!birds.active && now >= birds.nextSpawnAt) {
          birds.active = true;
          birds.x = -0.05;
          birds.y = 0.24 + Math.random() * 0.22;
          birds.count = 3 + Math.floor(Math.random() * 3);
        }
        if (birds.active) {
          birds.x += birds.vx;
          birds.y += birds.vy;
          ctx.save();
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.42)';
          ctx.lineWidth = 1.4;
          ctx.lineCap = 'round';
          for (let b = 0; b < birds.count; b++) {
            const bx = (birds.x - b * 0.018) * width;
            const by = (birds.y + (b % 2 === 0 ? -1 : 1) * b * 0.008) * height;
            const wing = Math.sin(t * 7 + b) * 3;
            ctx.beginPath();
            ctx.moveTo(bx - 6, by - wing);
            ctx.quadraticCurveTo(bx - 2, by - 4, bx, by);
            ctx.quadraticCurveTo(bx + 2, by - 4, bx + 6, by - wing);
            ctx.stroke();
          }
          ctx.restore();
          if (birds.x > 1.1) {
            birds.active = false;
            birds.nextSpawnAt = now + 18000 + Math.random() * 14000;
          }
        }
      } else if (w === 'rain' && !reduced) {
        const streakLimit = isNarrow() ? 30 : rainStreaks.length;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 1.25;
        ctx.lineCap = 'round';
        for (let i = 0; i < streakLimit; i++) {
          const r = rainStreaks[i];
          r.y += r.speed;
          r.x -= r.speed * 0.22;
          if (r.y > 1.05) {
            r.y = -0.05;
            r.x = Math.random() * 1.18;
          }
          if (r.x < -0.1) r.x = 1.1;
          const rx = r.x * width;
          const ry = r.y * height;
          ctx.globalAlpha = r.alpha;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - r.len * 0.22, ry + r.len);
          ctx.stroke();
        }
        ctx.restore();
      } else if (w === 'petals' && !reduced) {
        const petalLimit = isNarrow() ? 18 : petals.length;
        for (let i = 0; i < petalLimit; i++) {
          const p = petals[i];
          p.x += p.vx + Math.sin(t * 1.5 + p.phase) * 0.00018;
          p.y += p.vy;
          p.rot += p.vRot;
          if (p.y > 1.06) {
            p.y = -0.04;
            p.x = Math.random();
          }
          if (p.x > 1.06) p.x = -0.04;
          const px = p.x * width;
          const py = p.y * height;
          ctx.save();
          ctx.translate(px, py);
          if (p.kind === 'petal') {
            ctx.rotate(p.rot);
            ctx.fillStyle = i % 2 === 0 ? '#FBCFE8' : '#FFFFFF';
            ctx.globalAlpha = 0.78;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size * 1.15, p.size * 0.58, 0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = '#FDE68A';
            ctx.globalAlpha = 0.65;
            ctx.beginPath();
            ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // 7. Click Ripples on Open Sky
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        const progress = (now - rp.createdAt) / rp.duration;
        if (progress >= 1) {
          ripples.splice(i, 1);
          continue;
        }
        const ease = 1 - Math.pow(1 - progress, 3);
        const fade = (1 - progress) * 0.85;
        const rings = rp.weather === 'rain' ? 3 : 2;

        ctx.save();
        for (let k = 0; k < rings; k++) {
          const rad = rp.maxRadius * Math.max(0.05, ease - k * 0.16);
          ctx.globalAlpha = fade * (1 - k * 0.25);
          ctx.strokeStyle =
            rp.weather === 'petals'
              ? 'rgba(244, 114, 182, 0.72)'
              : 'rgba(255, 255, 255, 0.82)';
          ctx.lineWidth = 1.6 - k * 0.35;
          ctx.beginPath();
          if (rp.weather === 'rain') {
            ctx.ellipse(rp.x, rp.y, rad, rad * 0.36, 0, 0, Math.PI * 2);
          } else {
            ctx.arc(rp.x, rp.y, rad, 0, Math.PI * 2);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      if (!document.hidden) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(rafId);
      } else {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    rafId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [prefersReducedMotion]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      {/* Subtle Blue Archive style dot-matrix overlay above sky */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: 'radial-gradient(rgba(15, 23, 42, 0.06) 1px, transparent 1px)',
          backgroundSize: '26px 26px',
        }}
      />
    </div>
  );
}
