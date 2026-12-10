import type { CompanionScript, CompanionTrigger, WeatherCondition } from '@viikly/shared';

/** 访客记忆：只存在本机 localStorage，从不上传（#45 护栏） */
export interface VisitorMemory {
  firstVisit: string;
  /** 上次访问的本地日期 YYYY-MM-DD */
  lastVisitDay: string;
  lastVisitAt: number;
  visits: number;
  /** 连续来访天数 */
  streak: number;
  lastNote: string;
}

const MEMORY_KEY = 'viikly_me_visitor';
/** 同一次会话内的刷新不算新的一次乘车 */
const NEW_VISIT_GAP_MS = 30 * 60 * 1000;

export function localDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function dayDiff(fromDay: string, toDay: string): number {
  const a = Date.parse(`${fromDay}T00:00:00Z`);
  const b = Date.parse(`${toDay}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86_400_000);
}

export function readVisitorMemory(): VisitorMemory | null {
  try {
    const raw = window.localStorage.getItem(MEMORY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<VisitorMemory>;
    if (typeof parsed.lastVisitDay !== 'string' || typeof parsed.visits !== 'number') return null;
    return {
      firstVisit: String(parsed.firstVisit ?? parsed.lastVisitDay),
      lastVisitDay: parsed.lastVisitDay,
      lastVisitAt: Number(parsed.lastVisitAt) || 0,
      visits: Math.max(1, Math.floor(parsed.visits)),
      streak: Math.max(1, Math.floor(Number(parsed.streak) || 1)),
      lastNote: typeof parsed.lastNote === 'string' ? parsed.lastNote.slice(0, 80) : '',
    };
  } catch {
    return null;
  }
}

export function writeVisitorMemory(memory: VisitorMemory): void {
  try {
    window.localStorage.setItem(MEMORY_KEY, JSON.stringify(memory));
  } catch {
    // ignore storage errors (private mode etc.)
  }
}

export interface ArrivalResult {
  memory: VisitorMemory;
  greeting: CompanionTrigger | null;
  /** 距上次来访的天数（long-absence 用） */
  daysAway: number;
}

/** 根据旧记忆算出本次到站的问候情境，并返回更新后的记忆 */
export function registerArrival(
  previous: VisitorMemory | null,
  now: Date,
  absenceDays: number
): ArrivalResult {
  const today = localDay(now);
  if (!previous) {
    return {
      memory: { firstVisit: today, lastVisitDay: today, lastVisitAt: now.getTime(), visits: 1, streak: 1, lastNote: '' },
      greeting: 'first-visit',
      daysAway: 0,
    };
  }

  const gap = dayDiff(previous.lastVisitDay, today);
  const isNewVisit = now.getTime() - previous.lastVisitAt > NEW_VISIT_GAP_MS || gap > 0;
  const streak = gap === 1 ? previous.streak + 1 : gap === 0 ? previous.streak : 1;
  const memory: VisitorMemory = {
    ...previous,
    lastVisitDay: today,
    lastVisitAt: now.getTime(),
    visits: previous.visits + (isNewVisit ? 1 : 0),
    streak,
  };

  let greeting: CompanionTrigger | null = null;
  if (gap >= absenceDays) greeting = 'long-absence';
  else if (gap === 1 && streak >= 3) greeting = 'streak';
  else if (isNewVisit) greeting = 'return-visit';
  return { memory, greeting, daysAway: gap };
}

/** 时段情境：周五傍晚 > 周末 > 按小时 */
export function timeTrigger(now: Date): CompanionTrigger {
  const h = now.getHours() + now.getMinutes() / 60;
  const day = now.getDay();
  if (day === 5 && h >= 17 && h < 22) return 'friday-evening';
  if ((day === 0 || day === 6) && h >= 8 && h < 22) return 'weekend';
  if (h >= 5 && h < 9) return 'early-morning';
  if (h >= 9 && h < 17) return 'daytime';
  if (h >= 17 && h < 22) return 'evening';
  return 'late-night';
}

export function weatherTrigger(condition: WeatherCondition | undefined): CompanionTrigger | null {
  if (condition === 'rain' || condition === 'heavy-rain') return 'weather-rain';
  if (condition === 'snow') return 'weather-snow';
  return null;
}

export type CompanionVars = Partial<Record<'name' | 'visits' | 'days' | 'note' | 'section' | 'stamps', string>>;

const PLACEHOLDER_RE = /\{(name|visits|days|note|section|stamps)\}/g;

/**
 * 从台词池里随机挑一句并代入变量。缺变量的台词直接跳过（例如没读过手记就不说「上次你看的是《{note}》」），
 * 最近说过的台词尽量不重复。返回纯文本，由 React 以文本节点渲染。
 */
export function pickLine(
  script: CompanionScript,
  trigger: CompanionTrigger,
  vars: CompanionVars,
  recent: readonly string[],
  random: () => number = Math.random
): string | null {
  const pool = script.lines[trigger] ?? [];
  const usable = pool
    .map((line) => {
      let missing = false;
      const text = line.replace(PLACEHOLDER_RE, (_, key: keyof CompanionVars) => {
        const value = vars[key];
        if (!value) missing = true;
        return value ?? '';
      });
      return missing ? null : text;
    })
    .filter((line): line is string => Boolean(line));
  if (usable.length === 0) return null;
  const fresh = usable.filter((line) => !recent.includes(line));
  const candidates = fresh.length > 0 ? fresh : usable;
  return candidates[Math.floor(random() * candidates.length)] ?? null;
}
