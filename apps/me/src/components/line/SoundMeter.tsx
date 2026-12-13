import { useReducedMotion } from 'framer-motion';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { readMeter } from '../../lib/soundBus';

interface SoundMeterProps {
  /** 段数：喇叭按钮里 5 段，面板里 24 段 */
  bars: number;
  /** 声音开着时才去读频谱 */
  active: boolean;
  className?: string;
  /** 每根竖条的类名（宽度、圆角、颜色） */
  barClassName?: string;
  /** 没在放音乐 / 减弱动效时显示的内容（例如喇叭图标）；不给则显示静止的矮竖条 */
  idle?: ReactNode;
}

/**
 * 随背景音乐律动的信号灯频谱（#112）。
 * requestAnimationFrame 里直接改 transform，不走 React 渲染；页面隐藏时浏览器会自动停 rAF。
 */
export function SoundMeter({ bars, active, className, barClassName, idle }: SoundMeterProps) {
  const reduced = useReducedMotion();
  const refs = useRef<Array<HTMLSpanElement | null>>([]);
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (!active || reduced) {
      setLive(false);
      return undefined;
    }
    const levels = new Float32Array(bars);
    const shown = new Float32Array(bars);
    let raf = 0;
    let wasLive = false;
    const frame = () => {
      const ok = readMeter(levels);
      if (ok !== wasLive) {
        wasLive = ok;
        setLive(ok);
      }
      if (ok) {
        for (let i = 0; i < bars; i++) {
          // 上升快、回落慢，像信号灯的余晖
          const target = levels[i];
          shown[i] = target > shown[i] ? target : shown[i] * 0.86 + target * 0.14;
          const el = refs.current[i];
          if (el) el.style.transform = `scaleY(${(0.14 + shown[i] * 0.86).toFixed(3)})`;
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [active, reduced, bars]);

  if (!live && idle) return <>{idle}</>;

  return (
    <span aria-hidden="true" className={`inline-flex items-end ${className ?? ''}`}>
      {Array.from({ length: bars }, (_, i) => (
        <span
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          className={`block h-full origin-bottom ${barClassName ?? ''}`}
          style={{ transform: 'scaleY(0.14)', transition: live ? undefined : 'transform 0.4s ease-out' }}
        />
      ))}
    </span>
  );
}
