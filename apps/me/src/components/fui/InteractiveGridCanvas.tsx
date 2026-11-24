import { useEffect, useRef } from 'react';

interface PulseRing {
  x: number;
  y: number;
  startTs: number;
}

export function InteractiveGridCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isFinePointer = window.matchMedia('(pointer: fine)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;

    let targetX = -9999;
    let targetY = -9999;
    let pointerX = -9999;
    let pointerY = -9999;
    let pointerActive = 0;

    const pulses: PulseRing[] = [];
    const GRID_STEP = 28;
    const INFLUENCE_RADIUS = 165;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawStaticGrid = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
      for (let x = GRID_STEP * 0.5; x < width; x += GRID_STEP) {
        for (let y = GRID_STEP * 0.5; y < height; y += GRID_STEP) {
          ctx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
        }
      }
    };

    const renderFrame = (now: number) => {
      ctx.clearRect(0, 0, width, height);

      if (pointerX < -500 && targetX > -500) {
        pointerX = targetX;
        pointerY = targetY;
      } else {
        pointerX += (targetX - pointerX) * 0.16;
        pointerY += (targetY - pointerY) * 0.16;
      }
      pointerActive *= 0.992;

      // Subtle architectural major grid lines every 4 steps
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.34)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = GRID_STEP * 0.5; x < width; x += GRID_STEP * 4) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = GRID_STEP * 0.5; y < height; y += GRID_STEP * 4) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // Interactive dot matrix
      const rSq = INFLUENCE_RADIUS * INFLUENCE_RADIUS;
      for (let x = GRID_STEP * 0.5; x < width; x += GRID_STEP) {
        for (let y = GRID_STEP * 0.5; y < height; y += GRID_STEP) {
          let glow = 0;

          if (isFinePointer && pointerActive > 0.02) {
            const dx = x - pointerX;
            const dy = y - pointerY;
            const d2 = dx * dx + dy * dy;
            if (d2 < rSq) {
              const t = 1 - Math.sqrt(d2) / INFLUENCE_RADIUS;
              glow = Math.max(glow, t * t * pointerActive);
            }
          }

          for (let i = pulses.length - 1; i >= 0; i--) {
            const p = pulses[i];
            const age = (now - p.startTs) / 1000;
            if (age > 1.2) {
              pulses.splice(i, 1);
              continue;
            }
            const ringR = age * 260;
            const dist = Math.hypot(x - p.x, y - p.y);
            const band = Math.exp(-Math.pow((dist - ringR) / 38, 2));
            glow = Math.max(glow, band * (1 - age / 1.2));
          }

          if (glow > 0.02) {
            const radius = 1.1 + glow * 2.1;
            ctx.fillStyle = `rgba(14, 165, 233, ${0.26 + glow * 0.68})`;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = 'rgba(148, 163, 184, 0.34)';
            ctx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
          }
        }
      }

      // Snapped subtle crosshair targeting lines near active cursor
      if (isFinePointer && pointerActive > 0.06 && pointerX > 0) {
        const snapX =
          Math.round((pointerX - GRID_STEP * 0.5) / GRID_STEP) * GRID_STEP + GRID_STEP * 0.5;
        const snapY =
          Math.round((pointerY - GRID_STEP * 0.5) / GRID_STEP) * GRID_STEP + GRID_STEP * 0.5;

        ctx.strokeStyle = `rgba(14, 165, 233, ${0.14 * pointerActive})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(snapX - 42, snapY);
        ctx.lineTo(snapX + 42, snapY);
        ctx.moveTo(snapX, snapY - 42);
        ctx.lineTo(snapX, snapY + 42);
        ctx.stroke();

        ctx.strokeStyle = `rgba(14, 165, 233, ${0.32 * pointerActive})`;
        ctx.strokeRect(snapX - 4, snapY - 4, 8, 8);
      }

      if (!prefersReducedMotion && !document.hidden) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      pointerActive = 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      pointerActive = 1;
      pulses.push({ x: e.clientX, y: e.clientY, startTs: performance.now() });
    };

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(rafId);
      } else if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    resize();
    window.addEventListener('resize', resize);

    if (prefersReducedMotion) {
      drawStaticGrid();
    } else {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerdown', onPointerDown, { passive: true });
      document.addEventListener('visibilitychange', onVisibility);
      rafId = requestAnimationFrame(renderFrame);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full"
    />
  );
}
