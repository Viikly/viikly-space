import type { SoundscapePublicPayload } from '@viikly/shared';
import { useEffect, useRef, useState } from 'react';
import { apiUrl } from '../lib/api';
import { ensureContext } from '../lib/lineAudio';
import type { NowPlaying, SoundscapeEngine } from '../lib/soundscape/engine';
import type { Weather } from '../lib/skyClock';
import type { SoundMix } from '../lib/soundBus';

interface Options {
  enabled: boolean;
  hour: number;
  weather: Weather;
  heavyRain: boolean;
  mix: SoundMix;
}

/**
 * 开启声音后才懒加载音景引擎与曲目配置（#91）；静音访客不下载任何音频相关代码。
 */
export function useSoundscape({ enabled, hour, weather, heavyRain, mix }: Options): {
  nowPlaying: NowPlaying | null;
} {
  const [engine, setEngine] = useState<SoundscapeEngine | null>(null);
  const [nowPlaying, setNowPlaying] = useState<NowPlaying | null>(null);
  const loadingRef = useRef(false);

  useEffect(() => {
    if (!enabled || engine || loadingRef.current) return;
    const ctx = ensureContext();
    if (!ctx) return;
    loadingRef.current = true;
    const payload = fetch(apiUrl('/api/public/soundscape'))
      .then((res) => (res.ok ? (res.json() as Promise<SoundscapePublicPayload>) : null))
      .catch(() => null);
    void Promise.all([import('../lib/soundscape/engine'), payload])
      .then(([mod, data]) => {
        const next = new mod.SoundscapeEngine(ctx);
        next.setPayload(data);
        setEngine(next);
      })
      .catch(() => {
        loadingRef.current = false;
      });
  }, [enabled, engine]);

  useEffect(() => () => engine?.dispose(), [engine]);

  useEffect(() => {
    engine?.setScene({ hour, weather, heavyRain });
  }, [engine, hour, weather, heavyRain]);

  useEffect(() => {
    engine?.setMix(mix);
  }, [engine, mix]);

  useEffect(() => {
    engine?.setActive(enabled);
  }, [engine, enabled]);

  useEffect(() => (engine ? engine.onNowPlaying(setNowPlaying) : undefined), [engine]);

  // 记住了“开”的回访者：浏览器要等第一次点击/按键才允许出声
  useEffect(() => {
    if (!enabled) return undefined;
    const unlock = () => {
      const ctx = ensureContext();
      if (ctx && ctx.state === 'running') cleanup();
    };
    const cleanup = () => {
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
    return cleanup;
  }, [enabled]);

  return { nowPlaying: enabled ? nowPlaying : null };
}
