import { BookOpen, Edit3, Eye, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import remarkGfm from 'remark-gfm';
import type { NoteInput, NoteItem } from '@viikly/shared';
import { apiRequest } from './adminApi';

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition-colors focus:border-sky-400 focus:ring-2 focus:ring-sky-100';

const LABEL_CLASS = 'mb-1 block text-xs font-medium text-slate-600';

const EMPTY_NOTE: NoteInput = {
  slug: '',
  title: '',
  summary: '',
  contentMd: '## 小节标题\n\n在这里撰写 Markdown 学习手记...\n',
  category: 'Engineering',
  tags: [],
  published: true,
  sortOrder: 50,
};

interface NotesEditorProps {
  items: NoteItem[];
  onNotify: (msg: string, isError?: boolean) => void;
  onRefresh: () => Promise<void>;
}

export function NotesEditor({ items, onNotify, onRefresh }: NotesEditorProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<NoteInput>(EMPTY_NOTE);
  const [tagsRaw, setTagsRaw] = useState('');
  const [previewMode, setPreviewMode] = useState(false);
  const [busy, setBusy] = useState(false);

  const startEdit = (item: NoteItem) => {
    setEditingId(item.id);
    setForm({
      slug: item.slug,
      title: item.title,
      summary: item.summary,
      contentMd: item.contentMd,
      category: item.category,
      tags: item.tags,
      published: item.published,
      sortOrder: item.sortOrder,
    });
    setTagsRaw(item.tags.join(', '));
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_NOTE);
    setTagsRaw('');
    setPreviewMode(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const payload: NoteInput = {
      ...form,
      tags: tagsRaw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    };
    try {
      if (editingId) {
        await apiRequest(`/api/admin/notes/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        onNotify('学习手记已更新');
      } else {
        await apiRequest('/api/admin/notes', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onNotify('新学习手记已发布');
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '保存手记失败', true);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('确认删除这篇学习手记？')) return;
    setBusy(true);
    try {
      await apiRequest(`/api/admin/notes/${id}`, { method: 'DELETE' });
      if (editingId === id) resetForm();
      onNotify('手记已删除');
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
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-semibold text-slate-900">
            {editingId ? `编辑手记 #${editingId}` : '撰写学习手记 (Markdown)'}
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewMode((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                previewMode
                  ? 'border-sky-300 bg-sky-50 text-sky-700'
                  : 'border-slate-200 text-slate-600 hover:border-sky-300'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{previewMode ? '返回编辑' : '预览正文'}</span>
            </button>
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
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLASS}>Slug 标识 (小写字母与连字符)</label>
            <input
              required
              className={INPUT_CLASS}
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              placeholder="sqlite-wal-notes"
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>分类栏目</label>
            <input
              required
              className={INPUT_CLASS}
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              placeholder="Architecture"
            />
          </div>
        </div>

        <div>
          <label className={LABEL_CLASS}>手记标题</label>
          <input
            required
            className={INPUT_CLASS}
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="深入理解 SQLite WAL 模式..."
          />
        </div>

        <div>
          <label className={LABEL_CLASS}>摘要导读</label>
          <textarea
            rows={2}
            required
            className={INPUT_CLASS}
            value={form.summary}
            onChange={(e) => setForm({ ...form, summary: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLASS}>标签 (英文逗号分隔)</label>
            <input
              className={INPUT_CLASS}
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="Node 24, SQLite, Nginx"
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
          <label className={LABEL_CLASS}>Markdown 正文</label>
          {previewMode ? (
            <div className="study-prose max-h-80 overflow-y-auto rounded-xl border border-sky-100 bg-sky-50/35 p-4">
              <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
                {form.contentMd}
              </ReactMarkdown>
            </div>
          ) : (
            <textarea
              rows={10}
              required
              className={`${INPUT_CLASS} font-mono-tech text-xs`}
              value={form.contentMd}
              onChange={(e) => setForm({ ...form, contentMd: e.target.value })}
            />
          )}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={form.published}
            onChange={(e) => setForm({ ...form, published: e.target.checked })}
            className="rounded border-slate-300 text-sky-600"
          />
          <span>公开展示在 me.viikly.com 与 Spotlight 搜索中</span>
        </label>

        <button
          disabled={busy}
          type="submit"
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-700 disabled:opacity-60"
        >
          <Plus className="h-4 w-4" />
          <span>{editingId ? '保存手记修改' : '发布学习手记'}</span>
        </button>
      </form>

      <div className="space-y-3 lg:col-span-6">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-tech inline-flex items-center gap-1 text-xs font-semibold text-sky-600">
                  <BookOpen className="h-3.5 w-3.5" />
                  {item.slug}
                </span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                  {item.category}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                    item.published
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {item.published ? '已发布' : '草稿'}
                </span>
                <span className="font-mono-tech text-[10px] text-slate-400">
                  {item.readingMinutes} min
                </span>
              </div>
              <p className="mt-1 font-semibold text-slate-900">{item.title}</p>
              <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{item.summary}</p>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-2.5">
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
