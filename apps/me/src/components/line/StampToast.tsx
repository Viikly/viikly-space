import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect } from 'react';
import {
  STAMPS,
  stampDataUrl,
  STATION_STAMP_COUNT,
  type StampEventDetail,
  type StampRecord,
} from '../../lib/stampRally';

interface StampToastProps {
  latest: StampEventDetail | null;
  stamps: StampRecord;
  onDismiss: () => void;
  /** 点击提示打开印章本（在路线图里） */
  onOpenBook: () => void;
}

const VISIBLE_MS = 3600;

/** 新盖的章从上方「啪」地压下来，几秒后收起（#33） */
export function StampToast({ latest, stamps, onDismiss, onOpenBook }: StampToastProps) {
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!latest) return undefined;
    const timer = window.setTimeout(onDismiss, VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [latest, onDismiss]);

  const stamp = latest ? STAMPS.find((s) => s.id === latest.id) : undefined;
  const collected = STAMPS.filter((s) => !s.hidden && stamps[s.id]).length;

  return (
    <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-40 z-[60] md:right-5 md:bottom-32">
      <AnimatePresence>
        {latest && stamp ? (
          <motion.button
            key={latest.id}
            type="button"
            onClick={() => {
              onDismiss();
              onOpenBook();
            }}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.22 }}
            aria-label={`获得印章：${stamp.name}。打开印章本`}
            className="line-panel-wrap pointer-events-auto block text-left"
          >
            <span className="line-panel flex items-center gap-3 rounded-xl py-2 pr-4 pl-2.5">
              <span className="relative block h-14 w-14 shrink-0">
                {/* 纸面下沉的一圈淡影 */}
                <motion.span
                  aria-hidden="true"
                  className="absolute inset-1 rounded-full bg-sky-200/40"
                  initial={reduceMotion ? false : { scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1.08, opacity: [0, 0.9, 0] }}
                  transition={{ delay: 0.18, duration: 0.6 }}
                />
                <motion.img
                  src={stampDataUrl(stamp, latest.at)}
                  alt=""
                  className="relative h-14 w-14"
                  initial={reduceMotion ? { opacity: 0 } : { scale: 1.9, opacity: 0, y: -18, rotate: -10 }}
                  animate={reduceMotion ? { opacity: 1 } : { scale: [1.9, 0.94, 1], opacity: 1, y: 0, rotate: 0 }}
                  transition={reduceMotion ? { duration: 0.3 } : { duration: 0.42, times: [0, 0.75, 1], ease: 'easeOut' }}
                />
              </span>
              <span className="min-w-0">
                <span className="font-mono-tech block text-[9px] font-bold tracking-[0.16em] text-sky-600">
                  {stamp.hidden ? 'HIDDEN STAMP · 隐藏印章' : 'STAMP RALLY · 盖章完成'}
                </span>
                <span className="block text-[14px] font-bold text-slate-900">{stamp.name}</span>
                <span className="block text-[11px] text-slate-500">
                  {stamp.hidden ? stamp.caption : `印章本 ${collected}/${STATION_STAMP_COUNT} · 点此查看`}
                </span>
              </span>
            </span>
          </motion.button>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
