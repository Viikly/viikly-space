import { useCallback, useEffect, useState } from 'react';
import type { ObservatoryDeck } from '../lib/router';
import type { Weather } from '../lib/skyClock';
import {
  collectStamp,
  readStamps,
  recordSkyQuarter,
  skyQuarter,
  STAMP_EVENT,
  type StampEventDetail,
  type StampId,
  type StampRecord,
} from '../lib/stampRally';

/** 在一个站台真正停留这么久才盖章，避免一路快速切站全部集齐（#33） */
const DWELL_MS = 1500;

interface UseStampRallyOptions {
  deck: ObservatoryDeck;
  /** 天空正在显示的时刻（含时刻表手动调节） */
  hour: number;
  weather: Weather;
  /** 换站转场进行中时不计时 */
  paused: boolean;
}

export function useStampRally({ deck, hour, weather, paused }: UseStampRallyOptions) {
  const [stamps, setStamps] = useState<StampRecord>({});
  /** 同时盖下多枚章时（例如深夜到达始发站）依次弹出 */
  const [queue, setQueue] = useState<StampEventDetail[]>([]);

  useEffect(() => {
    setStamps(readStamps());
    const onStamp = (e: Event) => {
      const detail = (e as CustomEvent<StampEventDetail>).detail;
      if (!detail) return;
      setStamps((prev) => ({ ...prev, [detail.id]: detail.at }));
      setQueue((prev) => [...prev, detail]);
    };
    window.addEventListener(STAMP_EVENT, onStamp);
    return () => window.removeEventListener(STAMP_EVENT, onStamp);
  }, []);

  // 站台章 + 深夜便：在一个站停留满 DWELL_MS
  useEffect(() => {
    if (paused) return undefined;
    const timer = window.setTimeout(() => {
      if (document.visibilityState === 'hidden') return;
      collectStamp(deck);
      const realHour = new Date().getHours();
      if (realHour < 5) collectStamp('night-owl');
    }, DWELL_MS);
    return () => window.clearTimeout(timer);
  }, [deck, paused]);

  // 四時：黎明 / 白昼 / 黄昏 / 夜 都看过（实时或时刻表调节都算）
  const quarter = skyQuarter(hour);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (recordSkyQuarter(quarter)) collectStamp('four-skies');
    }, 600);
    return () => window.clearTimeout(timer);
  }, [quarter]);

  // 雨天：在雨里停留片刻
  useEffect(() => {
    if (weather !== 'rain') return undefined;
    const timer = window.setTimeout(() => collectStamp('rain-walk'), DWELL_MS);
    return () => window.clearTimeout(timer);
  }, [weather]);

  const dismissLatest = useCallback(() => setQueue((prev) => prev.slice(1)), []);
  const latest = queue[0] ?? null;
  const has = useCallback((id: StampId) => Boolean(stamps[id]), [stamps]);

  return { stamps, latest, dismissLatest, has };
}
