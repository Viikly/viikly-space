import { AnimatePresence, motion } from 'framer-motion';
import { Info } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { SiteComplianceConfig } from '@viikly/shared';
import { buildPortalReturnUrl, type ObservatorySkyMode } from '../../lib/skyTheme';
import { SPRING_SNAPPY } from '../fui/MotionTokens';

interface ComplianceFooterProps {
  compliance: SiteComplianceConfig;
  skyMode: ObservatorySkyMode;
}

export function ComplianceFooter({ compliance, skyMode }: ComplianceFooterProps) {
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
    <footer className="relative z-20 mt-10 pb-24 md:pb-6">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="obs-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs text-slate-600 sm:px-5">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
            <span className="font-medium text-slate-700">
              © {year} {compliance.copyrightOwner} · 在晴空与代码之间慢慢建造
            </span>
          </div>

          <div className="font-mono-tech relative flex flex-wrap items-center gap-3.5 text-[11px] text-slate-500">
            <a
              href={buildPortalReturnUrl(skyMode)}
              className="transition-colors hover:text-sky-700"
            >
              viikly.com
            </a>

            {compliance.showOpenSourceLinks && compliance.openSourceUrl ? (
              <a
                href={compliance.openSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="transition-colors hover:text-sky-700"
              >
                Open Source · MIT
              </a>
            ) : null}

            <div ref={popoverRef} className="relative">
              <button
                type="button"
                onClick={() => setColophonOpen((prev) => !prev)}
                aria-expanded={colophonOpen}
                aria-label="查看观测站制作说明"
                className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/90 bg-white/80 text-slate-500 transition-colors hover:text-sky-700"
              >
                <Info className="h-3.5 w-3.5" />
              </button>

              <AnimatePresence>
                {colophonOpen ? (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={SPRING_SNAPPY}
                    className="obs-glass-strong absolute right-0 bottom-9 z-40 w-64 rounded-2xl border p-3.5 text-left text-[11px] leading-relaxed text-slate-600 shadow-xl"
                  >
                    <p className="font-semibold text-slate-900">{compliance.siteName}</p>
                    <p className="mt-1">
                      运行于 Cloudflare Pages + Workers + D1 + R2；示例视觉插画由 Gemini 生成，站长可通过私密后台自定义看板娘与档案内容。
                    </p>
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
