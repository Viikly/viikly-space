import { AnimatePresence, motion } from 'framer-motion';
import { Info } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { SiteComplianceConfig } from '@viikly/shared';
import { LINE } from '../../lib/lineConfig';
import { buildPortalReturnUrl } from '../../lib/skyClock';
import { SPRING_SNAPPY } from '../fui/MotionTokens';
import { StationBadge } from './StationBadge';

interface StationSignFooterProps {
  profileName: string;
  compliance: SiteComplianceConfig;
  hour: number;
}

export function StationSignFooter({
  profileName,
  compliance,
  hour,
}: StationSignFooterProps) {
  const year = new Date().getFullYear();
  const [colophonOpen, setColophonOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!colophonOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setColophonOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setColophonOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [colophonOpen]);

  return (
    <footer data-guide="出站口" className="relative z-20 mt-14 overflow-x-clip">
      {/* Centered JR-Inspired Station Nameplate */}
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="line-panel-wrap mx-auto max-w-4xl">
          <div className="line-panel overflow-hidden rounded-xl text-center">
            <div className="px-5 pt-5 pb-4 sm:px-8">
              <p className="text-[11px] font-medium tracking-[0.35em] text-slate-500">
                {LINE.kana}
              </p>

              <div className="mt-2 flex items-center justify-center gap-3.5">
                <StationBadge number="00" size="lg" />
                <p className="font-display text-[34px] leading-none font-extrabold tracking-tight text-slate-900 sm:text-[40px]">
                  {profileName}
                </p>
              </div>

              <p className="font-mono-tech mt-2 text-xs font-medium tracking-[0.2em] text-slate-500">
                {LINE.zh} · {LINE.en}
              </p>
            </div>

            {/* 10px Full-Width Line Color Strip */}
            <div aria-hidden="true" className="h-[2px] w-full bg-amber-300/90" />
            <div className="h-2.5 w-full" style={{ backgroundColor: LINE.color }} />

            {/* Previous / Next Station Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-5 py-3 text-xs font-semibold sm:px-8">
              <a
                href={buildPortalReturnUrl(hour)}
                className="inline-flex items-center gap-1.5 text-slate-700 transition-colors hover:text-sky-600"
              >
                <span>◀ viikly.com 主站</span>
              </a>

              <span className="font-mono-tech hidden text-[10px] tracking-[0.22em] text-slate-400 sm:inline">
                STATION SIGN · EKIMYŌHYŌ
              </span>

              {compliance.showOpenSourceLinks && compliance.openSourceUrl ? (
                <a
                  href={compliance.openSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-slate-700 transition-colors hover:text-sky-600"
                >
                  <span>GitHub ▶</span>
                </a>
              ) : (
                <span className="text-slate-500">终点 · 感谢乘车</span>
              )}
            </div>
          </div>
        </div>

        {/* Two Steel Support Pillars */}
        <div
          aria-hidden="true"
          className="mx-auto flex max-w-4xl justify-between px-12 sm:px-24"
        >
          {[0, 1].map((k) => (
            <span key={k} className="flex flex-col items-center">
              <span className="block h-9 w-2 rounded-b-[1px] bg-gradient-to-r from-slate-400 via-slate-200 to-slate-400" />
              <span className="block h-1 w-5 rounded-t-sm bg-slate-400" />
            </span>
          ))}
        </div>
      </div>

      {/* Full-Viewport-Width Concrete Platform + Yellow Tactile Strip */}
      <div className="w-full border-t border-white bg-[#E2E8F0]">
        <div className="h-[3px] w-full bg-white/95" />
        <div className="tactile-strip h-3.5 w-full" />
        <div className="bg-[#CBD5E1]/70 px-4 pt-3 pb-28 text-center md:pb-6">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-2 text-[11px] text-slate-600">
            <span>
              © {year} {compliance.copyrightOwner} · 本列车开往晴空 · Cloudflare Edge
            </span>

            <div ref={popoverRef} className="relative inline-flex items-center">
              <button
                type="button"
                onClick={() => setColophonOpen((prev) => !prev)}
                aria-expanded={colophonOpen}
                aria-label="查看车站制作说明"
                className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-slate-300 bg-white/90 text-slate-500 transition-colors hover:border-sky-400 hover:text-sky-700"
              >
                <Info className="h-3 w-3" />
              </button>

              <AnimatePresence>
                {colophonOpen ? (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={SPRING_SNAPPY}
                    className="line-panel-wrap absolute right-0 bottom-8 z-40"
                  >
                    <div className="line-panel w-64 rounded-xl p-3.5 text-left text-[11px] leading-relaxed text-slate-600">
                      <p className="font-semibold text-slate-900">{compliance.siteName}</p>
                      <p className="mt-1">
                        运行于 Cloudflare Pages + Workers + D1 + R2；示例视觉插画由 Gemini 生成，站长可通过私密后台自定义看板娘与档案内容。
                      </p>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
