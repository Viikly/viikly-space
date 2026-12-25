import { ArrowDown, ArrowUp, Music2, Pause, Play, Plus, Save, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  MAX_PLAYLIST_TRACKS,
  type MediaAssetItem,
  SOUNDSCAPE_PERIODS,
  SOUNDSCAPE_SLOTS,
  type SoundscapeConfig,
  type SoundscapePeriod,
  type SoundscapeSlot,
  type SoundscapeTrack,
} from '@viikly/shared';
import { apiUrl } from '../../lib/api';
import { apiRequest } from './adminApi';

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition-colors focus:border-sky-400 focus:ring-2 focus:ring-sky-100';
const LABEL_CLASS = 'mb-1 block text-xs font-medium text-slate-600';
const CARD_CLASS = 'rounded-xl border border-slate-200 bg-white p-5';
const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-sky-700 disabled:opacity-60';
const BTN_GHOST =
  'inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-sky-300 hover:text-sky-700 disabled:opacity-50';
const ACCEPT_AUDIO = 'audio/mpeg,audio/ogg,audio/mp4,audio/x-m4a,audio/wav,.mp3,.ogg,.m4a,.wav';

type Notify = (msg: string, isError?: boolean) => void;

const PERIOD_META: Record<SoundscapePeriod, { label: string; hint: string }> = {
  dawn: { label: '清晨', hint: '约 5:00–9:30，对应晨光底图' },
  noon: { label: '正午', hint: '约 9:30–15:30' },
  dusk: { label: '黄昏', hint: '约 15:30–21:00' },
  night: { label: '夜晚', hint: '约 21:00–5:00' },
};

/** 单曲槽位只剩环境音与列车；音乐在时段歌单里（#95） */
type AmbSlot = Exclude<SoundscapeSlot, 'music-dawn' | 'music-noon' | 'music-dusk' | 'music-night'>;
const AMB_SLOTS = SOUNDSCAPE_SLOTS.filter((s): s is AmbSlot => !s.startsWith('music-'));

const SLOT_META: Record<AmbSlot, { label: string; hint: string; group: string }> = {
  'amb-rain': { label: '雨声', hint: '太阳雨 / 实况下雨时，可无缝循环', group: '环境音（不上传则使用浏览器内置的兜底音色）' },
  'amb-day': { label: '白天：风与鸟', hint: '晴天白天的底噪', group: '' },
  'amb-night': { label: '夜晚：虫鸣与夜风', hint: '入夜后的底噪', group: '' },
  'sfx-train-pass': { label: '列车驶过', hint: '首页高架列车经过，录音中点会对齐“车在面前”的时刻', group: '列车事件音' },
  'sfx-train-arrive': { label: '换站穿屏', hint: '切换站台时的列车呼啸，约 1–2 秒', group: '' },
  'cue-click': {
    label: '点击音效',
    hint: '点击天空空白处，越短越好（< 0.5 秒）',
    group: '提示音（不上传则使用内置合成音，不受「兜底音色」开关影响）',
  },
  'cue-depart': { label: '发车旋律', hint: '点击换站时，约 1–2 秒', group: '' },
  'cue-arrive': { label: '到站提示音', hint: '到达新站台、打开声音或路线图时，约 0.5–1 秒', group: '' },
};

const MAX_AUDIO_BYTES = 15 * 1024 * 1024;

function errMsg(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

async function uploadAudio(file: File): Promise<MediaAssetItem> {
  const form = new FormData();
  form.append('file', file);
  return apiRequest<MediaAssetItem>('/api/admin/uploads/audio', { method: 'POST', body: form });
}

function titleFromFile(file: File): string {
  return file.name.replace(/\.[^.]+$/, '').slice(0, 80);
}

function blankTrack(key: string, title: string): SoundscapeTrack {
  return { key, title, credit: '', license: '', sourceUrl: '', gain: 1 };
}

/**
 * 试听音量 = 该类目的默认音量 × 这首的音量修正，和访客页面的默认混音一致
 * （访客还会再乘上自己面板里的滑块）。浏览器 <audio> 音量上限为 1。
 */
function previewLevel(config: SoundscapeConfig, id: string): number {
  let level = 0.6;
  const m = /^(dawn|noon|dusk|night)-(\d+)$/.exec(id);
  if (m) {
    const t = config.playlists[m[1] as SoundscapePeriod][Number(m[2])];
    level = config.musicVolume * (t?.gain ?? 1);
  } else if ((AMB_SLOTS as string[]).includes(id)) {
    const slot = id as AmbSlot;
    const base = slot.startsWith('cue-')
      ? config.cueVolume
      : slot.startsWith('sfx-')
        ? config.sfxVolume
        : config.ambienceVolume;
    level = base * config.tracks[slot].gain;
  }
  return Math.min(1, Math.max(0, level));
}

/** 一首曲子的登记信息（仅后台可见，方便管理） */
function TrackFields({
  track,
  onChange,
  showCredit,
}: {
  track: SoundscapeTrack;
  onChange: (patch: Partial<SoundscapeTrack>) => void;
  showCredit: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-2 md:grid-cols-5">
      <div className={showCredit ? 'md:col-span-1' : 'md:col-span-4'}>
        <label className={LABEL_CLASS}>标题</label>
        <input className={INPUT_CLASS} maxLength={80} value={track.title} onChange={(e) => onChange({ title: e.target.value })} />
      </div>
      {showCredit ? (
        <>
          <div className="md:col-span-2">
            <label className={LABEL_CLASS}>署名（作者 · 来源）</label>
            <input className={INPUT_CLASS} maxLength={160} value={track.credit} onChange={(e) => onChange({ credit: e.target.value })} />
          </div>
          <div>
            <label className={LABEL_CLASS}>许可</label>
            <input className={INPUT_CLASS} maxLength={60} placeholder="CC0 / CC BY 4.0" value={track.license} onChange={(e) => onChange({ license: e.target.value })} />
          </div>
        </>
      ) : null}
      <div>
        <label className={LABEL_CLASS}>音量修正 ×{track.gain.toFixed(2)}</label>
        <input
          type="range"
          min={0}
          max={200}
          value={Math.round(track.gain * 100)}
          onChange={(e) => onChange({ gain: Number(e.target.value) / 100 })}
          className="sound-slider mt-3 w-full"
        />
      </div>
      {showCredit ? (
        <div className="md:col-span-5">
          <label className={LABEL_CLASS}>来源链接</label>
          <input className={INPUT_CLASS} maxLength={300} placeholder="https://…" value={track.sourceUrl} onChange={(e) => onChange({ sourceUrl: e.target.value })} />
        </div>
      ) : null}
    </div>
  );
}

/**
 * 音景（#91 / #95）：四个时段各一个小歌单 + 环境音与列车单曲槽位，全部上传到 R2。
 * 仓库开源，不内置任何音频。
 */
export function SoundscapeEditor({ onNotify }: { onNotify: Notify }) {
  const [config, setConfig] = useState<SoundscapeConfig | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // 试听时拖动音量滑块，正在播放的声音立即跟着变
  useEffect(() => {
    if (config && playing && audioRef.current) audioRef.current.volume = previewLevel(config, playing);
  }, [config, playing]);

  useEffect(() => {
    apiRequest<SoundscapeConfig>('/api/admin/config/soundscape')
      .then(setConfig)
      .catch((err) => onNotify(errMsg(err, '读取音景配置失败'), true));
    return () => audioRef.current?.pause();
  }, [onNotify]);

  if (!config) return null;

  const patchTrack = (slot: AmbSlot, patch: Partial<SoundscapeTrack>) => {
    setConfig({ ...config, tracks: { ...config.tracks, [slot]: { ...config.tracks[slot], ...patch } } });
  };

  const setPlaylist = (period: SoundscapePeriod, list: SoundscapeTrack[]) => {
    setConfig((prev) => (prev ? { ...prev, playlists: { ...prev.playlists, [period]: list } } : prev));
  };

  const save = async () => {
    setBusy(true);
    try {
      const saved = await apiRequest<SoundscapeConfig>('/api/admin/config/soundscape', {
        method: 'PUT',
        body: JSON.stringify(config),
      });
      setConfig(saved);
      onNotify('音景已保存（访客端最多 5 分钟后生效）');
    } catch (err) {
      onNotify(errMsg(err, '保存失败'), true);
    } finally {
      setBusy(false);
    }
  };

  const checkSize = (file: File): boolean => {
    if (file.size <= MAX_AUDIO_BYTES) return true;
    onNotify(`「${file.name}」超过 15MB，可先转成 128–192 kbps 的 MP3 / Ogg`, true);
    return false;
  };

  const onPickSlot = async (slot: AmbSlot, file: File | undefined) => {
    if (!file || !checkSize(file)) return;
    setUploading(slot);
    try {
      const asset = await uploadAudio(file);
      const title = config.tracks[slot].title || titleFromFile(file);
      patchTrack(slot, { key: asset.filename, title });
      onNotify('已上传，填好信息后记得保存');
    } catch (err) {
      onNotify(errMsg(err, '上传失败'), true);
    } finally {
      setUploading(null);
    }
  };

  /** 可一次选多首，按顺序逐个上传追加到歌单末尾 */
  const onPickPlaylist = async (period: SoundscapePeriod, files: FileList | null) => {
    if (!files || files.length === 0) return;
    const room = MAX_PLAYLIST_TRACKS - config.playlists[period].length;
    const picked = Array.from(files).filter(checkSize).slice(0, Math.max(0, room));
    if (picked.length < files.length && room < files.length) {
      onNotify(`每个时段最多 ${MAX_PLAYLIST_TRACKS} 首，多出的没有上传`, true);
    }
    setUploading(period);
    let added = 0;
    for (const file of picked) {
      try {
        const asset = await uploadAudio(file);
        added += 1;
        setConfig((prev) =>
          prev
            ? {
                ...prev,
                playlists: {
                  ...prev.playlists,
                  [period]: [...prev.playlists[period], blankTrack(asset.filename, titleFromFile(file))],
                },
              }
            : prev
        );
      } catch (err) {
        onNotify(`「${file.name}」上传失败：${errMsg(err, '未知错误')}`, true);
      }
    }
    setUploading(null);
    if (added > 0) onNotify(`已添加 ${added} 首，记得保存`);
  };

  const preview = (id: string, key: string) => {
    audioRef.current?.pause();
    if (playing === id || !key) {
      setPlaying(null);
      return;
    }
    const el = new Audio(apiUrl(`/api/public/audio/${key}`));
    el.volume = previewLevel(config, id);
    el.onended = () => setPlaying(null);
    void el.play().catch(() => setPlaying(null));
    audioRef.current = el;
    setPlaying(id);
  };

  const volume = (key: 'musicVolume' | 'ambienceVolume' | 'sfxVolume' | 'cueVolume', label: string) => (
    <label className="block">
      <span className={LABEL_CLASS}>
        {label} <span className="font-mono-tech text-slate-400">{Math.round(config[key] * 100)}%</span>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(config[key] * 100)}
        onChange={(e) => setConfig({ ...config, [key]: Number(e.target.value) / 100 })}
        className="sound-slider w-full"
      />
    </label>
  );

  return (
    <div className={`${CARD_CLASS} space-y-5`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Music2 className="h-4 w-4 text-sky-600" /> 音景 // SOUNDSCAPE
        </h3>
      </div>
      <p className="text-[11px] leading-relaxed text-slate-500">
        访客进站默认开启（浏览器拦截自动播放时，在访客第一次点击或按键时开始），访客在喇叭面板里关掉后会被记住。支持 MP3 / Ogg / M4A / WAV，单个 ≤ 15MB（建议 128–192 kbps MP3）。
        请只上传你有权公开播放的音频。访客面板不显示单曲名，只显示当前时段和下面这行音乐说明。
      </p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
          <input type="checkbox" checked={config.enabled} onChange={(e) => setConfig({ ...config, enabled: e.target.checked })} />
          启用音景
        </label>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={config.fallbackVoices}
            onChange={(e) => setConfig({ ...config, fallbackVoices: e.target.checked })}
          />
          未上传时用兜底音色
        </label>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={config.cuesEnabled}
            onChange={(e) => setConfig({ ...config, cuesEnabled: e.target.checked })}
          />
          点击 / 换站提示音
        </label>
        {volume('musicVolume', '音乐音量')}
        {volume('ambienceVolume', '环境音量')}
        {volume('sfxVolume', '列车音量')}
        {volume('cueVolume', '提示音音量')}
      </div>

      <p className="-mt-2 text-[11px] text-slate-400">
        「列车音量」只管列车驶过和换站呼啸；点击天空、发车旋律、到站叮咚归「提示音音量」。这四个音量是访客页面的默认混音，保存后生效（访客端最多 5 分钟缓存），访客还能在喇叭面板里再调大调小。下面的试听也按这里的音量 × 单曲音量修正播放。
      </p>

      <div>
        <label className={LABEL_CLASS}>音乐说明（显示在访客音景面板底部）</label>
        <input
          className={INPUT_CLASS}
          maxLength={120}
          placeholder="音乐由 Gemini (Lyria) 生成"
          value={config.musicCredit}
          onChange={(e) => setConfig({ ...config, musicCredit: e.target.value })}
        />
      </div>

      <div className="space-y-3">
        <p className="text-xs font-semibold text-slate-700">
          背景音乐歌单（每个时段建议 3–4 首、最多 {MAX_PLAYLIST_TRACKS} 首；整首播放，结尾约 7 秒交叉淡入下一首，随机顺序不连放同一首）
        </p>
        {SOUNDSCAPE_PERIODS.map((period) => {
          const meta = PERIOD_META[period];
          const list = config.playlists[period];
          const move = (i: number, d: -1 | 1) => {
            const next = [...list];
            const [item] = next.splice(i, 1);
            next.splice(i + d, 0, item);
            setPlaylist(period, next);
          };
          return (
            <div key={period} className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-800">
                  {meta.label}
                  <span className="ml-2 text-[11px] font-normal text-slate-500">
                    {meta.hint} · {list.length} 首
                  </span>
                </p>
                <label className={`${BTN_GHOST} cursor-pointer ${list.length >= MAX_PLAYLIST_TRACKS ? 'pointer-events-none opacity-50' : ''}`}>
                  {uploading === period ? <Upload className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  {uploading === period ? '上传中…' : '添加曲子（可多选）'}
                  <input
                    type="file"
                    multiple
                    accept={ACCEPT_AUDIO}
                    className="hidden"
                    disabled={uploading !== null || list.length >= MAX_PLAYLIST_TRACKS}
                    onChange={(e) => {
                      void onPickPlaylist(period, e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              {list.length === 0 ? (
                <p className="text-[11px] text-slate-400">还没有曲子：这个时段会借用最接近时段的歌单，全部为空则不放音乐。</p>
              ) : (
                <ol className="space-y-2">
                  {list.map((t, i) => {
                    const id = `${period}-${i}`;
                    return (
                      <li key={`${t.key}-${i}`} className="rounded-lg border border-slate-200 bg-white p-2.5">
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <span className="font-mono-tech text-[10px] text-slate-400">
                            #{String(i + 1).padStart(2, '0')} · {t.key.split('/').pop()}
                          </span>
                          <div className="flex items-center gap-1">
                            <button type="button" className={BTN_GHOST} onClick={() => preview(id, t.key)}>
                              {playing === id ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                            </button>
                            <button type="button" className={BTN_GHOST} disabled={i === 0} onClick={() => move(i, -1)} aria-label="上移">
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              className={BTN_GHOST}
                              disabled={i === list.length - 1}
                              onClick={() => move(i, 1)}
                              aria-label="下移"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              className={BTN_GHOST}
                              onClick={() => setPlaylist(period, list.filter((_, j) => j !== i))}
                              title="移出歌单（文件仍保留在 R2 图库，可在那里删除）"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <TrackFields
                          track={t}
                          showCredit={false}
                          onChange={(patch) => setPlaylist(period, list.map((x, j) => (j === i ? { ...x, ...patch } : x)))}
                        />
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          );
        })}
      </div>

      <div className="space-y-3">
        {AMB_SLOTS.map((slot) => {
          const meta = SLOT_META[slot];
          const t = config.tracks[slot];
          return (
            <div key={slot}>
              {meta.group ? <p className="mt-2 mb-2 text-xs font-semibold text-slate-700">{meta.group}</p> : null}
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-800">
                    {meta.label} <span className="font-mono-tech text-[10px] font-normal text-slate-400">{slot}</span>
                    <span className="ml-2 text-[11px] font-normal text-slate-500">{meta.hint}</span>
                  </p>
                  <div className="flex items-center gap-1.5">
                    {t.key ? (
                      <>
                        <button type="button" className={BTN_GHOST} onClick={() => preview(slot, t.key)}>
                          {playing === slot ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                          试听
                        </button>
                        <button
                          type="button"
                          className={BTN_GHOST}
                          onClick={() => patchTrack(slot, { key: '' })}
                          title="清空槽位（文件仍保留在 R2 图库，可在那里删除）"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> 清空
                        </button>
                      </>
                    ) : null}
                    <label className={`${BTN_GHOST} cursor-pointer`}>
                      <Upload className="h-3.5 w-3.5" />
                      {uploading === slot ? '上传中…' : t.key ? '替换' : '上传'}
                      <input
                        type="file"
                        accept={ACCEPT_AUDIO}
                        className="hidden"
                        disabled={uploading !== null}
                        onChange={(e) => {
                          void onPickSlot(slot, e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
                {t.key ? (
                  <TrackFields track={t} showCredit onChange={(patch) => patchTrack(slot, patch)} />
                ) : (
                  <p className="text-[11px] text-slate-400">
                    {config.fallbackVoices ? '未上传：使用内置兜底音色。' : '未上传：静音。'}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <button type="button" className={BTN_PRIMARY} disabled={busy || uploading !== null} onClick={() => void save()}>
        <Save className="h-4 w-4" /> 保存音景
      </button>
    </div>
  );
}
