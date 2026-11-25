import { Music, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { LakesideSoundscape } from '../audio/lakesideSynth';
import type { SkyTheme } from './SkyWaterCanvas';

interface SoundscapeCapsuleProps {
  skyTheme: SkyTheme;
}

const THEME_MOOD_LABEL: Record<SkyTheme, string> = {
  morning: '晨光 · 朝露晴风',
  clear: '晴昼 · 白昼水镜',
  sunset: '日落 · 暮色微澜',
};

export function SoundscapeCapsule({ skyTheme }: SoundscapeCapsuleProps) {
  const synthRef = useRef<LakesideSoundscape | null>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const synth = new LakesideSoundscape(skyTheme);
    synthRef.current = synth;
    return () => {
      synth.dispose();
      synthRef.current = null;
    };
  }, []);

  useEffect(() => {
    synthRef.current?.setTheme(skyTheme);
  }, [skyTheme]);

  const handleToggle = async () => {
    const synth = synthRef.current;
    if (!synth) return;
    if (active) {
      synth.stop();
      setActive(false);
    } else {
      const ok = await synth.start();
      setActive(ok);
    }
  };

  const moodLabel = THEME_MOOD_LABEL[skyTheme];

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={active}
      aria-label={active ? `关闭音景（当前：${moodLabel}）` : `开启${moodLabel}与湖畔微风`}
      title={active ? `正在播放：${moodLabel} · 点击静音` : `点击开启：${moodLabel} & 湖畔微风`}
      className={`font-mono-tech inline-flex h-[34px] min-w-[60px] shrink-0 items-center justify-center gap-2 rounded-full border px-3 text-[11px] font-medium whitespace-nowrap shadow-xs backdrop-blur-md transition-all lg:min-w-[114px] ${
        active
          ? 'border-sky-300 bg-sky-50/95 text-sky-800 shadow-[0_6px_20px_-8px_rgba(14,165,233,0.45)]'
          : 'border-white/85 bg-white/78 text-sky-950/80 hover:border-sky-200 hover:bg-white/92 hover:text-sky-800'
      }`}
    >
      {active ? (
        <Music className="h-3.5 w-3.5 shrink-0 text-sky-600" />
      ) : (
        <VolumeX className="h-3.5 w-3.5 shrink-0 text-sky-600/65" />
      )}

      <span className="hidden whitespace-nowrap lg:inline">{active ? 'ON AIR' : 'SOUND'}</span>

      {/* Live / Stepped 4-bar equalizer wave */}
      <span aria-hidden="true" className="inline-flex h-3 items-end gap-[2.5px]">
        {[5, 8, 6, 4].map((mutedHeight, bar) => (
          <span
            key={bar}
            className={`w-[2px] rounded-full transition-all duration-300 ${
              active ? 'bg-sky-500' : 'bg-sky-400/55'
            }`}
            style={
              active
                ? {
                    animation: `eq-pulse ${0.75 + bar * 0.16}s ease-in-out ${bar * 0.12}s infinite alternate`,
                    height: `${6 + (bar % 2) * 5}px`,
                  }
                : { height: `${mutedHeight}px` }
            }
          />
        ))}
      </span>
    </button>
  );
}
