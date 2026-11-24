import { useEffect, useRef } from 'react';

interface SparkleMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  diamond: boolean;
}

export function AmbientSkyBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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

    const motes: SparkleMote[] = Array.from({ length: 28 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.00018,
      vy: -0.00014 - Math.random() * 0.00022,
      size: 2.2 + Math.random() * 3.8,
      alpha: 0.22 + Math.random() * 0.35,
      phase: Math.random() * Math.PI * 2,
      diamond: i % 3 === 0,
    }));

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
    };

    const renderFrame = (now: number) => {
      const t = now / 1000;
      ctx.clearRect(0, 0, width, height);

      for (const m of motes) {
        m.x += m.vx;
        m.y += m.vy;
        if (m.y < -0.05) m.y = 1.05;
        if (m.x < -0.05) m.x = 1.05;
        if (m.x > 1.05) m.x = -0.05;

        let px = m.x * width;
        let py = m.y * height;

        const dx = px - pointerX;
        const dy = py - pointerY;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < 140) {
          const push = (1 - dist / 140) * 16;
          px += (dx / dist) * push;
          py += (dy / dist) * push;
        }

        const twinkle = 0.65 + 0.35 * Math.sin(t * 1.6 + m.phase);
        ctx.save();
        ctx.globalAlpha = m.alpha * twinkle;
        if (m.diamond) {
          ctx.translate(px, py);
          ctx.rotate(t * 0.25 + m.phase);
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.moveTo(0, -m.size * 1.4);
          ctx.lineTo(m.size * 0.85, 0);
          ctx.lineTo(0, m.size * 1.4);
          ctx.lineTo(-m.size * 0.85, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          const grad = ctx.createRadialGradient(px, py, 0, px, py, m.size * 2.4);
          grad.addColorStop(0, 'rgba(14, 165, 233, 0.45)');
          grad.addColorStop(0.55, 'rgba(186, 230, 253, 0.24)');
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, m.size * 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (!document.hidden) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(rafId);
      } else {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* Soft Blue Archive style daylight architectural skewed light bands */}
      <div
        className="absolute -top-24 -right-24 h-[520px] w-[58%] origin-top-right -skew-x-12 opacity-65"
        style={{
          background:
            'linear-gradient(155deg, rgba(224,242,254,0.85) 0%, rgba(240,249,255,0.4) 60%, transparent 100%)',
        }}
      />
      <div
        className="absolute top-[42%] -left-24 h-[440px] w-[42%] -skew-x-12 opacity-50"
        style={{
          background:
            'linear-gradient(135deg, rgba(186,230,253,0.45) 0%, rgba(244,248,252,0) 80%)',
        }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
