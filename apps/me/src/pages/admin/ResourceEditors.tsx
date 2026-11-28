import { Edit3, Plus, Trash2, Upload } from 'lucide-react';
import { useState } from 'react';
import type {
  ProjectInput,
  ProjectItem,
  SkillInput,
  SkillItem,
  SocialLinkInput,
  SocialLinkItem,
  TimelineInput,
  TimelineItem,
} from '@viikly/shared';
import { apiRequest, uploadImageAsset } from './adminApi';

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition-colors focus:border-sky-400 focus:ring-2 focus:ring-sky-100';

const LABEL_CLASS = 'mb-1 block text-xs font-medium text-slate-600';

interface NotifyProps {
  onNotify: (msg: string, isError?: boolean) => void;
  onRefresh: () => Promise<void>;
}

// ==========================================
// 1. Projects & Portal Sync Editor
// ==========================================
const EMPTY_PROJECT: ProjectInput = {
  slug: '',
  title: '',
  subdomainUrl: 'https://',
  subdomainLabel: '.viikly.com',
  summary: '',
  description: '',
  coverUrl: '',
  accentColor: '#0EA5E9',
  category: 'Web App',
  techTags: [],
  status: 'LIVE',
  showOnPortal: true,
  showOnMe: true,
  sortOrder: 50,
};

export function ProjectsEditor({
  items,
  onNotify,
  onRefresh,
}: NotifyProps & { items: ProjectItem[] }) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<ProjectInput>(EMPTY_PROJECT);
  const [tagsRaw, setTagsRaw] = useState('');
  const [busy, setBusy] = useState(false);

  const startEdit = (item: ProjectItem) => {
    setEditingId(item.id);
    setForm({
      slug: item.slug,
      title: item.title,
      subdomainUrl: item.subdomainUrl,
      subdomainLabel: item.subdomainLabel,
      summary: item.summary,
      description: item.description,
      coverUrl: item.coverUrl,
      accentColor: item.accentColor,
      category: item.category,
      techTags: item.techTags,
      status: item.status,
      showOnPortal: item.showOnPortal,
      showOnMe: item.showOnMe,
      sortOrder: item.sortOrder,
    });
    setTagsRaw(item.techTags.join(', '));
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_PROJECT);
    setTagsRaw('');
  };

  const handleCoverUpload = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const asset = await uploadImageAsset(file);
      setForm((prev) => ({ ...prev, coverUrl: asset.url }));
      onNotify(`封面已转码为 WebP 并上传: ${asset.filename}`);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '图片上传失败', true);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const payload: ProjectInput = {
      ...form,
      techTags: tagsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    try {
      if (editingId) {
        await apiRequest(`/api/admin/projects/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        onNotify('项目已更新，双站入口已同步');
      } else {
        await apiRequest('/api/admin/projects', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onNotify('新子域名项目已添加');
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '保存失败', true);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('确认删除该项目？')) return;
    setBusy(true);
    try {
      await apiRequest(`/api/admin/projects/${id}`, { method: 'DELETE' });
      if (editingId === id) resetForm();
      onNotify('项目已移除');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '删除失败', true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-semibold text-slate-900">
            {editingId ? `编辑项目 #${editingId}` : '新增子域名项目'}
          </h3>
          {editingId ? (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-slate-500 hover:text-sky-600"
            >
              取消编辑
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLASS}>Slug 标识 (小写字母)</label>
            <input
              required
              className={INPUT_CLASS}
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              placeholder="aster"
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>分类标签</label>
            <input
              required
              className={INPUT_CLASS}
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              placeholder="Web App"
            />
          </div>
        </div>

        <div>
          <label className={LABEL_CLASS}>项目名称</label>
          <input
            required
            className={INPUT_CLASS}
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Project Aster"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLASS}>子域名展示文本</label>
            <input
              required
              className={INPUT_CLASS}
              value={form.subdomainLabel}
              onChange={(e) => setForm({ ...form, subdomainLabel: e.target.value })}
              placeholder="aster.viikly.com"
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>完整跳转 URL</label>
            <input
              required
              type="url"
              className={INPUT_CLASS}
              value={form.subdomainUrl}
              onChange={(e) => setForm({ ...form, subdomainUrl: e.target.value })}
              placeholder="https://aster.viikly.com"
            />
          </div>
        </div>

        <div>
          <label className={LABEL_CLASS}>简短描述 (主站传送门 + 卡片通用)</label>
          <input
            required
            className={INPUT_CLASS}
            value={form.summary}
            onChange={(e) => setForm({ ...form, summary: e.target.value })}
          />
        </div>

        <div>
          <label className={LABEL_CLASS}>详细说明 (me.viikly.com 展示)</label>
          <textarea
            rows={2}
            className={INPUT_CLASS}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={LABEL_CLASS}>运行状态</label>
            <select
              className={INPUT_CLASS}
              value={form.status}
              onChange={(e) =>
                setForm({ ...form, status: e.target.value as ProjectInput['status'] })
              }
            >
              <option value="LIVE">LIVE</option>
              <option value="DEV">DEV</option>
              <option value="ARCHIVED">ARCHIVED</option>
            </select>
          </div>
          <div>
            <label className={LABEL_CLASS}>点缀色</label>
            <input
              type="color"
              className="h-[38px] w-full cursor-pointer rounded-lg border border-slate-200 bg-white p-1"
              value={form.accentColor}
              onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>排序权重</label>
            <input
              type="number"
              className={INPUT_CLASS}
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) || 0 })}
            />
          </div>
        </div>

        <div>
          <label className={LABEL_CLASS}>技术标签 (英文逗号分隔)</label>
          <input
            className={INPUT_CLASS}
            value={tagsRaw}
            onChange={(e) => setTagsRaw(e.target.value)}
            placeholder="React 19, TypeScript, SQLite"
          />
        </div>

        <div>
          <label className={LABEL_CLASS}>项目封面图 URL (可直接上传至 R2)</label>
          <div className="flex gap-2">
            <input
              className={INPUT_CLASS}
              value={form.coverUrl}
              onChange={(e) => setForm({ ...form, coverUrl: e.target.value })}
              placeholder="https://assets.viikly.com/uploads/... 或留空使用默认 FUI 图样"
            />
            <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-medium text-sky-700 hover:bg-sky-100">
              <Upload className="h-3.5 w-3.5" />
              <span>上传</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => handleCoverUpload(e.target.files?.[0])}
              />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap gap-4 rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs font-medium text-slate-700">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={form.showOnPortal}
              onChange={(e) => setForm({ ...form, showOnPortal: e.target.checked })}
              className="rounded border-slate-300 text-sky-600"
            />
            <span>展示在 viikly.com 主站传送门</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={form.showOnMe}
              onChange={(e) => setForm({ ...form, showOnMe: e.target.checked })}
              className="rounded border-slate-300 text-sky-600"
            />
            <span>展示在 me.viikly.com 项目墙</span>
          </label>
        </div>

        <button
          disabled={busy}
          type="submit"
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-700 disabled:opacity-60"
        >
          <Plus className="h-4 w-4" />
          <span>{editingId ? '保存项目修改' : '添加子域名项目'}</span>
        </button>
      </form>

      <div className="space-y-3 lg:col-span-7">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-tech text-xs font-semibold text-sky-600">
                  {item.subdomainLabel}
                </span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                  {item.status}
                </span>
                {item.showOnPortal ? (
                  <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-medium text-sky-700">
                    Portal
                  </span>
                ) : null}
                {item.showOnMe ? (
                  <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                    Me
                  </span>
                ) : null}
              </div>
              <p className="mt-1 font-semibold text-slate-900">{item.title}</p>
              <p className="mt-0.5 truncate text-xs text-slate-500">{item.summary}</p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => startEdit(item)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-sky-300 hover:text-sky-700"
              >
                <Edit3 className="h-3.5 w-3.5" />
                编辑
              </button>
              <button
                type="button"
                onClick={() => handleDelete(item.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                删除
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ==========================================
// 2. Skills Editor
// ==========================================
const EMPTY_SKILL: SkillInput = {
  category: 'Frontend',
  name: '',
  level: 4,
  badgeText: '',
  sortOrder: 50,
};

export function SkillsEditor({
  items,
  onNotify,
  onRefresh,
}: NotifyProps & { items: SkillItem[] }) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<SkillInput>(EMPTY_SKILL);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await apiRequest(`/api/admin/skills/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        onNotify('技能项已更新');
      } else {
        await apiRequest('/api/admin/skills', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        onNotify('新技能项已添加');
      }
      setEditingId(null);
      setForm(EMPTY_SKILL);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '操作失败', true);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/admin/skills/${id}`, { method: 'DELETE' });
      onNotify('技能项已删除');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '删除失败', true);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4"
      >
        <h3 className="border-b border-slate-100 pb-3 text-sm font-semibold text-slate-900">
          {editingId ? `编辑技能 #${editingId}` : '新增技能'}
        </h3>
        <div>
          <label className={LABEL_CLASS}>分组</label>
          <input
            required
            className={INPUT_CLASS}
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>技能名称</label>
          <input
            required
            className={INPUT_CLASS}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLASS}>熟练度 (1-5)</label>
            <input
              type="number"
              min={1}
              max={5}
              className={INPUT_CLASS}
              value={form.level}
              onChange={(e) => setForm({ ...form, level: Number(e.target.value) || 3 })}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>排序权重</label>
            <input
              type="number"
              className={INPUT_CLASS}
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) || 0 })}
            />
          </div>
        </div>
        <div>
          <label className={LABEL_CLASS}>附加角标</label>
          <input
            className={INPUT_CLASS}
            value={form.badgeText}
            onChange={(e) => setForm({ ...form, badgeText: e.target.value })}
            placeholder="主力栈 / 生产运维"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            className="flex-1 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
          >
            {editingId ? '保存修改' : '添加技能'}
          </button>
          {editingId ? (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_SKILL);
              }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-600"
            >
              取消
            </button>
          ) : null}
        </div>
      </form>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-8">
        {items.map((skill) => (
          <div
            key={skill.id}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3.5"
          >
            <div>
              <span className="font-mono-tech text-[10px] text-sky-600">{skill.category}</span>
              <p className="text-sm font-semibold text-slate-900">{skill.name}</p>
              <p className="font-mono-tech text-xs text-slate-500">
                LV.{skill.level}/5 {skill.badgeText ? `· ${skill.badgeText}` : ''}
              </p>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setEditingId(skill.id);
                  setForm({
                    category: skill.category,
                    name: skill.name,
                    level: skill.level,
                    badgeText: skill.badgeText,
                    sortOrder: skill.sortOrder,
                  });
                }}
                className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:border-sky-300 hover:text-sky-600"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(skill.id)}
                className="rounded-md border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
              >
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
// 3. Timeline Editor
// ==========================================
const EMPTY_TIMELINE: TimelineInput = {
  period: '',
  title: '',
  subtitle: '',
  content: '',
  tag: 'MILESTONE',
  sortOrder: 50,
};

export function TimelineEditor({
  items,
  onNotify,
  onRefresh,
}: NotifyProps & { items: TimelineItem[] }) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<TimelineInput>(EMPTY_TIMELINE);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await apiRequest(`/api/admin/timeline/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        onNotify('时间线节点已更新');
      } else {
        await apiRequest('/api/admin/timeline', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        onNotify('新时间线节点已添加');
      }
      setEditingId(null);
      setForm(EMPTY_TIMELINE);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '操作失败', true);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/admin/timeline/${id}`, { method: 'DELETE' });
      onNotify('节点已删除');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '删除失败', true);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4"
      >
        <h3 className="border-b border-slate-100 pb-3 text-sm font-semibold text-slate-900">
          {editingId ? `编辑节点 #${editingId}` : '新增时间线节点'}
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLASS}>时间段</label>
            <input
              required
              className={INPUT_CLASS}
              value={form.period}
              onChange={(e) => setForm({ ...form, period: e.target.value })}
              placeholder="2026.11 - PRESENT"
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>节点类型</label>
            <select
              className={INPUT_CLASS}
              value={form.tag}
              onChange={(e) =>
                setForm({ ...form, tag: e.target.value as TimelineInput['tag'] })
              }
            >
              <option value="MILESTONE">MILESTONE</option>
              <option value="WORK">WORK</option>
              <option value="EDU">EDU</option>
            </select>
          </div>
        </div>
        <div>
          <label className={LABEL_CLASS}>标题</label>
          <input
            required
            className={INPUT_CLASS}
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>副标题 / 机构</label>
          <input
            className={INPUT_CLASS}
            value={form.subtitle}
            onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>经历详情</label>
          <textarea
            rows={3}
            className={INPUT_CLASS}
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>排序权重</label>
          <input
            type="number"
            className={INPUT_CLASS}
            value={form.sortOrder}
            onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) || 0 })}
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            className="flex-1 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
          >
            {editingId ? '保存修改' : '添加节点'}
          </button>
          {editingId ? (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_TIMELINE);
              }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-600"
            >
              取消
            </button>
          ) : null}
        </div>
      </form>

      <div className="space-y-3 lg:col-span-8">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"
          >
            <div>
              <span className="font-mono-tech text-xs font-semibold text-sky-600">
                {item.period} · {item.tag}
              </span>
              <p className="mt-1 font-semibold text-slate-900">{item.title}</p>
              {item.subtitle ? <p className="text-xs text-slate-500">{item.subtitle}</p> : null}
              {item.content ? <p className="mt-1 text-xs text-slate-600">{item.content}</p> : null}
            </div>
            <div className="flex shrink-0 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setEditingId(item.id);
                  setForm({
                    period: item.period,
                    title: item.title,
                    subtitle: item.subtitle,
                    content: item.content,
                    tag: item.tag,
                    sortOrder: item.sortOrder,
                  });
                }}
                className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:border-sky-300 hover:text-sky-600"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(item.id)}
                className="rounded-md border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
              >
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
// 4. Socials Editor
// ==========================================
const EMPTY_SOCIAL: SocialLinkInput = {
  platform: '',
  handle: '',
  urlOrValue: '',
  actionType: 'LINK',
  iconKey: 'globe',
  sortOrder: 50,
};

export function SocialsEditor({
  items,
  onNotify,
  onRefresh,
}: NotifyProps & { items: SocialLinkItem[] }) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<SocialLinkInput>(EMPTY_SOCIAL);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await apiRequest(`/api/admin/socials/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        onNotify('社交渠道已更新');
      } else {
        await apiRequest('/api/admin/socials', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        onNotify('新社交渠道已添加');
      }
      setEditingId(null);
      setForm(EMPTY_SOCIAL);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '操作失败', true);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/admin/socials/${id}`, { method: 'DELETE' });
      onNotify('渠道已删除');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '删除失败', true);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4"
      >
        <h3 className="border-b border-slate-100 pb-3 text-sm font-semibold text-slate-900">
          {editingId ? `编辑渠道 #${editingId}` : '新增社交/联系方式'}
        </h3>
        <div>
          <label className={LABEL_CLASS}>平台名称</label>
          <input
            required
            className={INPUT_CLASS}
            value={form.platform}
            onChange={(e) => setForm({ ...form, platform: e.target.value })}
            placeholder="GitHub / Email"
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>展示文案</label>
          <input
            required
            className={INPUT_CLASS}
            value={form.handle}
            onChange={(e) => setForm({ ...form, handle: e.target.value })}
            placeholder="@viikly"
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>跳转链接或复制文本</label>
          <input
            required
            className={INPUT_CLASS}
            value={form.urlOrValue}
            onChange={(e) => setForm({ ...form, urlOrValue: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className={LABEL_CLASS}>交互方式</label>
            <select
              className={INPUT_CLASS}
              value={form.actionType}
              onChange={(e) =>
                setForm({ ...form, actionType: e.target.value as SocialLinkInput['actionType'] })
              }
            >
              <option value="LINK">跳转</option>
              <option value="COPY">复制</option>
            </select>
          </div>
          <div>
            <label className={LABEL_CLASS}>图标</label>
            <select
              className={INPUT_CLASS}
              value={form.iconKey}
              onChange={(e) => setForm({ ...form, iconKey: e.target.value })}
            >
              <option value="github">github</option>
              <option value="mail">mail</option>
              <option value="tv">tv</option>
              <option value="code">code</option>
              <option value="message">message</option>
              <option value="globe">globe</option>
            </select>
          </div>
          <div>
            <label className={LABEL_CLASS}>排序</label>
            <input
              type="number"
              className={INPUT_CLASS}
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) || 0 })}
            />
          </div>
        </div>
        <button
          type="submit"
          className="w-full rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
        >
          {editingId ? '保存修改' : '添加渠道'}
        </button>
      </form>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-8">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4"
          >
            <div className="min-w-0">
              <span className="font-mono-tech text-[10px] text-sky-600">
                {item.platform} · {item.actionType}
              </span>
              <p className="truncate text-sm font-semibold text-slate-900">{item.handle}</p>
              <p className="truncate text-xs text-slate-500">{item.urlOrValue}</p>
            </div>
            <div className="flex shrink-0 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setEditingId(item.id);
                  setForm({
                    platform: item.platform,
                    handle: item.handle,
                    urlOrValue: item.urlOrValue,
                    actionType: item.actionType,
                    iconKey: item.iconKey,
                    sortOrder: item.sortOrder,
                  });
                }}
                className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:border-sky-300 hover:text-sky-600"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(item.id)}
                className="rounded-md border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
