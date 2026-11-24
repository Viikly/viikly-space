import { useEffect, useState } from 'react';

interface ScrambleTextProps {
  phrases: string[];
  intervalMs?: number;
  className?: string;
}

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789//-_';

export function ScrambleText({
  phrases,
  intervalMs = 4500,
  className = '',
}: ScrambleTextProps) {
  const safeList = phrases.length > 0 ? phrases : ['FULL-STACK BUILDER'];
  const [index, setIndex] = useState(0);
  const [display, setDisplay] = useState(safeList[0]);

  useEffect(() => {
    setDisplay(safeList[index % safeList.length]);
  }, [safeList, index]);

  useEffect(() => {
    if (safeList.length <= 1) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const cycleTimer = window.setInterval(() => {
      const nextIdx = (index + 1) % safeList.length;
      const target = safeList[nextIdx];

      if (prefersReduced) {
        setIndex(nextIdx);
        setDisplay(target);
        return;
      }

      const start = performance.now();
      const duration = 340;
      let frameId = 0;

      const step = (now: number) => {
        const progress = Math.min(1, (now - start) / duration);
        const revealed = Math.floor(progress * target.length);
        let out = '';
        for (let i = 0; i < target.length; i++) {
          if (target[i] === ' ') {
            out += ' ';
          } else if (i < revealed) {
            out += target[i];
          } else {
            out += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
          }
        }
        setDisplay(out);
        if (progress < 1) {
          frameId = requestAnimationFrame(step);
        } else {
          setIndex(nextIdx);
          setDisplay(target);
        }
      };

      frameId = requestAnimationFrame(step);
      return () => cancelAnimationFrame(frameId);
    }, intervalMs);

    return () => window.clearInterval(cycleTimer);
  }, [index, intervalMs, safeList]);

  return <span className={className}>{display}</span>;
}
