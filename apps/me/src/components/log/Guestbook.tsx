import { AnimatePresence, motion } from 'framer-motion';
import { BookOpenText, Check, Loader2, MessageSquareReply, Send } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  type GuestbookPublicItem,
  type GuestbookPublicPayload,
  GuestbookSubmitSchema,
  TURNSTILE_TOKEN_HEADER,
  type TurnstilePublicConfig,
} from '@viikly/shared';
import { usePublicJson } from '../../hooks/usePublicJson';
import { apiUrl } from '../../lib/api';
import { loadTurnstile } from '../../lib/turnstile';

const PAGE_SIZE = 8;
const NICK_MAX = 24;
const CONTENT_MAX = 500;

type SubmitState =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent' }
  | { kind: 'error'; message: string };

function formatDate(iso: string): string {
  const d = new Date(iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

const ZOD_HINTS: Array<[RegExp, string]> = [
  [/Links are not allowed/, '为了防止广告，留言里不能带链接或网址'],
  [/HTML is not allowed/, '留言里不能包含 < 或 >'],
  [/single line/, '昵称只能写一行'],
];

function explainSubmitError(status: number, message: string): string {
  for (const [re, hint] of ZOD_HINTS) if (re.test(message)) return hint;
  if (status === 429) return message || '留言太频繁啦，请稍后再试';
  if (status === 403 || status === 400) {
    if (/verification/i.test(message)) return '人机校验没通过，请再试一次';
  }
  if (status === 503) return '留言投递暂时关闭了，请稍后再来';
  return '投递失败了，请稍后再试';
}

function MessageCard({ item }: { item: GuestbookPublicItem }) {
  return (
    <li className="rounded-xl border border-slate-100 bg-white/90 px-3.5 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[13px] font-bold text-slate-900">{item.nickname}</span>
        <span className="font-mono-tech shrink-0 text-[10px] text-slate-400">{formatDate(item.createdAt)}</span>
      </div>
      <p className="mt-1.5 text-[13px] leading-relaxed break-words whitespace-pre-line text-slate-700">{item.content}</p>
      {item.reply ? (
        <div className="mt-2.5 flex gap-2 rounded-lg border-l-2 border-sky-400 bg-sky-50/80 px-3 py-2">
          <MessageSquareReply className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" />
          <div className="min-w-0">
            <p className="font-mono-tech text-[10px] font-bold text-sky-700">站长回复</p>
            <p className="text-[12.5px] leading-relaxed break-words whitespace-pre-line text-slate-700">{item.reply}</p>
          </div>
        </div>
      ) : null}
    </li>
  );
}

/** 終点站「駅ノート」：先审后发的访客留言簿（#8），提交复用 Turnstile（#6） */
export function Guestbook() {
  const turnstile = usePublicJson<TurnstilePublicConfig>('/api/public/turnstile');
  const [items, setItems] = useState<GuestbookPublicItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const [nickname, setNickname] = useState('');
  const [content, setContent] = useState('');
  const [state, setState] = useState<SubmitState>({ kind: 'idle' });
  const [token, setToken] = useState('');
  const [widgetError, setWidgetError] = useState(false);
  const widgetRef = useRef<HTMLDivElement | null>(null);
  const widgetId = useRef<string | null>(null);

  const canSubmit = Boolean(turnstile?.enabled && turnstile.siteKey);

  const loadPage = useCallback(async (nextPage: number) => {
    const res = await fetch(apiUrl(`/api/public/guestbook?page=${nextPage}&pageSize=${PAGE_SIZE}`));
    if (!res.ok) throw new Error(String(res.status));
    return (await res.json()) as GuestbookPublicPayload;
  }, []);

  useEffect(() => {
    let alive = true;
    loadPage(1)
      .then((payload) => {
        if (!alive) return;
        setEnabled(payload.enabled);
        setItems(payload.items);
        setTotal(payload.total);
      })
      .catch(() => alive && setEnabled(false));
    return () => {
      alive = false;
    };
  }, [loadPage]);

  // 访客第一次聚焦表单时才加载 Turnstile
  const ensureWidget = useCallback(() => {
    if (!canSubmit || widgetId.current || !widgetRef.current || !turnstile) return;
    widgetId.current = 'pending';
    loadTurnstile()
      .then((api) => {
        if (!widgetRef.current) return;
        widgetId.current = api.render(widgetRef.current, {
          sitekey: turnstile.siteKey,
          action: 'guestbook',
          theme: 'light',
          size: 'flexible',
          callback: (t) => {
            setToken(t);
            setWidgetError(false);
          },
          'expired-callback': () => setToken(''),
          'error-callback': () => setWidgetError(true),
        });
      })
      .catch(() => {
        widgetId.current = null;
        setWidgetError(true);
      });
  }, [canSubmit, turnstile]);

  useEffect(() => {
    return () => {
      if (widgetId.current && widgetId.current !== 'pending') window.turnstile?.remove(widgetId.current);
    };
  }, []);

  const resetWidget = () => {
    setToken('');
    if (widgetId.current && widgetId.current !== 'pending') window.turnstile?.reset(widgetId.current);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit || state.kind === 'sending') return;
    const parsed = GuestbookSubmitSchema.safeParse({ nickname, content });
    if (!parsed.success) {
      const msg = parsed.error.issues.map((i) => i.message).join('; ');
      const hint = ZOD_HINTS.find(([re]) => re.test(msg))?.[1];
      setState({ kind: 'error', message: hint ?? '昵称 1–24 字，留言 2–500 字哦' });
      return;
    }
    if (!token) {
      ensureWidget();
      setState({ kind: 'error', message: '请先完成下方的人机校验' });
      return;
    }
    setState({ kind: 'sending' });
    try {
      const res = await fetch(apiUrl('/api/public/guestbook'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', [TURNSTILE_TOKEN_HEADER]: token },
        body: JSON.stringify(parsed.data),
      });
      if (res.status === 201) {
        setState({ kind: 'sent' });
        setContent('');
        resetWidget();
        return;
      }
      let message = '';
      try {
        message = ((await res.json()) as { error?: string }).error ?? '';
      } catch {
        // ignore
      }
      setState({ kind: 'error', message: explainSubmitError(res.status, message) });
      resetWidget();
    } catch {
      setState({ kind: 'error', message: '网络不太稳定，请稍后再试' });
    }
  };

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const payload = await loadPage(page + 1);
      setItems((prev) => [...prev, ...payload.items.filter((i) => !prev.some((p) => p.id === i.id))]);
      setTotal(payload.total);
      setPage((p) => p + 1);
    } catch {
      // keep what we have
    } finally {
      setLoadingMore(false);
    }
  };

  if (enabled !== true) return null;

  return (
    <section aria-label="晴空留言 · 駅ノート" className="line-panel-wrap">
      <div className="line-panel overflow-hidden rounded-2xl">
        <header className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <BookOpenText className="h-4 w-4 text-sky-600" />
            <h2 className="font-mono-tech text-xs font-bold tracking-[0.18em] text-slate-900">
              駅ノート · 晴空留言
            </h2>
          </div>
          <span className="font-mono-tech text-[11px] font-medium text-slate-500">{total} 条留言</span>
        </header>

        <form onSubmit={handleSubmit} onFocus={ensureWidget} className="border-b border-slate-100 bg-slate-50/60 px-4 py-3.5 sm:px-5">
          <p className="text-xs leading-relaxed text-slate-500">
            在终点站的车站笔记本上留一句话吧。留言会在站长审核后公开，请不要留下链接或个人信息。
          </p>
          <fieldset disabled={!canSubmit} className="mt-2.5 flex flex-col gap-2 disabled:opacity-60">
            <input
              type="text"
              value={nickname}
              maxLength={NICK_MAX}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="昵称"
              aria-label="昵称"
              autoComplete="nickname"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-sky-400 focus:ring-2 focus:ring-sky-100 sm:max-w-[240px]"
            />
            <div className="relative">
              <textarea
                value={content}
                maxLength={CONTENT_MAX}
                onChange={(e) => setContent(e.target.value)}
                placeholder={canSubmit ? '想对晴空线说些什么？' : '留言投递暂未开放，先看看大家写了什么吧'}
                aria-label="留言内容"
                rows={3}
                className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm leading-relaxed text-slate-800 outline-none placeholder:text-slate-400 focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
              />
              <span className="font-mono-tech pointer-events-none absolute right-2.5 bottom-2 text-[10px] text-slate-400">
                {content.length}/{CONTENT_MAX}
              </span>
            </div>
            {canSubmit ? <div ref={widgetRef} className="min-h-0" /> : null}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={state.kind === 'error' ? state.message : state.kind}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  role={state.kind === 'error' ? 'alert' : 'status'}
                  className={`text-xs font-medium ${
                    state.kind === 'error' ? 'text-rose-600' : state.kind === 'sent' ? 'text-emerald-600' : 'text-slate-400'
                  }`}
                >
                  {state.kind === 'sent' ? (
                    <span className="inline-flex items-center gap-1">
                      <Check className="h-3.5 w-3.5" />
                      已投递，等待站长审核后公开
                    </span>
                  ) : state.kind === 'error' ? (
                    state.message
                  ) : widgetError ? (
                    '人机校验加载失败，请检查网络后重试'
                  ) : canSubmit ? (
                    '提交前需要完成一次人机校验'
                  ) : (
                    '留言投递暂未开放'
                  )}
                </motion.p>
              </AnimatePresence>
              <button
                type="submit"
                className="anime-btn-sweep inline-flex items-center gap-1.5 rounded-lg border border-sky-500 bg-white px-4 py-1.5 text-xs font-bold text-sky-700 shadow-2xs disabled:cursor-not-allowed"
              >
                {state.kind === 'sending' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                投递留言
              </button>
            </div>
          </fieldset>
        </form>

        <div className="px-4 py-3.5 sm:px-5">
          {items.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-400">笔记本还是空白的，来写下第一句吧。</p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {items.map((item) => (
                <MessageCard key={item.id} item={item} />
              ))}
            </ul>
          )}
          {items.length < total ? (
            <button
              type="button"
              onClick={() => void loadMore()}
              disabled={loadingMore}
              className="mt-3 w-full rounded-lg border border-slate-200 bg-white py-1.5 text-xs font-semibold text-slate-600 hover:border-sky-300 hover:text-sky-700 disabled:opacity-50"
            >
              {loadingMore ? '翻页中…' : `翻到更早的留言（还有 ${total - items.length} 条）`}
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
