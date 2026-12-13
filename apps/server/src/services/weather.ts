import {
  type WeatherCondition,
  type WeatherConfig,
  WeatherConfigSchema,
  type WeatherNow,
  type WeatherPublicPayload,
  type WeatherSyncStatus,
} from '@viikly/shared';
import { getConfigValue, setConfigValue } from '../db/database.js';

export const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';
export const WEATHER_ATTRIBUTION = 'Weather data by Open-Meteo.com (CC BY 4.0)';
/** Older snapshots are treated as unknown so a stuck cron never shows yesterday's rain. */
export const WEATHER_MAX_AGE_MS = 3 * 60 * 60 * 1000;
export const WEATHER_REFRESH_COOLDOWN_MS = 60_000;
const FETCH_TIMEOUT_MS = 8_000;

/** WMO weather interpretation codes → the six visual states the sky shaders understand. */
export function mapWeatherCode(code: number): WeatherCondition {
  if (code === 0 || code === 1) return 'clear';
  if (code === 2 || code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code === 65 || code === 67 || code === 82 || code >= 95) return 'heavy-rain';
  if ((code >= 51 && code <= 64) || code === 66 || code === 80 || code === 81) return 'rain';
  return 'cloudy';
}

export async function getWeatherConfig(db: D1Database): Promise<WeatherConfig> {
  const parsed = WeatherConfigSchema.safeParse((await getConfigValue<unknown>(db, 'weather_config')) ?? {});
  return parsed.success ? parsed.data : WeatherConfigSchema.parse({});
}

export async function getWeatherSyncStatus(db: D1Database): Promise<WeatherSyncStatus> {
  const stored = (await getConfigValue<Partial<WeatherSyncStatus>>(db, 'weather_sync')) ?? {};
  return { lastAttemptAt: '', lastSuccessAt: '', lastError: '', ...stored };
}

interface OpenMeteoCurrent {
  current?: {
    time?: unknown;
    temperature_2m?: unknown;
    weather_code?: unknown;
    wind_speed_10m?: unknown;
    is_day?: unknown;
  };
}

export class WeatherSyncError extends Error {}

export async function fetchWeather(
  cfg: WeatherConfig,
  fetchImpl: typeof fetch = fetch,
  now: Date = new Date()
): Promise<WeatherNow> {
  const url = new URL(OPEN_METEO_URL);
  url.searchParams.set('latitude', String(cfg.latitude));
  url.searchParams.set('longitude', String(cfg.longitude));
  url.searchParams.set('current', 'temperature_2m,weather_code,wind_speed_10m,is_day');
  url.searchParams.set('wind_speed_unit', 'kmh');
  url.searchParams.set('timezone', 'GMT');
  let res: Response;
  try {
    res = await fetchImpl(url.toString(), {
      headers: { Accept: 'application/json', 'User-Agent': 'viikly-space-worker' },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      // Workers reject redirect: 'error' unless the fetch_redirect_error flag is on (#116);
      // 'manual' never follows either, and a 3xx fails the res.ok check below.
      redirect: 'manual',
    });
  } catch (err) {
    const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    throw new WeatherSyncError(
      timedOut ? 'Open-Meteo request timed out' : `Open-Meteo request failed (${err instanceof Error ? err.name : 'unknown'})`
    );
  }
  if (!res.ok) throw new WeatherSyncError(`Open-Meteo responded with HTTP ${res.status}`);
  const body = (await res.json()) as OpenMeteoCurrent;
  const c = body.current;
  const code = Number(c?.weather_code);
  const temp = Number(c?.temperature_2m);
  const wind = Number(c?.wind_speed_10m);
  if (!c || !Number.isInteger(code) || !Number.isFinite(temp) || !Number.isFinite(wind)) {
    throw new WeatherSyncError('Open-Meteo response missing current weather');
  }
  const observed = typeof c.time === 'string' ? new Date(`${c.time}Z`) : now;
  return {
    condition: mapWeatherCode(code),
    weatherCode: code,
    temperatureC: Math.round(temp * 10) / 10,
    windSpeedKmh: Math.round(wind * 10) / 10,
    isDay: Number(c.is_day) === 1,
    label: cfg.label,
    observedAt: Number.isNaN(observed.getTime()) ? now.toISOString() : observed.toISOString(),
    fetchedAt: now.toISOString(),
  };
}

/** Cron / manual refresh. Disabled config is a no-op; failures keep the last snapshot. */
export async function syncWeather(
  db: D1Database,
  fetchImpl: typeof fetch = fetch,
  now: Date = new Date()
): Promise<WeatherSyncStatus & { skipped?: boolean }> {
  const cfg = await getWeatherConfig(db);
  const previous = await getWeatherSyncStatus(db);
  if (!cfg.enabled) return { ...previous, skipped: true };
  let status: WeatherSyncStatus;
  try {
    const weather = await fetchWeather(cfg, fetchImpl, now);
    await setConfigValue(db, 'weather_now', weather);
    status = { lastAttemptAt: now.toISOString(), lastSuccessAt: now.toISOString(), lastError: '' };
  } catch (err) {
    const message = err instanceof WeatherSyncError ? err.message : 'Unexpected weather sync error';
    status = { ...previous, lastAttemptAt: now.toISOString(), lastError: message };
    console.warn(JSON.stringify({ message: 'weather sync failed', error: message }));
  }
  await setConfigValue(db, 'weather_sync', status);
  return status;
}

export async function getWeatherPublic(db: D1Database, now: Date = new Date()): Promise<WeatherPublicPayload> {
  const cfg = await getWeatherConfig(db);
  if (!cfg.enabled) return { enabled: false, weather: null, attribution: WEATHER_ATTRIBUTION };
  const weather = await getConfigValue<WeatherNow>(db, 'weather_now');
  const fresh = weather && now.getTime() - Date.parse(weather.fetchedAt) <= WEATHER_MAX_AGE_MS;
  return {
    enabled: true,
    // Label always follows the current config, even for a snapshot fetched before a rename
    weather: fresh ? { ...weather, label: cfg.label } : null,
    attribution: WEATHER_ATTRIBUTION,
  };
}
