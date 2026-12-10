import { useEffect, useState } from 'react';

const FLAP_CHARSET = '0123456789:/ABCDEFGHJKLMNPRSTUVWXYZ';
const LATIN_RE = /^[0-9A-Za-z:/.\-+★ ]$/;

interface SplitFlapProps {
  /** 目标文字：每个字符占一格翻牌 */
  text: string;
  /** 是否开始翻动（通常是进入视口后） */
  active: boolean;
  /** 起翻延迟（毫秒），用来逐行 / 逐列错开 */
  delayMs?: number;
  /** 每格翻动步数，越大翻得越久 */
  steps?: number;
  reduced?: boolean;
  className?: string;
}

/**
 * Solari 翻牌字格：拉丁字母和数字先随机翻几格再停在目标字符；
 * 中日文没法逐字母翻，直接整格翻入。白底深字，不做 LED 黑屏。
 */
export function SplitFlap({
  text,
  active,
  delayMs = 0,
  steps = 5,
  reduced = false,
  className = '',
}: SplitFlapProps) {
  const chars = Array.from(text);
  const [tick, setTick] = useState(reduced ? Number.POSITIVE_INFINITY : -1);

  useEffect(() => {
    if (reduced) {
      setTick(Number.POSITIVE_INFINITY);
      return undefined;
    }
    if (!active) return undefined;
    let frame = 0;
    let interval: number | undefined;
    const total = steps + chars.length + 1;
    const start = window.setTimeout(() => {
      interval = window.setInterval(() => {
        frame += 1;
        setTick(frame);
        if (frame >= total && interval !== undefined) window.clearInterval(interval);
      }, 55);
    }, delayMs);
    return () => {
      window.clearTimeout(start);
      if (interval !== undefined) window.clearInterval(interval);
    };
  }, [active, reduced, delayMs, steps, text]);

  return (
    <span className={`inline-flex gap-[2px] ${className}`} aria-label={text} role="text">
      {chars.map((ch, idx) => {
        // 每一列比前一列晚一步停下，形成从左到右的翻牌波
        const settleAt = steps + idx;
        const settled = tick >= settleAt;
        const started = tick >= idx;
        let shown = ch;
        if (!settled) {
          shown = started && LATIN_RE.test(ch)
            ? FLAP_CHARSET[(tick * 7 + idx * 13) % FLAP_CHARSET.length]
            : ' ';
        }
        return (
          <span
            key={`${idx}-${settled ? 's' : tick}`}
            aria-hidden="true"
            className={`split-flap-cell ${settled && !reduced ? 'split-flap-cell--flip' : ''}`}
          >
            {shown === ' ' ? '\u00a0' : shown}
          </span>
        );
      })}
    </span>
  );
}
