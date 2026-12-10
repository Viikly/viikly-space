import { useCallback, useEffect, useRef, useState } from 'react';
import type { CompanionScript, CompanionTrigger, WeatherCondition } from '@viikly/shared';
import {
  type CompanionVars,
  pickLine,
  readVisitorMemory,
  registerArrival,
  timeTrigger,
  weatherTrigger,
  writeVisitorMemory,
} from '../lib/companion';

export interface CompanionLine {
  id: number;
  text: string;
  trigger: CompanionTrigger;
}

interface DirectorOptions {
  script: CompanionScript | null;
  /** 看板娘被关闭时不说话 */
  enabled: boolean;
  ownerName: string;
  /** 当前站（非始发站时用于停留台词） */
  sectionName: string | null;
  /** 正在阅读的手记标题，用于记住「上次你看的是…」 */
  readingNoteTitle: string | null;
  weatherCondition: WeatherCondition | undefined;
}

const FIRST_LINE_DELAY_MS = 1800;
const SECTION_DWELL_MS = 45_000;
const TAB_AWAY_MIN_MS = 30_000;
const OVERSHOOT_WINDOW_MS = 4000;
const RECENT_LIMIT = 4;

/**
 * 情境台词调度器（#45）：订阅到站、时段、空闲、切回标签页、停留、坐过站、天气等事件，
 * 按全局冷却（≥ 20 s）挑一句台词。所有访客记忆只在 localStorage。
 */
export function useCompanionDirector({
  script,
  enabled,
  ownerName,
  sectionName,
  readingNoteTitle,
  weatherCondition,
}: DirectorOptions): { line: CompanionLine | null; dismiss: () => void } {
  const [line, setLine] = useState<CompanionLine | null>(null);
  const active = Boolean(script?.enabled && enabled);

  const lastSpokeAt = useRef(0);
  const recent = useRef<string[]>([]);
  const vars = useRef<CompanionVars>({ name: ownerName });
  const scriptRef = useRef(script);
  scriptRef.current = script;
  vars.current.name = ownerName;

  const speak = useCallback(
    (trigger: CompanionTrigger, extra: CompanionVars = {}, force = false): boolean => {
      const current = scriptRef.current;
      if (!current?.enabled) return false;
      const now = Date.now();
      if (!force && now - lastSpokeAt.current < current.cooldownSeconds * 1000) return false;
      const text = pickLine(current, trigger, { ...vars.current, ...extra }, recent.current);
      if (!text) return false;
      lastSpokeAt.current = now;
      recent.current = [text, ...recent.current].slice(0, RECENT_LIMIT);
      setLine({ id: now, text, trigger });
      return true;
    },
    []
  );

  // 到站：问候（首访 / 回访 / 久别 / 连续）或时段台词
  useEffect(() => {
    if (!active || !script) return undefined;
    const arrival = registerArrival(readVisitorMemory(), new Date(), script.absenceDays);
    writeVisitorMemory(arrival.memory);
    vars.current.visits = String(arrival.memory.visits);
    vars.current.note = arrival.memory.lastNote || undefined;
    const days = arrival.greeting === 'streak' ? arrival.memory.streak : arrival.daysAway;
    const timer = window.setTimeout(() => {
      const greeted = arrival.greeting ? speak(arrival.greeting, { days: String(days) }, true) : false;
      if (!greeted) speak(timeTrigger(new Date()), {}, true);
    }, FIRST_LINE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [active]);

  // 记住最后阅读的手记
  useEffect(() => {
    if (!readingNoteTitle) return;
    const memory = readVisitorMemory();
    if (memory) writeVisitorMemory({ ...memory, lastNote: readingNoteTitle.slice(0, 80) });
  }, [readingNoteTitle]);

  // 天气：下雨 / 下雪时说一次
  useEffect(() => {
    if (!active) return undefined;
    const trigger = weatherTrigger(weatherCondition);
    if (!trigger) return undefined;
    const timer = window.setTimeout(() => speak(trigger), 6000);
    return () => window.clearTimeout(timer);
  }, [active, weatherCondition, speak]);

  // 在某一站停留
  useEffect(() => {
    if (!active || !sectionName) return undefined;
    const timer = window.setTimeout(() => speak('section-dwell', { section: sectionName }), SECTION_DWELL_MS);
    return () => window.clearTimeout(timer);
  }, [active, sectionName, speak]);

  // 刚进站就一口气滚到底：坐过站了
  useEffect(() => {
    if (!active) return undefined;
    const enteredAt = Date.now();
    let fired = false;
    const onScroll = () => {
      if (fired || Date.now() - enteredAt > OVERSHOOT_WINDOW_MS) return;
      const doc = document.documentElement;
      if (doc.scrollHeight > window.innerHeight * 2 && window.scrollY + window.innerHeight >= doc.scrollHeight - 4) {
        fired = true;
        speak('overshoot');
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [active, sectionName, speak]);

  // 空闲：一段时间没有任何操作就打个哈欠（每次空闲只一次）
  useEffect(() => {
    if (!active || !script) return undefined;
    let timer = 0;
    const arm = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (document.visibilityState === 'visible') speak('idle');
      }, script.idleSeconds * 1000);
    };
    const events = ['pointermove', 'pointerdown', 'keydown', 'scroll', 'wheel', 'touchstart'] as const;
    for (const e of events) window.addEventListener(e, arm, { passive: true });
    arm();
    return () => {
      window.clearTimeout(timer);
      for (const e of events) window.removeEventListener(e, arm);
    };
  }, [active, script, speak]);

  // 切走标签页一段时间后回来
  useEffect(() => {
    if (!active) return undefined;
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
      } else if (hiddenAt && Date.now() - hiddenAt >= TAB_AWAY_MIN_MS) {
        speak('tab-return');
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [active, speak]);

  const dismiss = useCallback(() => setLine(null), []);
  return { line: active ? line : null, dismiss };
}
