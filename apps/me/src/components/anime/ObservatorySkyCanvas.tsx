import { useReducedMotion } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { playSkyRipple } from '../../lib/observatoryAudio';
import type { ObservatorySkyMode } from '../../lib/skyTheme';

interface ObservatorySkyCanvasProps {
  skyMode: ObservatorySkyMode;
  soundEnabled: boolean;
}

interface CloudPuff {
  x: number;
  y: number;
  rx: number;
  ry: number;
  speed: number;
  depth: number;
  alpha: number;
}

interface SkyMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  kind: 'diamond' | 'orb' | 'note';
}

interface RainStreak {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
}

interface ClickRipple {
  x: number;
  y: number;
  createdAt: number;
  duration: number;
  maxRadius: number;
  mode: ObservatorySkyMode;
}

interface PaperPlane {
  x: number;
  y: number;
  vx: number;
  vy: number;
  active: boolean;
  nextSpawnAt: number;
}

const SKY_BACKDROP_GRADIENT: Record<ObservatorySkyMode, string> = {
  dawn: 'linear-gradient(155deg, #e0e7ff 0%, #eff6ff 38%, #f5f3ff 74%, #fae8ff 100%)',
  clear: 'linear-gradient(160deg, #bae6fd 0%, #e0f2fe 36%, #f0f9ff 72%, #f8fafc 100%)',
  sunset: 'linear-gradient(155deg, #fed7aa 0%, #fef3c7 36%, #fce7f3 74%, #eef2ff 100%)',
  rain: 'linear-gradient(160deg, #cffafe 0%, #e0f2fe 42%, #ecfeff 78%, #f1f5f9 100%)',
  afterschool: 'linear-gradient(150deg, #fde68a 0%, #fef9c3 30%, #e0f2fe 74%, #f8fafc 100%)',
};

const SKY_RAY_STYLE: Record<ObservatorySkyMode, { primary: string; secondary: string }> = {
  dawn: {
    primary: 'linear-gradient(145deg, rgba(165, 180, 252, 0.42) 0%, rgba(224, 231, 255, 0.16) 62%, transparent 100%)',
    secondary: 'radial-gradient(circle at 18% 22%, rgba(216, 180, 254, 0.34), transparent 55%)',
  },
  clear: {
    primary: 'linear-gradient(145deg, rgba(125, 211, 252, 0.44) 0%, rgba(224, 242, 254, 0.18) 62%, transparent 100%)',
    secondary: 'radial-gradient(circle at 82% 16%, rgba(254, 240, 138, 0.38), transparent 48%)',
  },
  sunset: {
    primary: 'linear-gradient(142deg, rgba(253, 186, 116, 0.42) 0%, rgba(254, 215, 170, 0.16) 62%, transparent 100%)',
    secondary: 'radial-gradient(circle at 78% 18%, rgba(251, 146, 60, 0.32), transparent 52%)',
  },
  rain: {
    primary: 'linear-gradient(155deg, rgba(103, 232, 249, 0.36) 0%, rgba(186, 230, 253, 0.16) 62%, transparent 100%)',
    secondary: 'radial-gradient(circle at 24% 20%, rgba(56, 189, 248, 0.24), transparent 52%)',
  },
  afterschool: {
    primary: 'linear-gradient(135deg, rgba(251, 191, 36, 0.38) 0%, rgba(254, 243, 199, 0.2) 56%, transparent 100%)',
    secondary: 'radial-gradient(circle at 85% 15%, rgba(245, 158, 11, 0.35), transparent 50%)',
  },
};

const MOTE_COLOR: Record<ObservatorySkyMode, { fill: string; glow: string; ripple: string }> = {
  dawn: { fill: '#818cf8', glow: 'rgba(129, 140, 248, 0.42)', ripple: 'rgba(99, 102, 241, 0.55)' },
  clear: { fill: '#38bdf8', glow: 'rgba(14, 165, 233, 0.45)', ripple: 'rgba(14, 165, 233, 0.55)' },
  sunset: { fill: '#fb923c', glow: 'rgba(249, 115, 22, 0.42)', ripple: 'rgba(245, 158, 11, 0.55)' },
  rain: { fill: '#22d3ee', glow: 'rgba(6, 182, 212, 0.45)', ripple: 'rgba(6, 182, 212, 0.62)' },
  afterschool: { fill: '#f59e0b', glow: 'rgba(245, 158, 11, 0.45)', ripple: 'rgba(217, 119, 6, 0.56)' },
};

export function ObservatorySkyCanvas({ skyMode, soundEnabled }: ObservatorySkyCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef<ObservatorySkyMode>(skyMode);
  const soundRef = useRef<boolean>(soundEnabled);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    modeRef.current = skyMode;
  }, [skyMode]);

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
    let pointerX = -9999;
    let pointerY = -9999;
    let normX = 0;
    let normY = 0;
    let smoothNormX = 0;
    let smoothNormY = 0;

    const isNarrow = () => width < 768;

    const clouds: CloudPuff[] = Array.from({ length: 7 }, (_, i) => ({
      x: (i / 7) * 1.2 - 0.1,
      y: 0.1 + (i % 4) * 0.18 + Math.random() * 0.06,
      rx: 150 + (i % 3) * 75,
      ry: 58 + (i % 2) * 26,
      speed: 0.000018 + (i % 3) * 0.000009,
      depth: 0.4 + (i % 3) * 0.35,
      alpha: 0.48 + (i % 2) * 0.18,
    }));

    const motes: SkyMote[] = Array.from({ length: 34 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.00016,
      vy: -0.00012 - Math.random() * 0.00018,
      size: 2.2 + Math.random() * 3.4,
      alpha: 0.24 + Math.random() * 0.36,
      phase: Math.random() * Math.PI * 2,
      kind: i % 7 === 0 ? 'note' : i % 3 === 0 ? 'diamond' : 'orb',
    }));

    const rainStreaks: RainStreak[] = Array.from({ length: 56 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 16 + Math.random() * 20,
      speed: 0.009 + Math.random() * 0.007,
      alpha: 0.24 + Math.random() * 0.28,
    }));

    const ripples: ClickRipple[] = [];
    const plane: PaperPlane = {
      x: -0.08,
      y: 0.22,
      vx: 0.0009,
      vy: -0.00015,
      active: false,
      nextSpawnAt: performance.now() + 4500,
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerX = e.clientX;
      pointerY = e.clientY;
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
      const mode = modeRef.current;
      ripples.push({
        x: e.clientX,
        y: e.clientY,
        createdAt: performance.now(),
        duration: mode === 'rain' ? 1250 : 980,
        maxRadius: mode === 'rain' ? 115 : 88,
        mode,
      });
      if (ripples.length > 14) ripples.shift();
      playSkyRipple(mode, soundRef.current);
    };

    const drawFrame = (now: number) => {
      const t = now / 1000;
      const mode = modeRef.current;
      const palette = MOTE_COLOR[mode];
      const reduced = Boolean(prefersReducedMotion);

      ctx.clearRect(0, 0, width, height);
      smoothNormX += (normX - smoothNormX) * 0.05;
      smoothNormY += (normY - smoothNormY) * 0.05;

      // 1. Volumetric Drifting Daylight Clouds
      const cloudLimit = isNarrow() ? 4 : clouds.length;
      for (let i = 0; i < cloudLimit; i++) {
        const c = clouds[i];
        if (!reduced) {
          c.x += c.speed;
          if (c.x > 1.25) c.x = -0.25;
        }
        const cx = c.x * width + smoothNormX * 18 * c.depth;
        const cy = c.y * height + smoothNormY * 10 * c.depth;

        const cloudGrad = ctx.createRadialGradient(cx, cy, c.rx * 0.1, cx, cy, c.rx);
        if (mode === 'sunset') {
          cloudGrad.addColorStop(0, `rgba(255, 250, 240, ${c.alpha})`);
          cloudGrad.addColorStop(0.6, `rgba(254, 215, 170, ${c.alpha * 0.45})`);
          cloudGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        } else if (mode === 'afterschool') {
          cloudGrad.addColorStop(0, `rgba(255, 252, 235, ${c.alpha})`);
          cloudGrad.addColorStop(0.65, `rgba(254, 243, 199, ${c.alpha * 0.4})`);
          cloudGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        } else {
          cloudGrad.addColorStop(0, `rgba(255, 255, 255, ${c.alpha})`);
          cloudGrad.addColorStop(0.65, `rgba(240, 249, 255, ${c.alpha * 0.42})`);
          cloudGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        }

        ctx.save();
        ctx.fillStyle = cloudGrad;
        ctx.beginPath();
        ctx.ellipse(cx, cy, c.rx, c.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 2. Mode-Specific Rain Streaks (After Rain mode)
      if (mode === 'rain' && !reduced) {
        const streakLimit = isNarrow() ? 30 : rainStreaks.length;
        ctx.save();
        ctx.strokeStyle = 'rgba(14, 116, 144, 0.24)';
        ctx.lineWidth = 1.15;
        ctx.lineCap = 'round';
        for (let i = 0; i < streakLimit; i++) {
          const r = rainStreaks[i];
          r.y += r.speed;
          r.x -= r.speed * 0.22;
          if (r.y > 1.05) {
            r.y = -0.05;
            r.x = Math.random() * 1.15;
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
      }

      // 3. Luminous Atmospheric Motes (Diamonds / Bokeh / After-school Music Notes)
      const moteLimit = isNarrow() ? 18 : motes.length;
      for (let i = 0; i < moteLimit; i++) {
        const m = motes[i];
        if (!reduced) {
          m.x += m.vx;
          m.y += m.vy;
          if (m.y < -0.05) m.y = 1.05;
          if (m.x < -0.05) m.x = 1.05;
          if (m.x > 1.05) m.x = -0.05;
        }

        let px = m.x * width;
        let py = m.y * height;

        const dx = px - pointerX;
        const dy = py - pointerY;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < 145) {
          const push = (1 - dist / 145) * 18;
          px += (dx / dist) * push;
          py += (dy / dist) * push;
        }

        const twinkle = reduced ? 0.85 : 0.6 + 0.4 * Math.sin(t * 1.7 + m.phase);
        ctx.save();
        ctx.globalAlpha = m.alpha * twinkle;

        if (mode === 'afterschool' && m.kind === 'note') {
          ctx.fillStyle = palette.fill;
          ctx.font = '600 13px sans-serif';
          ctx.fillText('♪', px, py);
        } else if (m.kind === 'diamond' || mode === 'dawn') {
          ctx.translate(px, py);
          ctx.rotate(t * 0.22 + m.phase);
          ctx.fillStyle = palette.fill;
          ctx.beginPath();
          ctx.moveTo(0, -m.size * 1.45);
          ctx.lineTo(m.size * 0.85, 0);
          ctx.lineTo(0, m.size * 1.45);
          ctx.lineTo(-m.size * 0.85, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          const grad = ctx.createRadialGradient(px, py, 0, px, py, m.size * 2.6);
          grad.addColorStop(0, palette.glow);
          grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.25)');
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, m.size * 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 4. Occasional Gliding Paper Plane in Clear Sky Mode (desktop only)
      if (mode === 'clear' && !reduced && !isNarrow()) {
        if (!plane.active && now >= plane.nextSpawnAt) {
          plane.active = true;
          plane.x = -0.06;
          plane.y = 0.18 + Math.random() * 0.24;
        }
        if (plane.active) {
          plane.x += plane.vx;
          plane.y += plane.vy + Math.sin(t * 2.4) * 0.00018;
          const ppx = plane.x * width;
          const ppy = plane.y * height;

          ctx.save();
          ctx.translate(ppx, ppy);
          ctx.rotate(-0.12);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
          ctx.strokeStyle = 'rgba(14, 165, 233, 0.45)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(14, 0);
          ctx.lineTo(-10, -6);
          ctx.lineTo(-5, 0);
          ctx.lineTo(-10, 5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          if (plane.x > 1.08) {
            plane.active = false;
            plane.nextSpawnAt = now + 14000 + Math.random() * 8000;
          }
        }
      }

      // 5. Interactive Click Ripples on Open Sky
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        const progress = (now - rp.createdAt) / rp.duration;
        if (progress >= 1) {
          ripples.splice(i, 1);
          continue;
        }
        const ease = 1 - Math.pow(1 - progress, 3);
        const fade = (1 - progress) * 0.85;
        const rPalette = MOTE_COLOR[rp.mode];
        const ringCount = rp.mode === 'rain' ? 3 : 2;

        ctx.save();
        for (let k = 0; k < ringCount; k++) {
          const ringRadius = rp.maxRadius * Math.max(0.05, ease - k * 0.16);
          ctx.globalAlpha = fade * (1 - k * 0.25);
          ctx.strokeStyle = rPalette.ripple;
          ctx.lineWidth = 1.6 - k * 0.35;
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, ringRadius, 0, Math.PI * 2);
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

  const rays = SKY_RAY_STYLE[skyMode];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden transition-colors duration-700"
      style={{ background: SKY_BACKDROP_GRADIENT[skyMode] }}
    >
      {/* Subtle architectural observatory dot matrix */}
      <div
        className="absolute inset-0 opacity-45"
        style={{
          backgroundImage: 'radial-gradient(rgba(15, 23, 42, 0.08) 1px, transparent 1px)',
          backgroundSize: '26px 26px',
        }}
      />

      {/* Skewed Tyndall Sky Beams */}
      <div
        className="absolute -top-28 -right-20 h-[620px] w-[62%] origin-top-right -skew-x-12 transition-all duration-700"
        style={{ background: rays.primary }}
      />
      <div
        className="absolute inset-0 transition-all duration-700"
        style={{ background: rays.secondary }}
      />

      {/* After-School slanted classroom sunbeam shafts */}
      {skyMode === 'afterschool' ? (
        <div
          className="absolute -top-20 right-[12%] h-[130vh] w-[420px] rotate-[24deg] opacity-65 transition-opacity duration-700"
          style={{
            background:
              'linear-gradient(180deg, rgba(254, 240, 138, 0.45) 0%, rgba(253, 224, 71, 0.14) 55%, transparent 100%)',
          }}
        />
      ) : null}

      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
