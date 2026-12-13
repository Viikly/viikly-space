export type Weather = 'clear' | 'rain' | 'petals' | 'snow' | 'fog';

const WEATHER_IDS: readonly Weather[] = ['clear', 'rain', 'petals', 'snow', 'fog'];

function isWeather(value: string | null | undefined): value is Weather {
  return Boolean(value) && (WEATHER_IDS as readonly string[]).includes(value as string);
}

const WEATHER_STORAGE_KEY = 'viikly_me_weather';

export interface SkyKeyframe {
  hour: number;
  top: string;
  mid: string;
  horizon: string;
  cloudShade: string;
}

const KEYFRAMES: SkyKeyframe[] = [
  { hour: 0, top: '#A5B4FC', mid: '#C7D2FE', horizon: '#EDE9FE', cloudShade: '#C7D2FE' },
  { hour: 5, top: '#C4B5FD', mid: '#FBCFE8', horizon: '#FED7AA', cloudShade: '#E9D5FF' },
  { hour: 7, top: '#7DD3FC', mid: '#BAE6FD', horizon: '#FEF3C7', cloudShade: '#DBEAFE' },
  { hour: 12, top: '#38BDF8', mid: '#7DD3FC', horizon: '#E0F2FE', cloudShade: '#BFDBFE' },
  { hour: 16, top: '#60A5FA', mid: '#93C5FD', horizon: '#FDE68A', cloudShade: '#DBEAFE' },
  { hour: 18, top: '#818CF8', mid: '#F9A8D4', horizon: '#FDBA74', cloudShade: '#FBCFE8' },
  { hour: 20, top: '#8B9CF8', mid: '#C4B5FD', horizon: '#FBCFE8', cloudShade: '#DDD6FE' },
  { hour: 24, top: '#A5B4FC', mid: '#C7D2FE', horizon: '#EDE9FE', cloudShade: '#C7D2FE' },
];

export interface InterpolatedSky {
  top: string;
  mid: string;
  horizon: string;
  cloudShade: string;
  cloudLight: string;
  sunGlow: string;
  starAlpha: number;
  phaseZh: string;
  phaseEn: string;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function lerpHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = parseHexRgb(a);
  const [br, bg, bb] = parseHexRgb(b);
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}

export function wrapHour(hour: number): number {
  const wrapped = ((hour % 24) + 24) % 24;
  return Number.isFinite(wrapped) ? wrapped : 12;
}

export function getLocalHour(date: Date = new Date()): number {
  return date.getHours() + date.getMinutes() / 60;
}

function computeStarAlpha(h: number): number {
  if (h >= 20 || h < 5) return 0.55;
  if (h >= 5 && h < 7) return 0.55 * (1 - (h - 5) / 2);
  if (h >= 18 && h < 20) return 0.55 * ((h - 18) / 2);
  return 0;
}

function resolveSkyPhase(h: number): { phaseZh: string; phaseEn: string } {
  if (h >= 5 && h < 7) return { phaseZh: '黎明', phaseEn: 'Dawn' };
  if (h >= 7 && h < 10) return { phaseZh: '清晨', phaseEn: 'Morning' };
  if (h >= 10 && h < 15) return { phaseZh: '正午', phaseEn: 'Noon' };
  if (h >= 15 && h < 17) return { phaseZh: '午后', phaseEn: 'Afternoon' };
  if (h >= 17 && h < 19) return { phaseZh: '逢魔时', phaseEn: 'Golden Hour' };
  if (h >= 19 && h < 21) return { phaseZh: '薄暮', phaseEn: 'Dusk' };
  return { phaseZh: '星夜', phaseEn: 'Starlit' };
}

export function interpolateSky(hour: number): InterpolatedSky {
  const h = wrapHour(hour);
  let prev = KEYFRAMES[0];
  let next = KEYFRAMES[KEYFRAMES.length - 1];

  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    if (h >= KEYFRAMES[i].hour && h <= KEYFRAMES[i + 1].hour) {
      prev = KEYFRAMES[i];
      next = KEYFRAMES[i + 1];
      break;
    }
  }

  const span = Math.max(next.hour - prev.hour, 0.0001);
  const t = Math.min(Math.max((h - prev.hour) / span, 0), 1);

  const sunGlow =
    h >= 16.5 && h <= 19.5
      ? '#FDBA74'
      : h >= 5 && h < 7.5
        ? '#FED7AA'
        : '#FEF08A';

  const cloudLight =
    h >= 17 && h <= 19.5 ? '#FFF7ED' : h >= 20 || h < 5 ? '#F8FAFC' : '#FFFFFF';

  const { phaseZh, phaseEn } = resolveSkyPhase(h);

  return {
    top: lerpHex(prev.top, next.top, t),
    mid: lerpHex(prev.mid, next.mid, t),
    horizon: lerpHex(prev.horizon, next.horizon, t),
    cloudShade: lerpHex(prev.cloudShade, next.cloudShade, t),
    cloudLight,
    sunGlow,
    starAlpha: computeStarAlpha(h),
    phaseZh,
    phaseEn,
  };
}

export function sunPosition(hour: number): {
  kind: 'sun' | 'moon';
  x: number;
  y: number;
  visible: boolean;
} {
  const h = wrapHour(hour);
  if (h >= 6 && h <= 19) {
    const t = (h - 6) / 13;
    return {
      kind: 'sun',
      x: 0.08 + 0.84 * t,
      y: 0.62 - 0.48 * Math.sin(Math.PI * t),
      visible: true,
    };
  }
  // Moon travels across same arc from 19:00 -> 06:00 (11h)
  const nightHours = h >= 19 ? h - 19 : h + 5;
  const t = Math.min(Math.max(nightHours / 11, 0), 1);
  return {
    kind: 'moon',
    x: 0.08 + 0.84 * t,
    y: 0.62 - 0.48 * Math.sin(Math.PI * t),
    visible: true,
  };
}

export function formatHourDisplay(hour: number): string {
  const h = wrapHour(hour);
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60) % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function readSkyOverrideFromUrl(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const hourParam = params.get('hour');
    if (hourParam !== null && hourParam.trim() !== '') {
      const parsed = Number(hourParam);
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 24) {
        return wrapHour(parsed);
      }
    }
    const sky = params.get('sky')?.toLowerCase().trim();
    if (sky === 'morning' || sky === 'dawn') return 7;
    if (sky === 'clear' || sky === 'noon') return 12;
    if (sky === 'sunset') return 18;
  } catch {
    // ignore URL errors
  }
  return null;
}

export function readInitialWeather(): Weather {
  if (typeof window === 'undefined') return 'clear';
  try {
    const skyParam = new URLSearchParams(window.location.search).get('sky')?.toLowerCase().trim();
    if (skyParam === 'afterschool') return 'petals';
    if (skyParam !== 'clear' && isWeather(skyParam)) return skyParam;
    const stored = window.localStorage.getItem(WEATHER_STORAGE_KEY);
    if (isWeather(stored)) return stored;
  } catch {
    // ignore storage errors
  }
  return 'clear';
}

export function persistWeather(weather: Weather): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WEATHER_STORAGE_KEY, weather);
  } catch {
    // ignore storage errors
  }
}

export function mapHourToPortalSky(hour: number): 'morning' | 'clear' | 'sunset' {
  const h = wrapHour(hour);
  if (h < 10) return 'morning';
  if (h <= 16.5) return 'clear';
  return 'sunset';
}

export function buildPortalReturnUrl(hour: number): string {
  return `https://viikly.com/?sky=${mapHourToPortalSky(hour)}`;
}

export const WEATHER_OPTIONS: Array<{
  id: Weather;
  zhLabel: string;
  enLabel: string;
  hint: string;
}> = [
  { id: 'clear', zhLabel: '晴', enLabel: 'CLEAR', hint: '新海诚积雨云 · 飞鸟 · 飞机云' },
  { id: 'rain', zhLabel: '太阳雨', enLabel: 'SUN SHOWER', hint: '斜落银色雨丝 · 地面水环涟漪' },
  { id: 'petals', zhLabel: '放课后', enLabel: 'PETALS', hint: '樱色花瓣旋转飘落 · 温暖光尘' },
  { id: 'snow', zhLabel: '细雪', enLabel: 'SNOW', hint: '细雪缓缓飘落 · 远山更白' },
  { id: 'fog', zhLabel: '朝雾', enLabel: 'MIST', hint: '低雾漫过高架 · 远山隐去' },
];

// ===== 实况天气（#36）=====
const WEATHER_MANUAL_KEY = 'viikly_me_weather_manual';

/** 实况天气 → 天空舞台的天气效果；多云按晴天渲染（插画本身就是积云），胶囊里仍显示真实天气 */
export function mapLiveCondition(condition: string | undefined): Weather {
  if (condition === 'rain' || condition === 'heavy-rain') return 'rain';
  if (condition === 'snow') return 'snow';
  if (condition === 'fog') return 'fog';
  return 'clear';
}

export const LIVE_CONDITION_ZH: Record<string, string> = {
  clear: '晴',
  cloudy: '多云',
  rain: '小雨',
  'heavy-rain': '大雨',
  snow: '雪',
  fog: '雾',
};

/** URL 里指定了 ?sky=rain 等，或本次会话里手动选过天气：不再跟随实况 */
export function isWeatherManual(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const sky = new URLSearchParams(window.location.search).get('sky')?.toLowerCase().trim();
    if (sky === 'afterschool' || (sky !== 'clear' && isWeather(sky))) return true;
    return window.sessionStorage.getItem(WEATHER_MANUAL_KEY) === '1';
  } catch {
    return false;
  }
}

export function setWeatherManual(manual: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (manual) window.sessionStorage.setItem(WEATHER_MANUAL_KEY, '1');
    else window.sessionStorage.removeItem(WEATHER_MANUAL_KEY);
  } catch {
    // ignore storage errors
  }
}
