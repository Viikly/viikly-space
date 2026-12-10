export type ObservatorySkyMode = 'dawn' | 'clear' | 'sunset' | 'rain' | 'afterschool';
export type SkyPreference = 'auto' | ObservatorySkyMode;

export interface SkyModeMeta {
  id: ObservatorySkyMode;
  zhLabel: string;
  enLabel: string;
  badge: string;
  description: string;
  swatchGradient: string;
  accentHex: string;
  isAutoCandidate: boolean;
  autoWindow?: string;
}

export const SKY_MODES: SkyModeMeta[] = [
  {
    id: 'dawn',
    zhLabel: '星海黎明',
    enLabel: 'STARLIT DAWN',
    badge: 'DAWN',
    description: '破晓冰蓝与淡薰衣草微光，伴随晶莹星芒与清脆冰晶音色',
    swatchGradient: 'linear-gradient(135deg, #c7d2fe 0%, #e0f2fe 52%, #f5d0fe 100%)',
    accentHex: '#6366f1',
    isAutoCandidate: true,
    autoWindow: '20:00 – 08:59',
  },
  {
    id: 'clear',
    zhLabel: '晴空正午',
    enLabel: 'CLEAR SKY',
    badge: 'CLEAR',
    description: '高透新海诚式积雨云天穹，晴空青光学玻璃面板与纸飞机航迹',
    swatchGradient: 'linear-gradient(135deg, #38bdf8 0%, #bae6fd 52%, #f0f9ff 100%)',
    accentHex: '#0ea5e9',
    isAutoCandidate: true,
    autoWindow: '09:00 – 16:59',
  },
  {
    id: 'sunset',
    zhLabel: '逢魔暮霞',
    enLabel: 'GOLDEN HOUR',
    badge: 'SUNSET',
    description: '《你的名字》式琥珀橘与霞紫天光，面板边缘泛起暖金折射光斑',
    swatchGradient: 'linear-gradient(135deg, #fb923c 0%, #fde68a 52%, #f9a8d4 100%)',
    accentHex: '#f59e0b',
    isAutoCandidate: true,
    autoWindow: '17:00 – 19:59',
  },
  {
    id: 'rain',
    zhLabel: '太阳雨',
    enLabel: 'AFTER RAIN',
    badge: 'RAIN',
    description: '透明晴雨斜落银丝与水滴漪纹，点击晴空可激起三重透明水环',
    swatchGradient: 'linear-gradient(135deg, #22d3ee 0%, #a5f3fc 52%, #e0f2fe 100%)',
    accentHex: '#06b6d4',
    isAutoCandidate: false,
  },
  {
    id: 'afterschool',
    zhLabel: '放课后',
    enLabel: 'AFTER-SCHOOL',
    badge: 'HOUKAGO',
    description: '午后教室斜射丁达尔暖光与音符光粒，伴随轻音吉他泛音微音效',
    swatchGradient: 'linear-gradient(135deg, #f59e0b 0%, #fef3c7 52%, #bae6fd 100%)',
    accentHex: '#d97706',
    isAutoCandidate: false,
  },
];

const SKY_STORAGE_KEY = 'viikly_me_sky_pref';

export function resolveAutoSkyMode(date: Date = new Date()): ObservatorySkyMode {
  const hour = date.getHours();
  if (hour >= 9 && hour < 17) return 'clear';
  if (hour >= 17 && hour < 20) return 'sunset';
  return 'dawn';
}

export function isValidSkyMode(value: string | null): value is ObservatorySkyMode {
  return (
    value === 'dawn' ||
    value === 'clear' ||
    value === 'sunset' ||
    value === 'rain' ||
    value === 'afterschool'
  );
}

export function resolveEffectiveSkyMode(pref: SkyPreference, now: Date = new Date()): ObservatorySkyMode {
  return pref === 'auto' ? resolveAutoSkyMode(now) : pref;
}

export function readInitialSkyPreference(): SkyPreference {
  if (typeof window === 'undefined') return 'auto';

  try {
    const params = new URLSearchParams(window.location.search);
    const skyParam = params.get('sky')?.toLowerCase().trim() ?? null;
    if (skyParam === 'morning') return 'dawn';
    if (skyParam === 'auto') return 'auto';
    if (isValidSkyMode(skyParam)) return skyParam;
  } catch {
    // ignore URL parse errors
  }

  try {
    const stored = window.localStorage.getItem(SKY_STORAGE_KEY);
    if (stored === 'auto' || isValidSkyMode(stored)) {
      return stored;
    }
  } catch {
    // ignore storage errors
  }

  return 'auto';
}

export function persistSkyPreference(pref: SkyPreference): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SKY_STORAGE_KEY, pref);
  } catch {
    // ignore storage errors
  }
}

export function getSkyModeMeta(mode: ObservatorySkyMode): SkyModeMeta {
  return SKY_MODES.find((item) => item.id === mode) ?? SKY_MODES[1];
}

export function mapSkyToPortalQuery(mode: ObservatorySkyMode): 'morning' | 'clear' | 'sunset' {
  if (mode === 'dawn') return 'morning';
  if (mode === 'sunset' || mode === 'afterschool') return 'sunset';
  return 'clear';
}

export function buildPortalReturnUrl(mode: ObservatorySkyMode): string {
  return `https://viikly.com/?sky=${mapSkyToPortalQuery(mode)}`;
}
