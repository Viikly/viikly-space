import { Check, EyeOff, Plus, RefreshCw, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  type AdminInsightsPayload,
  COMPANION_TRIGGERS,
  type CompanionScript,
  type CompanionTrigger,
  type FriendLinkInput,
  type FriendLinkItem,
  type GitHubSyncStatus,
  type GuestbookAdminItem,
  type GuestbookStatus,
  type NowStatus,
  type NowStatusItem,
  type WeatherConfig,
  type WeatherSyncStatus,
} from '@viikly/shared';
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

function errMsg(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

function formatTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('zh-CN', { hour12: false });
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="rounded border-slate-300 text-sky-600"
      />
      <span>{label}</span>
    </label>
  );
}

// ==========================================
// 业务统计（#9）：显示在控制台顶部
// ==========================================
export function InsightsBar({ refreshKey }: { refreshKey: number }) {
  const [data, setData] = useState<AdminInsightsPayload | null>(null);

  useEffect(() => {
    apiRequest<AdminInsightsPayload>('/api/admin/insights')
      .then(setData)
      .catch(() => setData(null));
  }, [refreshKey]);

  if (!data) return null;
  const topView = data.notes.topByViews[0];
  const cards: Array<{ label: string; value: string; hint: string; tone?: string }> = [
    {
      label: '手记阅读 / 点赞',
      value: data.notes.available ? `${data.notes.totalViews} / ${data.notes.totalLikes}` : '未启用',
      hint: topView ? `最热：${topView.title}（${topView.views}）` : '暂无数据',
    },
    {
      label: '待审核留言',
      value: data.guestbook.available ? String(data.guestbook.pending) : '未迁移',
      hint: data.guestbook.available ? `已公开 ${data.guestbook.approved} · 已隐藏 ${data.guestbook.hidden}` : '需执行 D1 迁移 0002',
      tone: data.guestbook.pending > 0 ? 'text-amber-600' : undefined,
    },
    {
      label: '友链',
      value: data.friends.available ? `${data.friends.enabled} / ${data.friends.total}` : '未迁移',
      hint: '启用 / 全部',
    },
    {
      label: 'GitHub 快照',
      value: !data.github.configured ? '未配置' : data.github.lastError ? '同步失败' : '正常',
      hint: data.github.lastSuccessAt ? `上次成功 ${formatTime(data.github.lastSuccessAt)}` : '尚未同步',
      tone: data.github.lastError ? 'text-rose-600' : undefined,
    },
    {
      label: 'AI 向导今日用量',
      value: data.ai ? `${data.ai.today} / ${data.ai.limit}` : '未迁移',
      hint: data.ai ? `近 7 日 ${data.ai.last7Days.reduce((sum, d) => sum + d.count, 0)} 次` : '需执行 D1 迁移 0003',
    },
  ];

  return (
    <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
      {cards.map((c) => (
        <div key={c.label} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">{c.label}</p>
          <p className={`font-mono-tech mt-1 text-lg font-bold ${c.tone ?? 'text-slate-900'}`}>{c.value}</p>
          <p className="mt-0.5 truncate text-[11px] text-slate-400" title={c.hint}>
            {c.hint}
          </p>
        </div>
      ))}
    </div>
  );
}

// ==========================================
// NOW 状态 + GitHub 快照（#4）
// ==========================================
const EMPTY_NOW_ITEM: NowStatusItem = { label: '', value: '', url: '' };

export function NowEditor({ onNotify }: { onNotify: Notify }) {
  const [now, setNow] = useState<NowStatus | null>(null);
  const [github, setGithub] = useState<{ status: GitHubSyncStatus; snapshotFetchedAt: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [n, g] = await Promise.all([
      apiRequest<NowStatus>('/api/admin/config/now'),
      apiRequest<{ status: GitHubSyncStatus; snapshotFetchedAt: string }>('/api/admin/github/status'),
    ]);
    setNow(n);
    setGithub(g);
  }, []);

  useEffect(() => {
    load().catch((err) => onNotify(errMsg(err, '读取 NOW 失败'), true));
  }, [load, onNotify]);

  if (!now) return null;

  const updateItem = (idx: number, patch: Partial<NowStatusItem>) =>
    setNow({ ...now, items: now.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)) });

  const save = async () => {
    setBusy(true);
    try {
      const { updatedAt: _ignored, ...input } = now;
      const saved = await apiRequest<NowStatus>('/api/admin/config/now', {
        method: 'PUT',
        body: JSON.stringify({ ...input, items: input.items.filter((it) => it.label.trim() && it.value.trim()) }),
      });
      setNow(saved);
      onNotify('NOW 状态已保存，首页跑马灯与「沿線の今」将在 5 分钟内更新');
    } catch (err) {
      onNotify(errMsg(err, '保存失败'), true);
    } finally {
      setBusy(false);
    }
  };

  const refreshGithub = async () => {
    setBusy(true);
    try {
      await apiRequest('/api/admin/github/refresh', { method: 'POST' });
      onNotify('GitHub 快照已刷新');
    } catch (err) {
      onNotify(errMsg(err, '刷新失败'), true);
    } finally {
      await load().catch(() => undefined);
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className={`${CARD_CLASS} space-y-3 lg:col-span-2`}>
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-semibold text-slate-900">此刻状态 // NOW</h3>
          <span className="text-[11px] text-slate-400">上次更新 {formatTime(now.updatedAt)}</span>
        </div>
        <Toggle checked={now.enabled} onChange={(v) => setNow({ ...now, enabled: v })} label="在首页展示 NOW（关闭时跑马灯回退到个人档案状态）" />
        <div>
          <label className={LABEL_CLASS}>标题（≤ 80 字，跑马灯与发车标显示）</label>
          <input className={INPUT_CLASS} maxLength={80} value={now.headline} onChange={(e) => setNow({ ...now, headline: e.target.value })} />
        </div>
        <div>
          <label className={LABEL_CLASS}>正文（≤ 600 字）</label>
          <textarea rows={3} className={INPUT_CLASS} maxLength={600} value={now.body} onChange={(e) => setNow({ ...now, body: e.target.value })} />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-slate-600">条目（最多 8 条，如 Reading / Listening / Building）</label>
            <button
              type="button"
              className={BTN_GHOST}
              disabled={now.items.length >= 8}
              onClick={() => setNow({ ...now, items: [...now.items, { ...EMPTY_NOW_ITEM }] })}
            >
              <Plus className="h-3.5 w-3.5" /> 添加
            </button>
          </div>
          {now.items.map((item, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-2">
              <input className={`${INPUT_CLASS} col-span-3`} placeholder="Reading" maxLength={24} value={item.label} onChange={(e) => updateItem(idx, { label: e.target.value })} />
              <input className={`${INPUT_CLASS} col-span-4`} placeholder="内容" maxLength={80} value={item.value} onChange={(e) => updateItem(idx, { value: e.target.value })} />
              <input className={`${INPUT_CLASS} col-span-4`} placeholder="https://（可选）" maxLength={300} value={item.url} onChange={(e) => updateItem(idx, { url: e.target.value })} />
              <button
                type="button"
                aria-label="删除条目"
                className="col-span-1 flex items-center justify-center text-slate-400 hover:text-rose-600"
                onClick={() => setNow({ ...now, items: now.items.filter((_, i) => i !== idx) })}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <button type="button" className={BTN_PRIMARY} disabled={busy} onClick={() => void save()}>
          <Save className="h-4 w-4" /> 保存 NOW
        </button>
      </div>

      <div className={`${CARD_CLASS} space-y-3 text-xs text-slate-600`}>
        <h3 className="border-b border-slate-100 pb-3 text-sm font-semibold text-slate-900">GitHub 贡献快照</h3>
        {github ? (
          <>
            <p>
              配置：
              {github.status.configured ? (
                <span className="font-semibold text-emerald-600">已配置</span>
              ) : (
                <span className="font-semibold text-amber-600">未配置 GITHUB_TOKEN / GITHUB_LOGIN</span>
              )}
            </p>
            <p>上次尝试：{formatTime(github.status.lastAttemptAt)}</p>
            <p>上次成功：{formatTime(github.status.lastSuccessAt)}</p>
            <p>快照时间：{formatTime(github.snapshotFetchedAt)}</p>
            {github.status.lastError ? (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-rose-700">{github.status.lastError}</p>
            ) : null}
            <p className="text-slate-400">每 6 小时自动同步一次；手动刷新有冷却时间。</p>
            <button type="button" className={BTN_GHOST} disabled={busy || !github.status.configured} onClick={() => void refreshGithub()}>
              <RefreshCw className="h-3.5 w-3.5" /> 立即刷新
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}

// ==========================================
// 实况天气（#36）
// ==========================================
export function WeatherEditor({ onNotify }: { onNotify: Notify }) {
  const [config, setConfig] = useState<WeatherConfig | null>(null);
  const [status, setStatus] = useState<WeatherSyncStatus | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await apiRequest<{ config: WeatherConfig; status: WeatherSyncStatus }>('/api/admin/config/weather');
    setConfig(res.config);
    setStatus(res.status);
  }, []);

  useEffect(() => {
    load().catch((err) => onNotify(errMsg(err, '读取天气配置失败'), true));
  }, [load, onNotify]);

  if (!config) return null;

  const save = async () => {
    setBusy(true);
    try {
      const saved = await apiRequest<WeatherConfig>('/api/admin/config/weather', { method: 'PUT', body: JSON.stringify(config) });
      setConfig(saved);
      onNotify('天气配置已保存');
    } catch (err) {
      onNotify(errMsg(err, '保存失败'), true);
    } finally {
      setBusy(false);
    }
  };

  const refresh = async () => {
    setBusy(true);
    try {
      await apiRequest('/api/admin/weather/refresh', { method: 'POST' });
      onNotify('已从 Open-Meteo 拉取最新天气');
    } catch (err) {
      onNotify(errMsg(err, '刷新失败'), true);
    } finally {
      await load().catch(() => undefined);
      setBusy(false);
    }
  };

  return (
    <div className={`${CARD_CLASS} space-y-3`}>
      <h3 className="border-b border-slate-100 pb-3 text-sm font-semibold text-slate-900">实况天气 // LIVE WEATHER</h3>
      <Toggle checked={config.enabled} onChange={(v) => setConfig({ ...config, enabled: v })} label="启用实况天气（雨天自动切换首页雨景）" />
      <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
        隐私提示：只填城市中心或一个「虚构车站」所在城市的坐标，坐标会自动四舍五入到 0.01°（约 1 km），不要填写住址。
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={LABEL_CLASS}>公开显示的地点名</label>
          <input className={INPUT_CLASS} maxLength={40} value={config.label} placeholder="晴空海岸站" onChange={(e) => setConfig({ ...config, label: e.target.value })} />
        </div>
        <div>
          <label className={LABEL_CLASS}>纬度</label>
          <input type="number" step="0.01" min={-90} max={90} className={INPUT_CLASS} value={config.latitude} onChange={(e) => setConfig({ ...config, latitude: Number(e.target.value) || 0 })} />
        </div>
        <div>
          <label className={LABEL_CLASS}>经度</label>
          <input type="number" step="0.01" min={-180} max={180} className={INPUT_CLASS} value={config.longitude} onChange={(e) => setConfig({ ...config, longitude: Number(e.target.value) || 0 })} />
        </div>
      </div>
      {status ? (
        <p className="text-[11px] text-slate-500">
          上次成功 {formatTime(status.lastSuccessAt)} · 上次尝试 {formatTime(status.lastAttemptAt)}
          {status.lastError ? <span className="ml-2 text-rose-600">{status.lastError}</span> : null}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN_PRIMARY} disabled={busy} onClick={() => void save()}>
          <Save className="h-4 w-4" /> 保存天气配置
        </button>
        <button type="button" className={BTN_GHOST} disabled={busy || !config.enabled} onClick={() => void refresh()}>
          <RefreshCw className="h-3.5 w-3.5" /> 立即拉取
        </button>
      </div>
    </div>
  );
}

// ==========================================
// 情境台词（#45）
// ==========================================
const TRIGGER_LABELS: Record<CompanionTrigger, string> = {
  'first-visit': '首次来访',
  'return-visit': '回访（可用 {visits} {note}）',
  'long-absence': '久别重逢（{days}）',
  streak: '连续来访（{days}）',
  'early-morning': '清晨 5–9 点',
  daytime: '白天 9–17 点',
  evening: '傍晚 17–22 点',
  'late-night': '深夜',
  'friday-evening': '周五傍晚',
  weekend: '周末',
  'section-dwell': '在某站停留（{section}）',
  overshoot: '刚进站就滚到底',
  idle: '空闲',
  'tab-return': '切回标签页',
  'weather-rain': '实况下雨',
  'weather-snow': '实况下雪',
  'season-event': '季节事件（未上线）',
  'stamp-progress': '印章进度（未上线，{stamps}）',
};

export function CompanionEditor({ onNotify }: { onNotify: Notify }) {
  const [script, setScript] = useState<CompanionScript | null>(null);
  const [defaults, setDefaults] = useState<CompanionScript | null>(null);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const apply = (s: CompanionScript) => {
    setScript(s);
    setTexts(Object.fromEntries(COMPANION_TRIGGERS.map((t) => [t, (s.lines[t] ?? []).join('\n')])));
  };

  useEffect(() => {
    apiRequest<{ script: CompanionScript; defaults: CompanionScript }>('/api/admin/config/companion-script')
      .then((res) => {
        apply(res.script);
        setDefaults(res.defaults);
      })
      .catch((err) => onNotify(errMsg(err, '读取台词失败'), true));
  }, [onNotify]);

  if (!script) return null;

  const save = async () => {
    setBusy(true);
    try {
      const lines = Object.fromEntries(
        COMPANION_TRIGGERS.map((t) => [
          t,
          (texts[t] ?? '')
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean)
            .slice(0, 20),
        ])
      );
      const saved = await apiRequest<CompanionScript>('/api/admin/config/companion-script', {
        method: 'PUT',
        body: JSON.stringify({ ...script, lines }),
      });
      apply(saved);
      onNotify('情境台词已保存');
    } catch (err) {
      onNotify(errMsg(err, '保存失败'), true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`${CARD_CLASS} space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h3 className="text-sm font-semibold text-slate-900">情境台词 // COMPANION SCRIPT</h3>
        {defaults ? (
          <button type="button" className={BTN_GHOST} onClick={() => apply({ ...script, lines: defaults.lines })}>
            <RotateCcw className="h-3.5 w-3.5" /> 填入默认台词（保存后生效）
          </button>
        ) : null}
      </div>
      <p className="text-[11px] leading-relaxed text-slate-500">
        每行一句，每个情境最多 20 句、每句 ≤ 120 字，纯文本。可用占位符：{'{name}'} 站长名、{'{visits}'} 第几次乘车、{'{days}'} 天数、
        {'{note}'} 上次读的手记、{'{section}'} 当前站名；缺少对应信息的台词会自动跳过。
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <Toggle checked={script.enabled} onChange={(v) => setScript({ ...script, enabled: v })} label="启用情境台词" />
        <div>
          <label className={LABEL_CLASS}>全局冷却（秒，≥ 20）</label>
          <input type="number" min={20} max={600} className={INPUT_CLASS} value={script.cooldownSeconds} onChange={(e) => setScript({ ...script, cooldownSeconds: Number(e.target.value) || 20 })} />
        </div>
        <div>
          <label className={LABEL_CLASS}>空闲判定（秒）</label>
          <input type="number" min={15} max={600} className={INPUT_CLASS} value={script.idleSeconds} onChange={(e) => setScript({ ...script, idleSeconds: Number(e.target.value) || 60 })} />
        </div>
        <div>
          <label className={LABEL_CLASS}>久别天数</label>
          <input type="number" min={1} max={365} className={INPUT_CLASS} value={script.absenceDays} onChange={(e) => setScript({ ...script, absenceDays: Number(e.target.value) || 3 })} />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {COMPANION_TRIGGERS.map((t) => (
          <div key={t}>
            <label className={LABEL_CLASS}>
              {TRIGGER_LABELS[t]} <span className="font-mono-tech text-slate-400">{t}</span>
            </label>
            <textarea
              rows={2}
              className={`${INPUT_CLASS} text-xs`}
              value={texts[t] ?? ''}
              onChange={(e) => setTexts({ ...texts, [t]: e.target.value })}
            />
          </div>
        ))}
      </div>
      <button type="button" className={BTN_PRIMARY} disabled={busy} onClick={() => void save()}>
        <Save className="h-4 w-4" /> 保存台词
      </button>
    </div>
  );
}

// ==========================================
// 留言审核（#8）
// ==========================================
const STATUS_META: Record<GuestbookStatus, { label: string; cls: string }> = {
  PENDING: { label: '待审核', cls: 'border-amber-200 bg-amber-50 text-amber-700' },
  APPROVED: { label: '已公开', cls: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  HIDDEN: { label: '已隐藏', cls: 'border-slate-200 bg-slate-100 text-slate-500' },
};

export function GuestbookModeration({ onNotify, onChanged }: { onNotify: Notify; onChanged: () => void }) {
  const [filter, setFilter] = useState<GuestbookStatus | 'ALL'>('PENDING');
  const [items, setItems] = useState<GuestbookAdminItem[] | null>(null);
  const [replies, setReplies] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    const q = filter === 'ALL' ? '' : `?status=${filter}`;
    const res = await apiRequest<{ items: GuestbookAdminItem[] }>(`/api/admin/guestbook${q}`);
    setItems(res.items);
    setReplies(Object.fromEntries(res.items.map((i) => [i.id, i.reply])));
  }, [filter]);

  useEffect(() => {
    load().catch((err) => {
      setItems([]);
      onNotify(errMsg(err, '读取留言失败'), true);
    });
  }, [load, onNotify]);

  const moderate = async (id: number, body: { status?: GuestbookStatus; reply?: string }, okText: string) => {
    setBusyId(id);
    try {
      await apiRequest(`/api/admin/guestbook/${id}`, { method: 'PUT', body: JSON.stringify(body) });
      onNotify(okText);
      await load();
      onChanged();
    } catch (err) {
      onNotify(errMsg(err, '操作失败'), true);
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (id: number, isReply: boolean) => {
    if (!window.confirm(isReply ? '确定永久删除这条回复？' : '确定永久删除这条留言？它下面的访客回复也会一起删除。')) return;
    setBusyId(id);
    try {
      await apiRequest(`/api/admin/guestbook/${id}`, { method: 'DELETE' });
      onNotify(isReply ? '回复已删除' : '留言已删除');
      await load();
      onChanged();
    } catch (err) {
      onNotify(errMsg(err, '删除失败'), true);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className={`${CARD_CLASS} space-y-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h3 className="text-sm font-semibold text-slate-900">留言审核 // GUESTBOOK</h3>
        <div className="flex gap-1">
          {(['PENDING', 'APPROVED', 'HIDDEN', 'ALL'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold ${
                filter === f ? 'bg-sky-600 text-white' : 'border border-slate-200 text-slate-600 hover:border-sky-300'
              }`}
            >
              {f === 'ALL' ? '全部' : STATUS_META[f].label}
            </button>
          ))}
        </div>
      </div>
      {items === null ? null : items.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-400">没有留言</p>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id} className="rounded-lg border border-slate-100 bg-slate-50/60 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900">{item.nickname}</span>
                <span className="flex items-center gap-2 text-[11px] text-slate-400">
                  {formatTime(item.createdAt)}
                  <span className={`rounded border px-1.5 py-0.5 font-semibold ${STATUS_META[item.status].cls}`}>
                    {STATUS_META[item.status].label}
                  </span>
                </span>
              </div>
              {item.parent ? (
                <p className="mt-1.5 line-clamp-2 border-l-2 border-slate-200 pl-2 text-xs break-words text-slate-500">
                  回复 {item.parent.nickname}：{item.parent.content}
                  {item.parent.status !== 'APPROVED' ? '（原留言未公开，通过后暂不显示）' : ''}
                </p>
              ) : null}
              <p className="mt-1.5 text-sm break-words whitespace-pre-line text-slate-700">{item.content}</p>
              <textarea
                rows={2}
                maxLength={500}
                placeholder="以 Viikly 的名义回复（留空即不回复）"
                className={`${INPUT_CLASS} mt-2 text-xs`}
                value={replies[item.id] ?? ''}
                onChange={(e) => setReplies({ ...replies, [item.id]: e.target.value })}
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {item.status !== 'APPROVED' ? (
                  <button type="button" className={BTN_GHOST} disabled={busyId === item.id} onClick={() => void moderate(item.id, { status: 'APPROVED', reply: replies[item.id] ?? '' }, '已通过并公开')}>
                    <Check className="h-3.5 w-3.5 text-emerald-600" /> 通过
                  </button>
                ) : null}
                {item.status !== 'HIDDEN' ? (
                  <button type="button" className={BTN_GHOST} disabled={busyId === item.id} onClick={() => void moderate(item.id, { status: 'HIDDEN' }, '已隐藏')}>
                    <EyeOff className="h-3.5 w-3.5" /> 隐藏
                  </button>
                ) : null}
                <button type="button" className={BTN_GHOST} disabled={busyId === item.id || (replies[item.id] ?? '') === item.reply} onClick={() => void moderate(item.id, { reply: replies[item.id] ?? '' }, '回复已保存')}>
                  <Save className="h-3.5 w-3.5" /> 保存回复
                </button>
                <button type="button" className={`${BTN_GHOST} hover:border-rose-300 hover:text-rose-600`} disabled={busyId === item.id} onClick={() => void remove(item.id, item.parent !== null)}>
                  <Trash2 className="h-3.5 w-3.5" /> 删除
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ==========================================
// 星轨友链（#9）
// ==========================================
const EMPTY_FRIEND: FriendLinkInput = {
  name: '',
  url: 'https://',
  description: '',
  avatarUrl: '',
  enabled: true,
  sortOrder: 100,
  inRing: false,
  ringOrder: 100,
};

export function FriendsEditor({ onNotify, onChanged }: { onNotify: Notify; onChanged: () => void }) {
  const [items, setItems] = useState<FriendLinkItem[]>([]);
  const [form, setForm] = useState<FriendLinkInput>(EMPTY_FRIEND);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await apiRequest<{ items: FriendLinkItem[] }>('/api/admin/friends');
    setItems(res.items);
  }, []);

  useEffect(() => {
    load().catch((err) => onNotify(errMsg(err, '读取友链失败'), true));
  }, [load, onNotify]);

  const reset = () => {
    setEditingId(null);
    setForm(EMPTY_FRIEND);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest(editingId ? `/api/admin/friends/${editingId}` : '/api/admin/friends', {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify(form),
      });
      onNotify(editingId ? '友链已更新' : '友链已添加');
      reset();
      await load();
      onChanged();
    } catch (err) {
      onNotify(errMsg(err, '保存失败'), true);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: number) => {
    if (!window.confirm('确定删除这条友链？')) return;
    try {
      await apiRequest(`/api/admin/friends/${id}`, { method: 'DELETE' });
      onNotify('友链已删除');
      if (editingId === id) reset();
      await load();
      onChanged();
    } catch (err) {
      onNotify(errMsg(err, '删除失败'), true);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <form onSubmit={submit} className={`${CARD_CLASS} space-y-3`}>
        <h3 className="border-b border-slate-100 pb-3 text-sm font-semibold text-slate-900">
          {editingId ? '编辑友链' : '添加友链'} // ORBITAL LINKS
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLASS}>名称</label>
            <input required maxLength={40} className={INPUT_CLASS} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className={LABEL_CLASS}>网址（仅 https）</label>
            <input required maxLength={300} className={INPUT_CLASS} value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
          </div>
        </div>
        <div>
          <label className={LABEL_CLASS}>一句话介绍</label>
          <input maxLength={120} className={INPUT_CLASS} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div>
          <label className={LABEL_CLASS}>头像 URL（可选）</label>
          <input maxLength={500} className={INPUT_CLASS} value={form.avatarUrl} onChange={(e) => setForm({ ...form, avatarUrl: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLASS}>排序</label>
            <input type="number" className={INPUT_CLASS} value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) || 0 })} />
          </div>
          <div>
            <label className={LABEL_CLASS}>环线顺序</label>
            <input type="number" className={INPUT_CLASS} value={form.ringOrder} onChange={(e) => setForm({ ...form, ringOrder: Number(e.target.value) || 0 })} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Toggle checked={form.enabled} onChange={(v) => setForm({ ...form, enabled: v })} label="在终点站展示" />
          <Toggle checked={form.inRing} onChange={(v) => setForm({ ...form, inRing: v })} label="加入晴空環状線 webring" />
        </div>
        <div className="flex gap-2">
          <button type="submit" className={BTN_PRIMARY} disabled={busy}>
            <Save className="h-4 w-4" /> {editingId ? '保存修改' : '添加友链'}
          </button>
          {editingId ? (
            <button type="button" className={BTN_GHOST} onClick={reset}>
              取消编辑
            </button>
          ) : null}
        </div>
      </form>

      <div className={`${CARD_CLASS} space-y-2`}>
        <h3 className="border-b border-slate-100 pb-3 text-sm font-semibold text-slate-900">现有友链 ({items.length})</h3>
        {items.length === 0 ? <p className="py-6 text-center text-xs text-slate-400">还没有友链</p> : null}
        {items.map((item) => (
          <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">
                {item.name}
                {!item.enabled ? <span className="ml-1.5 text-[10px] text-slate-400">（已隐藏）</span> : null}
                {item.inRing ? (
                  <span className={`ml-1.5 text-[10px] ${item.ringStatus === 'down' ? 'text-rose-500' : 'text-emerald-600'}`}>
                    ◎ 环线 {item.ringStatus}
                  </span>
                ) : null}
              </p>
              <p className="truncate text-[11px] text-slate-500">{item.url}</p>
            </div>
            <div className="flex shrink-0 gap-1.5">
              <button
                type="button"
                className={BTN_GHOST}
                onClick={() => {
                  setEditingId(item.id);
                  setForm({
                    name: item.name,
                    url: item.url,
                    description: item.description,
                    avatarUrl: item.avatarUrl,
                    enabled: item.enabled,
                    sortOrder: item.sortOrder,
                    inRing: item.inRing,
                    ringOrder: item.ringOrder,
                  });
                }}
              >
                编辑
              </button>
              <button type="button" className={`${BTN_GHOST} hover:text-rose-600`} onClick={() => void remove(item.id)}>
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ==========================================
// 手记线网维护（#40）：迁移 0005 之后需要重建一次 [[slug]] 索引
// ==========================================
export function NoteLinksTool({ onNotify }: { onNotify: Notify }) {
  const [busy, setBusy] = useState(false);
  const rebuild = async () => {
    setBusy(true);
    try {
      await apiRequest('/api/admin/notes/links/rebuild', { method: 'POST' });
      onNotify('已重建手记双向链接索引');
    } catch (err) {
      onNotify(errMsg(err, '重建失败'), true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={`${CARD_CLASS} flex flex-wrap items-center justify-between gap-3`}>
      <div>
        <h3 className="text-sm font-semibold text-slate-900">手记双向链接索引</h3>
        <p className="mt-0.5 text-[11px] text-slate-500">
          保存手记时会自动更新；首次执行 D1 迁移 0005 或导入备份后，手动重建一次即可。
        </p>
      </div>
      <button type="button" className={BTN_GHOST} disabled={busy} onClick={() => void rebuild()}>
        <RefreshCw className="h-3.5 w-3.5" /> 重建索引
      </button>
    </div>
  );
}
