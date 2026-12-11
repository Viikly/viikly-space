import {
  CheckCircle2,
  DatabaseBackup,
  ExternalLink,
  KeyRound,
  LogOut,
  Save,
  ShieldCheck,
  Music2,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type {
  AdminSnapshotPayload,
  PortalConfig,
  ProfileConfig,
  SiteComplianceConfig,
} from '@viikly/shared';
import { apiUrl } from '../lib/api';
import { apiRequest, reconcileR2Media, uploadImageAsset } from './admin/adminApi';
import { SoundscapeEditor } from './admin/SoundscapeEditor';
import {
  CompanionEditor,
  FriendsEditor,
  GuestbookModeration,
  InsightsBar,
  NoteLinksTool,
  NowEditor,
  WeatherEditor,
} from './admin/LiveEditors';
import { NotesEditor } from './admin/NotesEditor';
import {
  ProjectsEditor,
  SkillsEditor,
  SocialsEditor,
  TimelineEditor,
} from './admin/ResourceEditors';

type AdminTab =
  | 'compliance'
  | 'profile'
  | 'projects'
  | 'notes'
  | 'skills'
  | 'timeline'
  | 'socials'
  | 'live'
  | 'companion'
  | 'soundscape'
  | 'community';

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition-colors focus:border-sky-400 focus:ring-2 focus:ring-sky-100';

const LABEL_CLASS = 'mb-1 block text-xs font-medium text-slate-600';

export default function ManagePortal() {
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [secretInput, setSecretInput] = useState('');
  const [authError, setAuthError] = useState('');

  const [snapshot, setSnapshot] = useState<AdminSnapshotPayload | null>(null);
  const [compliance, setCompliance] = useState<SiteComplianceConfig | null>(null);
  const [portal, setPortal] = useState<PortalConfig | null>(null);
  const [profile, setProfile] = useState<ProfileConfig | null>(null);
  const [rolesText, setRolesText] = useState('');
  const [dialoguesText, setDialoguesText] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('projects');
  const [mascotPreviewError, setMascotPreviewError] = useState(false);
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);
  const [insightsKey, setInsightsKey] = useState(0);
  const bumpInsights = useCallback(() => setInsightsKey((k) => k + 1), []);

  const notify = useCallback((text: string, isError = false) => {
    setNotice({ text, isError });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  }, []);

  const loadSnapshot = useCallback(async () => {
    const data = await apiRequest<AdminSnapshotPayload>('/api/admin/snapshot');
    setSnapshot(data);
    setCompliance(data.compliance);
    setPortal(data.portal);
    setProfile(data.profile);
    setRolesText(data.profile.roles.join(', '));
    setDialoguesText((data.profile.dialogues || []).join('\n'));
  }, []);

  useEffect(() => {
    document.title = 'Viikly Console // Stealth Admin';
    apiRequest<{ authenticated: boolean }>('/api/admin/auth/me')
      .then(async (res) => {
        setAuthenticated(res.authenticated);
        if (res.authenticated) {
          await loadSnapshot();
        }
      })
      .catch(() => setAuthenticated(false))
      .finally(() => setChecking(false));
  }, [loadSnapshot]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      await apiRequest('/api/admin/auth/login', {
        method: 'POST',
        body: JSON.stringify({ secret: secretInput }),
      });
      setSecretInput('');
      setAuthenticated(true);
      await loadSnapshot();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : '验证失败');
    }
  };

  const handleLogout = async () => {
    await apiRequest('/api/admin/auth/logout', { method: 'POST' }).catch(() => undefined);
    setAuthenticated(false);
    setSnapshot(null);
  };

  const saveComplianceAndPortal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!compliance || !portal) return;
    try {
      await apiRequest('/api/admin/config/compliance', {
        method: 'PUT',
        body: JSON.stringify(compliance),
      });
      await apiRequest('/api/admin/config/portal', {
        method: 'PUT',
        body: JSON.stringify(portal),
      });
      notify('主站视觉与站点配置已保存，viikly.com 与 me.viikly.com 已同步生效');
      await loadSnapshot();
    } catch (err) {
      notify(err instanceof Error ? err.message : '保存失败', true);
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const payload: ProfileConfig = {
      ...profile,
      roles: rolesText
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean),
      dialogues: dialoguesText
        .split('\n')
        .map((d) => d.trim())
        .filter(Boolean),
    };
    try {
      await apiRequest('/api/admin/config/profile', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      notify('个人档案已更新');
      await loadSnapshot();
    } catch (err) {
      notify(err instanceof Error ? err.message : '保存失败', true);
    }
  };

  const handleMascotUpload = async (file: File | undefined) => {
    if (!file || !profile) return;
    try {
      const asset = await uploadImageAsset(file);
      setMascotPreviewError(false);
      setProfile({
        ...profile,
        mascotImageUrl: asset.url,
      });
      setSnapshot((prev) => (prev ? { ...prev, media: [asset, ...prev.media] } : prev));
      notify('看板娘立绘已上传至 R2，请点击「保存个人档案」生效');
    } catch (err) {
      notify(err instanceof Error ? err.message : '立绘上传失败', true);
    }
  };

  const handleClearMascotImage = () => {
    if (!profile) return;
    setMascotPreviewError(false);
    setProfile({
      ...profile,
      mascotImageUrl: '',
    });
    notify('已清空立绘图片，请点击「保存个人档案」恢复默认 Observatory Companion 向导');
  };

  const handleDeleteMedia = async (filename: string) => {
    try {
      await apiRequest(`/api/admin/uploads?key=${encodeURIComponent(filename)}`, {
        method: 'DELETE',
      });
      notify(`已清理 R2 图片 ${filename}`);
      await loadSnapshot();
    } catch (err) {
      notify(err instanceof Error ? err.message : '删除图片失败', true);
    }
  };

  const handleRestoreBackup = async (file: File | undefined) => {
    if (!file) return;
    if (!window.confirm('确认使用该 JSON 备份全量覆盖当前 D1 数据？（此操作不可撤销）')) {
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      await apiRequest('/api/admin/restore', {
        method: 'POST',
        body: JSON.stringify(parsed),
      });
      notify('JSON 备份已原子恢复至 D1');
      await loadSnapshot();
    } catch (err) {
      notify(err instanceof Error ? err.message : '备份恢复失败', true);
    }
  };

  const handleReconcileR2 = async () => {
    try {
      const res = await reconcileR2Media();
      if (res.orphanedInR2.length === 0 && res.missingInR2.length === 0) {
        notify(`R2 一致性检查通过：D1 与 R2 共 ${res.totalInDb} 项资源完全对齐`);
      } else {
        notify(
          `发现差异：R2 孤儿对象 ${res.orphanedInR2.length} 项，D1 缺失对象 ${res.missingInR2.length} 项`,
          true
        );
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : '一致性检查失败', true);
    }
  };

  if (checking) {
    return (
      <div className="font-mono-tech flex min-h-screen items-center justify-center text-xs text-slate-500">
        VERIFYING SESSION...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-lg"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="font-mono-tech text-[11px] font-semibold tracking-widest text-sky-600">
                STEALTH CONSOLE
              </p>
              <h1 className="text-lg font-bold text-slate-900">Viikly 隐藏管理终端</h1>
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            请输入服务端环境变量 <code className="rounded bg-slate-100 px-1 py-0.5">ADMIN_SECRET</code>{' '}
            对应的管理密钥。连续 5 次输错将自动触发 15 分钟 IP 锁定。
          </p>

          <div className="mt-5">
            <label className={LABEL_CLASS}>管理员密钥</label>
            <div className="relative">
              <KeyRound className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                required
                type="password"
                autoFocus
                value={secretInput}
                onChange={(e) => setSecretInput(e.target.value)}
                placeholder="输入 ADMIN_SECRET"
                className={`${INPUT_CLASS} pl-9`}
              />
            </div>
          </div>

          {authError ? (
            <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {authError}
            </p>
          ) : null}

          <button
            type="submit"
            className="mt-5 w-full rounded-lg bg-sky-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-700"
          >
            验证并进入控制台
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-14">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-600 text-xs font-bold text-white">
              V
            </span>
            <div>
              <p className="font-mono-tech text-xs font-bold text-slate-900">
                VIIKLY // MANAGE PORTAL
              </p>
              <p className="text-[11px] text-slate-500">双站联动实时控制台 (Cloudflare D1 + R2)</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-sky-300 hover:text-sky-700"
            >
              <span>预览主页</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a
              href={apiUrl('/api/admin/backup')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-medium text-sky-700 hover:bg-sky-100"
            >
              <DatabaseBackup className="h-3.5 w-3.5" />
              <span>导出 JSON 备份</span>
            </a>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-sky-300 hover:text-sky-700">
              <Upload className="h-3.5 w-3.5" />
              <span>导入 JSON 恢复</span>
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  void handleRestoreBackup(file);
                  e.target.value = '';
                }}
              />
            </label>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>退出</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto mt-6 max-w-6xl px-4 sm:px-6">
        {notice ? (
          <div
            className={`mb-5 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
              notice.isError
                ? 'border-rose-200 bg-rose-50 text-rose-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice.text}</span>
          </div>
        ) : null}

        <InsightsBar refreshKey={insightsKey} />

        {/* Navigation Tabs */}
        <div className="mb-6 flex flex-wrap gap-2">
          {(
            [
              ['projects', '项目矩阵 & 传送门同步'],
              ['notes', '学习手记 (Markdown)'],
              ['compliance', '站点信息 & 主站文案'],
              ['profile', '个人档案 & 实时状态'],
              ['skills', '技能栈'],
              ['timeline', '时间线履历'],
              ['socials', '社交渠道 & R2 图库'],
              ['live', 'NOW · GitHub · 天气'],
              ['companion', '情境台词'],
              ['soundscape', '音景'],
              ['community', '留言审核 & 友链'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                activeTab === key
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-sky-300 hover:text-sky-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab === 'projects' && snapshot ? (
          <ProjectsEditor items={snapshot.projects} onNotify={notify} onRefresh={loadSnapshot} />
        ) : null}

        {activeTab === 'notes' && snapshot ? (
          <NotesEditor items={snapshot.notes} onNotify={notify} onRefresh={loadSnapshot} />
        ) : null}

        {activeTab === 'compliance' && compliance && portal ? (
          <form
            onSubmit={saveComplianceAndPortal}
            className="grid grid-cols-1 gap-6 lg:grid-cols-2"
          >
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="border-b border-slate-100 pb-3 text-sm font-semibold text-slate-900">
                站点基础信息（双站底部同步）
              </h2>
              <div>
                <label className={LABEL_CLASS}>站点显示名称</label>
                <input
                  required
                  className={INPUT_CLASS}
                  value={compliance.siteName}
                  onChange={(e) => setCompliance({ ...compliance, siteName: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS}>版权归属人</label>
                  <input
                    required
                    className={INPUT_CLASS}
                    value={compliance.copyrightOwner}
                    onChange={(e) =>
                      setCompliance({ ...compliance, copyrightOwner: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>建站上线日期 (YYYY-MM-DD)</label>
                  <input
                    required
                    className={INPUT_CLASS}
                    value={compliance.siteLaunchDate}
                    onChange={(e) =>
                      setCompliance({ ...compliance, siteLaunchDate: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="space-y-3 border-t border-slate-100 pt-4">
                <h3 className="text-xs font-semibold text-slate-800">
                  开源仓库入口（GitHub Open-Source Links）
                </h3>
                <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(compliance.showOpenSourceLinks)}
                    onChange={(e) =>
                      setCompliance({ ...compliance, showOpenSourceLinks: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                  />
                  <span>
                    在公开页面展示 GitHub 开源仓库入口（建议确认仓库已转为 Public 后再启用）
                  </span>
                </label>
                <div>
                  <label className={LABEL_CLASS}>开源仓库地址</label>
                  <input
                    type="url"
                    placeholder="https://github.com/Viikly/viikly-space"
                    className={INPUT_CLASS}
                    value={compliance.openSourceUrl ?? ''}
                    onChange={(e) =>
                      setCompliance({ ...compliance, openSourceUrl: e.target.value })
                    }
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="border-b border-slate-100 pb-3 text-sm font-semibold text-slate-900">
                主域名 viikly.com 晴空传送门文案
              </h2>
              <div>
                <label className={LABEL_CLASS}>顶部眉标 (Eyebrow)</label>
                <input
                  required
                  className={INPUT_CLASS}
                  value={portal.eyebrow}
                  onChange={(e) => setPortal({ ...portal, eyebrow: e.target.value })}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>主标题</label>
                <input
                  required
                  className={INPUT_CLASS}
                  value={portal.headline}
                  onChange={(e) => setPortal({ ...portal, headline: e.target.value })}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>副标题引言</label>
                <textarea
                  rows={2}
                  required
                  className={INPUT_CLASS}
                  value={portal.subheadline}
                  onChange={(e) => setPortal({ ...portal, subheadline: e.target.value })}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>补充轻语</label>
                <input
                  className={INPUT_CLASS}
                  value={portal.ambientNote}
                  onChange={(e) => setPortal({ ...portal, ambientNote: e.target.value })}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>左上角坐标标签</label>
                <input
                  className={INPUT_CLASS}
                  value={portal.coordLabel}
                  onChange={(e) => setPortal({ ...portal, coordLabel: e.target.value })}
                />
              </div>

              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-600 py-2.5 text-sm font-semibold text-white hover:bg-sky-700"
              >
                <Save className="h-4 w-4" />
                <span>保存基础与主站配置</span>
              </button>
            </div>
          </form>
        ) : null}

        {activeTab === 'profile' && profile ? (
          <form
            onSubmit={saveProfile}
            className="mx-auto max-w-3xl space-y-4 rounded-xl border border-slate-200 bg-white p-6"
          >
            <h2 className="border-b border-slate-100 pb-3 text-sm font-semibold text-slate-900">
              me.viikly.com 个人档案与状态遥测
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className={LABEL_CLASS}>昵称</label>
                <input
                  required
                  className={INPUT_CLASS}
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Handle</label>
                <input
                  required
                  className={INPUT_CLASS}
                  value={profile.handle}
                  onChange={(e) => setProfile({ ...profile, handle: e.target.value })}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>FUI 编号</label>
                <input
                  required
                  className={INPUT_CLASS}
                  value={profile.codeId}
                  onChange={(e) => setProfile({ ...profile, codeId: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className={LABEL_CLASS}>角色标签 (英文逗号分隔)</label>
              <input
                className={INPUT_CLASS}
                value={rolesText}
                onChange={(e) => setRolesText(e.target.value)}
              />
            </div>

            <div>
              <label className={LABEL_CLASS}>个人简介</label>
              <textarea
                rows={3}
                required
                className={INPUT_CLASS}
                value={profile.bio}
                onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className={LABEL_CLASS}>在线状态灯</label>
                <select
                  className={INPUT_CLASS}
                  value={profile.statusState}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      statusState: e.target.value as ProfileConfig['statusState'],
                    })
                  }
                >
                  <option value="ONLINE">ONLINE</option>
                  <option value="BUILDING">BUILDING</option>
                  <option value="AWAY">AWAY</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={LABEL_CLASS}>当前状态文案</label>
                <input
                  className={INPUT_CLASS}
                  value={profile.statusText}
                  onChange={(e) => setProfile({ ...profile, statusText: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className={LABEL_CLASS}>所在地 / 时区</label>
                <input
                  className={INPUT_CLASS}
                  value={profile.location}
                  onChange={(e) => setProfile({ ...profile, location: e.target.value })}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>座右铭</label>
                <input
                  className={INPUT_CLASS}
                  value={profile.motto}
                  onChange={(e) => setProfile({ ...profile, motto: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-4 rounded-xl border border-sky-100 bg-sky-50/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-100 pb-2.5">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">
                    看板娘 / 站点向导模块（Mascot &amp; Guide）
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    留空立绘 URL 或图片加载失败时自动展示默认 Observatory Companion 晴空棱镜向导；已预留 Phase 2 智能向导扩展结构。
                  </p>
                </div>
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-sky-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={profile.mascotEnabled ?? true}
                    onChange={(e) => setProfile({ ...profile, mascotEnabled: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                  />
                  <span>启用看板娘展示</span>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className={LABEL_CLASS}>看板娘名称 / 气泡角标</label>
                  <input
                    className={INPUT_CLASS}
                    placeholder="Observatory Guide"
                    value={profile.mascotName ?? ''}
                    onChange={(e) => setProfile({ ...profile, mascotName: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>立绘图片 URL（支持直接上传至 R2 或清空恢复默认向导）</label>
                  <div className="flex flex-wrap gap-2">
                    <input
                      className={`${INPUT_CLASS} min-w-[180px] flex-1`}
                      placeholder="留空则展示默认 Observatory Companion 晴空棱镜向导"
                      value={profile.mascotImageUrl ?? ''}
                      onChange={(e) => {
                        setMascotPreviewError(false);
                        setProfile({
                          ...profile,
                          mascotImageUrl: e.target.value,
                        });
                      }}
                    />
                    <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-sky-200 bg-white px-3 py-2 text-xs font-medium text-sky-700 hover:bg-sky-50">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{profile.mascotImageUrl ? '替换立绘' : '上传立绘'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="hidden"
                        onChange={(e) => handleMascotUpload(e.target.files?.[0])}
                      />
                    </label>
                    {profile.mascotImageUrl ? (
                      <button
                        type="button"
                        onClick={handleClearMascotImage}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>删除立绘</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-lg border border-slate-200/80 bg-white p-3">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-sky-100 bg-sky-50/70">
                  {profile.mascotImageUrl && !mascotPreviewError ? (
                    <img
                      src={profile.mascotImageUrl}
                      alt="看板娘预览"
                      onError={() => setMascotPreviewError(true)}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <span className="font-mono-tech text-center text-[10px] font-semibold text-sky-600">
                      GUIDE
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-600">
                  {profile.mascotImageUrl ? (
                    mascotPreviewError ? (
                      <span className="font-medium text-amber-600">
                        当前立绘 URL 无法加载，前台将自动回退展示默认 Observatory Companion 晴空棱镜向导。
                      </span>
                    ) : (
                      <span>已配置自定义立绘，前台将以居中/底对齐方式融合于晴空光环中展示。</span>
                    )
                  ) : (
                    <span>当前未配置自定义立绘，前台将展示正式默认的 Observatory Companion 晴空棱镜向导。</span>
                  )}
                </div>
              </div>

              <div>
                <label className={LABEL_CLASS}>
                  互动气泡台词（每行一条，最多 20 条）
                </label>
                <textarea
                  rows={5}
                  className={INPUT_CLASS}
                  value={dialoguesText}
                  onChange={(e) => setDialoguesText(e.target.value)}
                  placeholder="每行输入一条点击看板娘后弹出的互动气泡台词..."
                />
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-600 py-2.5 text-sm font-semibold text-white hover:bg-sky-700"
            >
              <Save className="h-4 w-4" />
              <span>保存个人档案</span>
            </button>
          </form>
        ) : null}

        {activeTab === 'live' ? (
          <div className="space-y-6">
            <NowEditor onNotify={notify} />
            <WeatherEditor onNotify={notify} />
            <NoteLinksTool onNotify={notify} />
          </div>
        ) : null}

        {activeTab === 'companion' ? <CompanionEditor onNotify={notify} /> : null}

        {activeTab === 'soundscape' ? <SoundscapeEditor onNotify={notify} /> : null}

        {activeTab === 'community' ? (
          <div className="space-y-6">
            <GuestbookModeration onNotify={notify} onChanged={bumpInsights} />
            <FriendsEditor onNotify={notify} onChanged={bumpInsights} />
          </div>
        ) : null}

        {activeTab === 'skills' && snapshot ? (
          <SkillsEditor items={snapshot.skills} onNotify={notify} onRefresh={loadSnapshot} />
        ) : null}

        {activeTab === 'timeline' && snapshot ? (
          <TimelineEditor items={snapshot.timeline} onNotify={notify} onRefresh={loadSnapshot} />
        ) : null}

        {activeTab === 'socials' && snapshot ? (
          <div className="space-y-8">
            <SocialsEditor items={snapshot.socials} onNotify={notify} onRefresh={loadSnapshot} />

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  R2 图床资源库 ({snapshot.media.length})
                </h3>
                <button
                  type="button"
                  onClick={handleReconcileR2}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-sky-300 hover:text-sky-700"
                >
                  R2 一致性检查
                </button>
              </div>
              {snapshot.media.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">暂无已上传的 R2 图片资源</p>
              ) : (
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
                  {snapshot.media.map((m) => (
                    <div
                      key={m.id}
                      className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
                    >
                      {m.mimeType.startsWith('audio/') ? (
                        <div className="flex h-24 w-full flex-col items-center justify-center gap-1 bg-sky-50 text-sky-600">
                          <Music2 className="h-6 w-6" />
                          <span className="font-mono-tech max-w-full truncate px-2 text-[9px] text-slate-500">
                            {m.filename.split('/').pop()}
                          </span>
                        </div>
                      ) : (
                        <img src={m.url} alt={m.filename} className="h-24 w-full object-cover" />
                      )}
                      <div className="flex items-center justify-between gap-1 px-2 py-1.5 text-[10px] text-slate-500">
                        <span className="truncate">{Math.round(m.sizeBytes / 1024)}KB</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(m.url);
                              notify(`已复制链接：${m.url}`);
                            }}
                            className="text-sky-600 hover:text-sky-800"
                          >
                            复制
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMedia(m.filename)}
                            className="text-rose-500 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
