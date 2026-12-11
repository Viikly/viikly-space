import { Music2, Pause, Play, Save, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  type MediaAssetItem,
  SOUNDSCAPE_SLOTS,
  type SoundscapeConfig,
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

type Notify = (msg: string, isError?: boolean) => void;

const SLOT_META: Record<SoundscapeSlot, { label: string; hint: string; group: string }> = {
  'music-dawn': { label: '清晨', hint: '约 5:00–9:30，对应晨光底图', group: '背景音乐（随天空时段交叉淡化，建议可循环的 2–4 分钟曲子）' },
  'music-noon': { label: '正午', hint: '约 9:30–15:30', group: '' },
  'music-dusk': { label: '黄昏', hint: '约 15:30–21:00', group: '' },
  'music-night': { label: '夜晚', hint: '约 21:00–5:00', group: '' },
  'amb-rain': { label: '雨声', hint: '太阳雨 / 实况下雨时，可无缝循环', group: '环境音（不上传则使用浏览器内置的兜底音色）' },
  'amb-day': { label: '白天：风与鸟', hint: '晴天白天的底噪', group: '' },
  'amb-night': { label: '夜晚：虫鸣与夜风', hint: '入夜后的底噪', group: '' },
  'sfx-train-pass': { label: '列车驶过', hint: '首页高架列车经过，录音中点会对齐“车在面前”的时刻', group: '列车事件音' },
  'sfx-train-arrive': { label: '换站穿屏', hint: '切换站台时的列车呼啸，约 1–2 秒', group: '' },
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

/**
 * 音景（#91）：每个槽位上传一段音频到 R2，并登记标题、署名、许可与来源。
 * 仓库开源，不内置任何音频；这里填的信息会显示在访客的音景面板里。
 */
export function SoundscapeEditor({ onNotify }: { onNotify: Notify }) {
  const [config, setConfig] = useState<SoundscapeConfig | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<SoundscapeSlot | null>(null);
  const [playing, setPlaying] = useState<SoundscapeSlot | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    apiRequest<SoundscapeConfig>('/api/admin/config/soundscape')
      .then(setConfig)
      .catch((err) => onNotify(errMsg(err, '读取音景配置失败'), true));
    return () => audioRef.current?.pause();
  }, [onNotify]);

  if (!config) return null;

  const patchTrack = (slot: SoundscapeSlot, patch: Partial<SoundscapeTrack>) => {
    setConfig({ ...config, tracks: { ...config.tracks, [slot]: { ...config.tracks[slot], ...patch } } });
  };

  const save = async (next = config) => {
    setBusy(true);
    try {
      const saved = await apiRequest<SoundscapeConfig>('/api/admin/config/soundscape', {
        method: 'PUT',
        body: JSON.stringify(next),
      });
      setConfig(saved);
      onNotify('音景已保存（访客端最多 5 分钟后生效）');
    } catch (err) {
      onNotify(errMsg(err, '保存失败'), true);
    } finally {
      setBusy(false);
    }
  };

  const onPick = async (slot: SoundscapeSlot, file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_AUDIO_BYTES) {
      onNotify('音频需小于 15MB，可先转成 128–192 kbps 的 MP3 / Ogg', true);
      return;
    }
    setUploading(slot);
    try {
      const asset = await uploadAudio(file);
      const title = config.tracks[slot].title || file.name.replace(/\.[^.]+$/, '').slice(0, 80);
      const next = {
        ...config,
        tracks: { ...config.tracks, [slot]: { ...config.tracks[slot], key: asset.filename, title } },
      };
      setConfig(next);
      onNotify('已上传，记得填写署名与许可后保存');
    } catch (err) {
      onNotify(errMsg(err, '上传失败'), true);
    } finally {
      setUploading(null);
    }
  };

  const preview = (slot: SoundscapeSlot) => {
    const key = config.tracks[slot].key;
    audioRef.current?.pause();
    if (playing === slot || !key) {
      setPlaying(null);
      return;
    }
    const el = new Audio(apiUrl(`/api/public/audio/${key}`));
    el.volume = 0.6;
    el.onended = () => setPlaying(null);
    void el.play().catch(() => setPlaying(null));
    audioRef.current = el;
    setPlaying(slot);
  };

  const volume = (key: 'musicVolume' | 'ambienceVolume' | 'sfxVolume', label: string) => (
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
        访客点右上角喇叭后才会加载。支持 MP3 / Ogg / M4A / WAV，单个 ≤ 15MB（建议 128–192 kbps MP3）。
        请只上传你有权公开播放的音频（自己的作品、CC0、CC BY 或明确允许网站使用的免版税曲），并如实填写署名与许可，
        CC BY 类作品的署名会显示在访客的音景面板里。
      </p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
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
        {volume('musicVolume', '音乐音量')}
        {volume('ambienceVolume', '环境音量')}
        {volume('sfxVolume', '列车音量')}
      </div>

      <div className="space-y-3">
        {SOUNDSCAPE_SLOTS.map((slot) => {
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
                        <button type="button" className={BTN_GHOST} onClick={() => preview(slot)}>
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
                        accept="audio/mpeg,audio/ogg,audio/mp4,audio/x-m4a,audio/wav,.mp3,.ogg,.m4a,.wav"
                        className="hidden"
                        disabled={uploading !== null}
                        onChange={(e) => {
                          void onPick(slot, e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
                {t.key ? (
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-5">
                    <div className="md:col-span-1">
                      <label className={LABEL_CLASS}>标题</label>
                      <input className={INPUT_CLASS} maxLength={80} value={t.title} onChange={(e) => patchTrack(slot, { title: e.target.value })} />
                    </div>
                    <div className="md:col-span-2">
                      <label className={LABEL_CLASS}>署名（作者 · 来源）</label>
                      <input className={INPUT_CLASS} maxLength={160} value={t.credit} onChange={(e) => patchTrack(slot, { credit: e.target.value })} />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>许可</label>
                      <input className={INPUT_CLASS} maxLength={60} placeholder="CC0 / CC BY 4.0" value={t.license} onChange={(e) => patchTrack(slot, { license: e.target.value })} />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>音量修正 ×{t.gain.toFixed(2)}</label>
                      <input
                        type="range"
                        min={0}
                        max={200}
                        value={Math.round(t.gain * 100)}
                        onChange={(e) => patchTrack(slot, { gain: Number(e.target.value) / 100 })}
                        className="sound-slider mt-3 w-full"
                      />
                    </div>
                    <div className="md:col-span-5">
                      <label className={LABEL_CLASS}>来源链接</label>
                      <input className={INPUT_CLASS} maxLength={300} placeholder="https://…" value={t.sourceUrl} onChange={(e) => patchTrack(slot, { sourceUrl: e.target.value })} />
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400">
                    {slot.startsWith('music-') ? '未上传：该时段借用最接近时段的曲子，全部为空则不放音乐。' : config.fallbackVoices ? '未上传：使用内置兜底音色。' : '未上传：静音。'}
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
