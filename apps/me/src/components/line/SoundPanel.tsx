import { AnimatePresence, motion } from 'framer-motion';
import { Music2, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SoundMeter } from './SoundMeter';
import type { NowPlaying } from '../../lib/soundscape/engine';
import type { SoundMix } from '../../lib/soundBus';

interface SoundPanelProps {
  open: boolean;
  onClose: () => void;
  /** 面板锚定的按钮（导航条有 clip-path，面板要挂到 body 上再按按钮位置摆放） */
  anchor: HTMLElement | null;
  soundEnabled: boolean;
  onToggleSound: () => void;
  mix: SoundMix;
  onChangeMix: (mix: SoundMix) => void;
  nowPlaying: NowPlaying | null;
}

/** 车内广播式的时段标签 */
const PERIOD_LABEL: Record<NowPlaying['period'], { zh: string; ja: string }> = {
  dawn: { zh: '晨间班次', ja: '朝の便' },
  noon: { zh: '午间班次', ja: '昼の便' },
  dusk: { zh: '黄昏班次', ja: '夕暮れの便' },
  night: { zh: '夜间班次', ja: '夜の便' },
};

const SLIDERS: Array<{ key: keyof SoundMix; label: string; hint: string }> = [
  { key: 'master', label: '总音量', hint: 'MASTER' },
  { key: 'music', label: '背景音乐', hint: 'MUSIC' },
  { key: 'ambience', label: '环境与列车', hint: 'AMBIENCE' },
];

/**
 * 右上角喇叭下方的小面板（#91）：静音开关、三条音量滑块、当前曲目与署名。
 */
export function SoundPanel({
  open,
  onClose,
  anchor,
  soundEnabled,
  onToggleSound,
  mix,
  onChangeMix,
  nowPlaying,
}: SoundPanelProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);

  useLayoutEffect(() => {
    if (!open || !anchor) return undefined;
    const place = () => {
      const r = anchor.getBoundingClientRect();
      setPos({ top: r.bottom + 8, right: Math.max(8, window.innerWidth - r.right) });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, { passive: true });
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place);
    };
  }, [open, anchor]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (ref.current?.contains(target) || target?.closest('[data-sound-toggle]')) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && pos ? (
        <motion.div
          ref={ref}
          role="dialog"
          aria-label="音景设置"
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16 }}
          className="line-panel-wrap fixed z-50 w-64 max-w-[calc(100vw-16px)]"
          style={{ top: pos.top, right: pos.right }}
        >
          <div className="line-panel rounded-xl p-3.5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <p className="font-mono-tech text-[9px] tracking-[0.2em] text-sky-600">ON-BOARD AUDIO</p>
                <p className="text-sm font-semibold text-slate-800">车内音景</p>
              </div>
              <button
                type="button"
                onClick={onToggleSound}
                aria-pressed={soundEnabled}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  soundEnabled
                    ? 'border-sky-300 bg-sky-50 text-sky-700'
                    : 'border-slate-200 bg-white text-slate-500 hover:border-sky-300'
                }`}
              >
                {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                {soundEnabled ? '开' : '静音'}
              </button>
            </div>

            <div className={`space-y-2.5 ${soundEnabled ? '' : 'pointer-events-none opacity-45'}`}>
              {SLIDERS.map((s) => (
                <label key={s.key} className="block">
                  <span className="mb-1 flex items-baseline justify-between text-[11px] text-slate-600">
                    <span className="font-medium">{s.label}</span>
                    <span className="font-mono-tech text-[9px] text-slate-400">
                      {s.hint} {Math.round(mix[s.key] * 100)}
                    </span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={Math.round(mix[s.key] * 100)}
                    onChange={(e) => onChangeMix({ ...mix, [s.key]: Number(e.target.value) / 100 })}
                    className="sound-slider w-full"
                    aria-label={s.label}
                  />
                </label>
              ))}
            </div>

            {soundEnabled && nowPlaying ? (
              <SoundMeter
                bars={24}
                active={open && soundEnabled}
                className="mt-3 h-7 w-full justify-between gap-[3px] border-t border-slate-100 pt-2.5"
                barClassName="flex-1 rounded-[1px] bg-gradient-to-t from-sky-500 to-sky-300"
              />
            ) : null}

            {soundEnabled && nowPlaying ? (
              <div className="mt-2 flex items-center gap-2">
                <Music2 className="h-3.5 w-3.5 shrink-0 text-sky-500" />
                <p className="min-w-0 text-[11px] leading-snug text-slate-700">
                  <span className="font-mono-tech mr-1.5 text-[9px] tracking-[0.14em] text-sky-600">車内 BGM</span>
                  <span className="font-semibold">{PERIOD_LABEL[nowPlaying.period].zh}</span>
                  <span className="ml-1 text-slate-400">{PERIOD_LABEL[nowPlaying.period].ja}</span>
                </p>
              </div>
            ) : null}

            <p className="mt-2.5 text-[10px] leading-snug text-slate-400">
              音乐随天空时段交替，下雨时会有雨声，列车驶过时能听见轨道声。手机切到后台时自动暂停。
            </p>
            {nowPlaying?.credit ? (
              <p className="mt-1 text-[10px] leading-snug text-slate-400">{nowPlaying.credit}</p>
            ) : null}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
