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

  // 自动播放策略：声音默认开启（#119），但浏览器通常要等第一次点击 / 按键才允许出声；Safari 每次 play() 都要在手势里。
  // 所以只要声音开着，每次手势都顺手“踢”一下引擎（很便宜：已经在放就什么都不做）。
  const engineRef = useRef<SoundscapeEngine | null>(null);
  engineRef.current = engine;
  useEffect(() => {
    if (!enabled) return undefined;
    const kick = () => {
      const ctx = ensureContext();
      if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => undefined);
      engineRef.current?.kick();
    };
    window.addEventListener('pointerdown', kick, true);
    window.addEventListener('keydown', kick, true);
    window.addEventListener('touchend', kick, true);
    return () => {
      window.removeEventListener('pointerdown', kick, true);
      window.removeEventListener('keydown', kick, true);
      window.removeEventListener('touchend', kick, true);
    };
  }, [enabled]);

  return { nowPlaying: enabled ? nowPlaying : null };
}
