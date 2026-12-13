import type { NoteItem } from '@viikly/shared';
import { useReducedMotion } from 'framer-motion';
import { Scissors } from 'lucide-react';
import { type PointerEvent, useMemo, useRef, useState } from 'react';
import { ticketData } from '../../lib/noteTicket';

/**
 * 文章底部的硬券（#35）：与分享出去的 og:image 同款票面。
 * 悬停时轻微倾斜；点「剪票」在存根上打一个缺口，并复制这篇手记的链接。
 */
export function NoteTicket({ note }: { note: NoteItem }) {
  const t = useMemo(
    () => ticketData(note, typeof window !== 'undefined' ? window.location.origin : undefined),
    [note]
  );
  const reduced = useReducedMotion();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [punched, setPunched] = useState(false);
  const [copied, setCopied] = useState<boolean | null>(null);
  const p = t.palette;

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (reduced || e.pointerType !== 'mouse' || !cardRef.current) return;
    const r = cardRef.current.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width - 0.5;
    const ny = (e.clientY - r.top) / r.height - 0.5;
    setTilt({ x: -ny * 7, y: nx * 9 });
  };

  const punch = async () => {
    setPunched(true);
    try {
      await navigator.clipboard.writeText(t.url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section aria-label="这篇手记的车票" className="my-6 [perspective:900px]">
      <div
        ref={cardRef}
        onPointerMove={onMove}
        onPointerLeave={() => setTilt({ x: 0, y: 0 })}
        style={{
          transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
          transition: 'transform 160ms ease-out',
          background: `linear-gradient(135deg, ${p.sky}, ${p.soft})`,
        }}
        className="rounded-2xl p-3 shadow-sm"
      >
        <div
          className="relative flex overflow-hidden rounded-xl bg-[#FBF8F0] shadow-md"
          style={{
            // 左右打孔缺口
            WebkitMaskImage:
              'radial-gradient(circle at 0 50%, transparent 11px, #000 11.5px), radial-gradient(circle at 100% 50%, transparent 11px, #000 11.5px)',
            WebkitMaskComposite: 'source-in',
            maskImage:
              'radial-gradient(circle at 0 50%, transparent 11px, #000 11.5px), radial-gradient(circle at 100% 50%, transparent 11px, #000 11.5px)',
            maskComposite: 'intersect',
          }}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between px-4 py-2 text-white" style={{ backgroundColor: p.main }}>
              <span className="font-editorial text-sm font-bold">
                晴空線 <span className="font-mono-tech ml-1 text-[10px] font-semibold opacity-90">SEIKŪ LINE</span>
              </span>
              <span className="font-mono-tech text-xs font-bold">{t.serial}</span>
            </div>
            <div className="px-4 pt-3 pb-3">
              <p className="text-[11px] font-semibold text-slate-600">VK00 晴空線 始发</p>
              <p className="mt-1 flex items-start gap-2">
                <span className="text-lg font-bold leading-snug" style={{ color: p.main }}>
                  →
                </span>
                <span className="font-editorial line-clamp-2 text-base font-bold leading-snug text-slate-900 sm:text-lg">
                  《{t.title}》
                </span>
              </p>
              <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-slate-900/10 pt-2 text-[11px]">
                {(
                  [
                    ['发行', t.issued],
                    ['乘车时长', `約 ${t.rideMinutes} 分`],
                    ['经由', t.via.length ? t.via.join('・') : '直通'],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-slate-500">{k}</dt>
                    <dd className="font-semibold text-slate-800">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {/* 存根 */}
          <div className="relative flex w-24 shrink-0 flex-col items-center justify-center gap-1 border-l-2 border-dotted border-slate-400/60 px-2 py-3 sm:w-28">
            <span className="font-editorial text-4xl font-bold leading-none" style={{ color: p.main }}>
              {p.kanji}
            </span>
            <span className="text-[10px] font-semibold text-slate-700">{p.label} · 片道</span>
            <button
              type="button"
              onClick={() => void punch()}
              className="mt-1.5 inline-flex items-center gap-1 rounded-full border bg-white px-2 py-0.5 text-[10px] font-semibold transition-colors hover:bg-slate-50"
              style={{ borderColor: p.main, color: p.main }}
            >
              <Scissors className="h-3 w-3" />
              {punched ? '已剪票' : '剪票'}
            </button>
            {/* 剪票缺口 */}
            <span
              aria-hidden="true"
              className="absolute top-2 right-2 h-3.5 w-3.5 rounded-sm transition-transform duration-200"
              style={{
                transform: punched ? 'scale(1)' : 'scale(0)',
                background: `linear-gradient(135deg, ${p.sky}, ${p.soft})`,
                boxShadow: 'inset 0 1px 2px rgba(15,23,42,0.25)',
              }}
            />
          </div>
        </div>
      </div>
      <p aria-live="polite" className="mt-1.5 h-4 text-center text-[11px] text-slate-500">
        {copied === true ? '车票链接已复制，可以分享给同行的人了' : copied === false ? `链接：${t.url}` : ''}
      </p>
    </section>
  );
}
