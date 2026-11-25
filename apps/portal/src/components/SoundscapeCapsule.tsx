import { Music, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { LakesideSoundscape } from '../audio/lakesideSynth';

export function SoundscapeCapsule() {
  const synthRef = useRef<LakesideSoundscape | null>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const synth = new LakesideSoundscape();
    synthRef.current = synth;
    return () => {
      synth.dispose();
      synthRef.current = null;
    };
  }, []);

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

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={active}
      aria-label={active ? '关闭湖畔微风与钢琴音景' : '开启湖畔微风与钢琴音景'}
      title={active ? '点击静音音景' : '点击开启湖畔微风 & 治愈钢琴音景'}
      className={`font-mono-tech inline-flex min-h-[34px] items-center justify-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-medium shadow-xs backdrop-blur-md transition-all sm:min-w-[114px] ${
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

      <span className="hidden whitespace-nowrap sm:inline">{active ? 'ON AIR' : 'SOUND'}</span>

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
