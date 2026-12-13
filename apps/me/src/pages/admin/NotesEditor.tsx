import { BookOpen, Edit3, Eye, ImagePlus, Plus, Ticket, Trash2, UploadCloud } from 'lucide-react';
import { useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import remarkGfm from 'remark-gfm';
import type { NoteGrowthStage, NoteInput, NoteItem } from '@viikly/shared';
import { renderTicketPng } from '../../lib/noteTicketCanvas';
import { apiRequest, uploadImageAsset } from './adminApi';

/** #35：在浏览器里画好车票 PNG，上传为这篇手记的 og:image。 */
async function uploadNoteTicket(note: NoteItem): Promise<void> {
  const png = await renderTicketPng(note);
  const form = new FormData();
  form.append('file', new File([png], `${note.slug}.png`, { type: 'image/png' }));
  await apiRequest(`/api/admin/notes/${note.id}/ticket`, { method: 'PUT', body: form });
}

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
  growthStage: 'evergreen',
};

interface NotesEditorProps {
  items: NoteItem[];
  onNotify: (msg: string, isError?: boolean) => void;
  onRefresh: () => Promise<void>;
}

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif)$/i;

function isSupportedImageFile(file: File): boolean {
  return (
    file.type === 'image/png' ||
    file.type === 'image/jpeg' ||
    file.type === 'image/webp' ||
    file.type === 'image/gif' ||
    IMAGE_EXT_RE.test(file.name)
  );
}

export function NotesEditor({ items, onNotify, onRefresh }: NotesEditorProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<NoteInput>(EMPTY_NOTE);
  const [tagsRaw, setTagsRaw] = useState('');
  const [previewMode, setPreviewMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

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
      growthStage: item.growthStage ?? 'evergreen',
    });
    setTagsRaw(item.tags.join(', '));
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_NOTE);
    setTagsRaw('');
    setPreviewMode(false);
  };

  const uploadAndInsertImages = async (files: File[]) => {
    const imageFiles = files.filter(isSupportedImageFile);
    if (imageFiles.length === 0) {
      onNotify('仅支持上传 PNG、JPEG、WebP 或 GIF 图片', true);
      return;
    }

    setPreviewMode(false);

    for (const file of imageFiles) {
      const tokenId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const safeAlt = (file.name.replace(/\.[^.]+$/, '') || 'image').replace(/[\[\]()\r\n]/g, '');
      const placeholder = `![上传中 ${safeAlt}...](uploading-${tokenId})`;

      const textarea = textareaRef.current;
      const start = textarea ? textarea.selectionStart : form.contentMd.length;
      const end = textarea ? textarea.selectionEnd : form.contentMd.length;

      setForm((prev) => {
        const current = prev.contentMd;
        const posStart = Math.min(start, current.length);
        const posEnd = Math.min(end, current.length);
        const prefix = posStart > 0 && current[posStart - 1] !== '\n' ? '\n' : '';
        const suffix = posEnd < current.length && current[posEnd] !== '\n' ? '\n' : '';
        return {
          ...prev,
          contentMd: `${current.slice(0, posStart)}${prefix}${placeholder}${suffix}${current.slice(posEnd)}`,
        };
      });

      setUploadingCount((c) => c + 1);
      try {
        const asset = await uploadImageAsset(file);
        const finalMd = `![${safeAlt}](${asset.url})`;
        setForm((prev) => ({
          ...prev,
          contentMd: prev.contentMd.includes(placeholder)
            ? prev.contentMd.replace(placeholder, finalMd)
            : `${prev.contentMd}\n${finalMd}\n`,
        }));
        onNotify(`图片已上传至 R2：${asset.url}`);
        await onRefresh();
      } catch (err) {
        setForm((prev) => ({
          ...prev,
          contentMd: prev.contentMd.replace(placeholder, ''),
        }));
        onNotify(err instanceof Error ? err.message : '图片上传失败', true);
      } finally {
        setUploadingCount((c) => Math.max(0, c - 1));
      }
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pastedFiles = Array.from(e.clipboardData?.files || []).filter(isSupportedImageFile);
    if (pastedFiles.length === 0) return;
    e.preventDefault();
    await uploadAndInsertImages(pastedFiles);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const droppedFiles = Array.from(e.dataTransfer?.files || []).filter(isSupportedImageFile);
    if (droppedFiles.length > 0) {
      await uploadAndInsertImages(droppedFiles);
    } else if (e.dataTransfer?.files?.length) {
      onNotify('仅支持拖入 PNG、JPEG、WebP 或 GIF 图片', true);
    }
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
      let saved: NoteItem;
      if (editingId) {
        saved = await apiRequest<NoteItem>(`/api/admin/notes/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        saved = await apiRequest<NoteItem>('/api/admin/notes', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      // 分享车票失败不影响手记本身：提示一下，之后可用「补发全部车票」重试
      let ticketNote = '';
      try {
        await uploadNoteTicket(saved);
        ticketNote = '，分享车票已更新';
      } catch {
        ticketNote = '（分享车票生成失败，可稍后补发）';
      }
      onNotify(`${editingId ? '学习手记已更新' : '新学习手记已发布'}${ticketNote}`);
      resetForm();
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '保存手记失败', true);
    } finally {
      setBusy(false);
    }
  };

  const [ticketProgress, setTicketProgress] = useState<string | null>(null);
  const handleRegenerateTickets = async () => {
    setBusy(true);
    let ok = 0;
    try {
      for (const [i, note] of items.entries()) {
        setTicketProgress(`生成中 ${i + 1}/${items.length}`);
        try {
          await uploadNoteTicket(note);
          ok += 1;
        } catch {
          // 单篇失败继续下一篇
        }
      }
      onNotify(
        ok === items.length ? `已为 ${ok} 篇手记生成分享车票` : `车票生成完成 ${ok}/${items.length}，失败的可再试一次`,
        ok !== items.length
      );
    } finally {
      setTicketProgress(null);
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
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-700 transition-colors hover:bg-sky-100">
              <ImagePlus className="h-3.5 w-3.5" />
              <span>{uploadingCount > 0 ? `上传中 (${uploadingCount})` : '插入图片'}</span>
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const files = e.target.files ? Array.from(e.target.files) : [];
                  if (files.length) void uploadAndInsertImages(files);
                  e.target.value = '';
                }}
              />
            </label>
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
              placeholder="cloudflare-d1-notes"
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
            placeholder="深入理解 Cloudflare D1 与 R2 图床..."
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

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={LABEL_CLASS}>标签 (英文逗号分隔)</label>
            <input
              className={INPUT_CLASS}
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="Cloudflare, Workers, D1, R2"
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>生长阶段</label>
            <select
              className={INPUT_CLASS}
              value={form.growthStage ?? 'evergreen'}
              onChange={(e) => setForm({ ...form, growthStage: e.target.value as NoteGrowthStage })}
            >
              <option value="seedling">🌱 种子（草稿想法）</option>
              <option value="budding">🌿 生长中</option>
              <option value="evergreen">🌳 常青（已完善）</option>
            </select>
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
          <div className="mb-1 flex items-center justify-between">
            <label className="text-xs font-medium text-slate-600">
              Markdown 正文（支持直接粘贴或拖拽图片上传至 R2；用 [[slug]] 链接到另一篇手记）
            </label>
          </div>
          {previewMode ? (
            <div className="study-prose max-h-80 overflow-y-auto rounded-xl border border-sky-100 bg-sky-50/35 p-4">
              <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
                {form.contentMd}
              </ReactMarkdown>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`relative rounded-lg transition-colors ${
                dragActive ? 'ring-2 ring-sky-400 bg-sky-50/40' : ''
              }`}
            >
              <textarea
                ref={textareaRef}
                rows={10}
                required
                onPaste={handlePaste}
                className={`${INPUT_CLASS} font-mono-tech text-xs`}
                value={form.contentMd}
                onChange={(e) => setForm({ ...form, contentMd: e.target.value })}
              />
              {dragActive ? (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg border-2 border-dashed border-sky-400 bg-sky-50/85 text-xs font-semibold text-sky-700">
                  <span className="inline-flex items-center gap-1.5">
                    <UploadCloud className="h-4 w-4" />
                    松开鼠标立即上传图片至 R2 并插入 Markdown 链接
                  </span>
                </div>
              ) : null}
            </div>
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
          disabled={busy || uploadingCount > 0}
          type="submit"
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-700 disabled:opacity-60"
        >
          <Plus className="h-4 w-4" />
          <span>{editingId ? '保存手记修改' : '发布学习手记'}</span>
        </button>
      </form>

      <div className="space-y-3 lg:col-span-6">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-sky-100 bg-sky-50/60 px-4 py-2.5">
          <p className="text-xs text-slate-600">
            每篇手记保存时会自动生成分享车票（og:image）。旧手记可以一键补发。
          </p>
          <button
            type="button"
            disabled={busy || items.length === 0}
            onClick={handleRegenerateTickets}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-sky-200 bg-white px-3 py-1.5 text-xs font-semibold text-sky-700 transition-colors hover:border-sky-400 disabled:opacity-50"
          >
            <Ticket className="h-3.5 w-3.5" />
            {ticketProgress ?? '补发全部车票'}
          </button>
        </div>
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
