import {
  AUDIO_KEY_RE,
  SOUNDSCAPE_SLOTS,
  type SoundscapeConfig,
  SoundscapeConfigSchema,
  type SoundscapePublicPayload,
  type SoundscapePublicTrack,
  type SoundscapeTrack,
  SOUNDSCAPE_PERIODS,
  defaultSoundscapeConfig,
  normalizeSoundscapeConfig,
} from '@viikly/shared';
import { getConfigValue } from '../db/database.js';

/** Max size of one uploaded audio file (music tracks are the big ones). */
export const MAX_AUDIO_UPLOAD_BYTES = 15 * 1024 * 1024;

export const AUDIO_PROXY_PREFIX = '/api/public/audio/';

/** Stored soundscape (#91), or the shipped defaults (every slot empty). */
export async function getSoundscapeConfig(db: D1Database): Promise<SoundscapeConfig> {
  const stored = await getConfigValue<unknown>(db, 'soundscape');
  if (stored == null) return defaultSoundscapeConfig();
  const parsed = SoundscapeConfigSchema.safeParse(stored);
  return parsed.success ? normalizeSoundscapeConfig(parsed.data) : defaultSoundscapeConfig();
}

function toPublicTrack(t: SoundscapeTrack): SoundscapePublicTrack {
  return {
    src: `${AUDIO_PROXY_PREFIX}${t.key}`,
    title: t.title,
    credit: t.credit,
    license: t.license,
    sourceUrl: t.sourceUrl,
    gain: t.gain,
  };
}

export function toPublicSoundscape(input: SoundscapeConfig): SoundscapePublicPayload {
  const config = normalizeSoundscapeConfig(input);
  const tracks: SoundscapePublicPayload['tracks'] = {};
  const playlists: SoundscapePublicPayload['playlists'] = { dawn: [], noon: [], dusk: [], night: [] };
  if (config.enabled) {
    for (const slot of SOUNDSCAPE_SLOTS) {
      const t = config.tracks[slot];
      if (t.key) tracks[slot] = toPublicTrack(t);
    }
    for (const period of SOUNDSCAPE_PERIODS) {
      playlists[period] = config.playlists[period].filter((t) => t.key).map(toPublicTrack);
    }
  }
  return {
    enabled: config.enabled,
    playlists,
    musicCredit: config.enabled ? config.musicCredit : '',
    musicVolume: config.musicVolume,
    ambienceVolume: config.ambienceVolume,
    sfxVolume: config.sfxVolume,
    cueVolume: config.cueVolume,
    cuesEnabled: config.cuesEnabled,
    fallbackVoices: config.enabled && config.fallbackVoices,
    tracks,
  };
}

/**
 * Sniffs MP3 / Ogg / M4A (AAC) / WAV from magic bytes. Extension and MIME come from here,
 * never from the client-supplied filename or Content-Type.
 */
export function detectAudioType(buf: Uint8Array): { ext: 'mp3' | 'ogg' | 'm4a' | 'wav'; mime: string } | null {
  if (buf.length < 12) return null;
  // MP3 with ID3v2 tag: "ID3"
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) return { ext: 'mp3', mime: 'audio/mpeg' };
  // MP3 bare frame sync: 11 set bits, MPEG version != reserved, layer III
  if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0 && (buf[1] & 0x18) !== 0x08 && (buf[1] & 0x06) === 0x02) {
    return { ext: 'mp3', mime: 'audio/mpeg' };
  }
  // Ogg (Vorbis / Opus): "OggS"
  if (buf[0] === 0x4f && buf[1] === 0x67 && buf[2] === 0x67 && buf[3] === 0x53) return { ext: 'ogg', mime: 'audio/ogg' };
  // WAV: "RIFF" .... "WAVE"
  if (
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x41 && buf[10] === 0x56 && buf[11] === 0x45
  ) {
    return { ext: 'wav', mime: 'audio/wav' };
  }
  // ISO BMFF: "ftyp" at offset 4 with an audio brand (M4A / M4B / mp42 / isom / dash)
  if (buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70) {
    const brand = String.fromCharCode(buf[8], buf[9], buf[10], buf[11]);
    if (['M4A ', 'M4B ', 'mp42', 'isom', 'iso2', 'dash', 'mp41'].includes(brand)) {
      return { ext: 'm4a', mime: 'audio/mp4' };
    }
  }
  return null;
}

const MIME_BY_EXT: Record<string, string> = {
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  wav: 'audio/wav',
};

/**
 * Same-origin, range-aware stream of an uploaded audio file. Only audio keys under
 * `uploads/` are served, so this can never be turned into a proxy for anything else.
 */
export async function serveAudioObject(bucket: R2Bucket, key: string, request: Request): Promise<Response> {
  if (!AUDIO_KEY_RE.test(key) || key.includes('..')) {
    return Response.json({ error: 'Not Found' }, { status: 404 });
  }
  const ext = key.slice(key.lastIndexOf('.') + 1);
  const hasRange = request.headers.has('range');
  let object: R2Object | R2ObjectBody | null;
  try {
    object = await bucket.get(key, hasRange ? { range: request.headers } : undefined);
  } catch {
    // unsatisfiable / malformed Range
    return new Response(null, { status: 416 });
  }
  if (!object) return Response.json({ error: 'Not Found' }, { status: 404 });

  const headers = new Headers();
  headers.set('Content-Type', MIME_BY_EXT[ext] ?? 'application/octet-stream');
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('ETag', object.httpEtag);

  if (!('body' in object) || !object.body) {
    return new Response(null, { status: 304, headers });
  }

  const range = object.range as { offset?: number; length?: number; suffix?: number } | undefined;
  if (hasRange && range) {
    const total = object.size;
    let start: number;
    let length: number;
    if (range.suffix !== undefined) {
      length = Math.min(range.suffix, total);
      start = total - length;
    } else {
      start = range.offset ?? 0;
      length = range.length ?? total - start;
    }
    headers.set('Content-Range', `bytes ${start}-${start + length - 1}/${total}`);
    headers.set('Content-Length', String(length));
    return new Response(object.body, { status: 206, headers });
  }
  headers.set('Content-Length', String(object.size));
  return new Response(object.body, { status: 200, headers });
}
