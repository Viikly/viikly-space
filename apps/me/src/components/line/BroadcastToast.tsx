import { AnimatePresence, motion } from 'framer-motion';
import { Megaphone, X } from 'lucide-react';
import { useEffect } from 'react';
import type { CompanionLine } from '../../hooks/useCompanionDirector';

interface BroadcastToastProps {
  line: CompanionLine | null;
  speaker: string;
  onDismiss: () => void;
}

const VISIBLE_MS = 7000;

/** 不在始发站时，情境台词以一条小小的「车内广播」浮出，几秒后自动收起 */
export function BroadcastToast({ line, speaker, onDismiss }: BroadcastToastProps) {
  useEffect(() => {
    if (!line) return undefined;
    const timer = window.setTimeout(onDismiss, VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [line, onDismiss]);

  return (
    <div className="pointer-events-none fixed bottom-24 left-4 z-40 max-w-[min(360px,calc(100vw-2rem))] sm:bottom-6 sm:left-6">
      <AnimatePresence>
        {line ? (
          <motion.div
            key={line.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            role="status"
            className="line-panel-wrap pointer-events-auto"
          >
            <div className="line-panel flex items-stretch overflow-hidden rounded-lg">
              <div className="flex shrink-0 flex-col justify-center gap-0.5 border-r border-slate-200 px-2.5 py-2">
                <Megaphone className="h-3.5 w-3.5 text-sky-600" />
              </div>
              <div className="min-w-0 flex-1 px-3 py-2">
                <p className="max-w-[220px] truncate text-[10px] font-semibold text-sky-700">{speaker} · 车内广播</p>
                <p className="text-[13px] leading-snug font-medium text-slate-800">「{line.text}」</p>
              </div>
              <button
                type="button"
                onClick={onDismiss}
                aria-label="关闭车内广播"
                className="flex shrink-0 items-start px-2 py-2 text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
