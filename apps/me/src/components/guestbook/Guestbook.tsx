import { AnimatePresence, motion } from 'framer-motion';
import { BookOpenText, Check, Loader2, MessageSquareReply, PenLine, Send, ShieldCheck } from 'lucide-react';
import { type FormEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import {
  type GuestbookEntry,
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
const OWNER_NAME = 'Viikly';

const GUIDELINES = [
  '留言先由站长审核，通过后才会出现在笔记本上。',
  '为了挡住广告，留言里不能带链接或网址，也不能包含 < 或 >。',
  '请不要留下手机号、邮箱等个人信息。',
  '每条留言下面都可以接着回复，回复同样先审核再公开。',
];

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
  [/reserved/, '这个昵称留给站长本人啦，换一个吧'],
];

function explainSubmitError(status: number, message: string): string {
  for (const [re, hint] of ZOD_HINTS) if (re.test(message)) return hint;
  if (status === 429) return message || '留言太频繁啦，请稍后再试';
  if (status === 403 || status === 400) {
    if (/verification/i.test(message)) return '人机校验没通过，请再试一次';
  }
  if (status === 404) return '这条留言已经不在了，刷新页面看看吧';
  if (status === 503) return '留言投递暂时关闭了，请稍后再来';
  return '投递失败了，请稍后再试';
}

interface ThreadLine {
  key: string;
  owner: boolean;
  nickname: string;
  /** 站长回应的是哪位访客的回复；直接回应原留言时为空 */
  to?: string;
  content: string;
  at: string;
}

/** 把访客回复与站长对每一条的回应按时间排成一条对话 */
function buildThread(item: GuestbookPublicItem): ThreadLine[] {
  const lines: ThreadLine[] = [];
  const pushOwner = (entry: GuestbookEntry, to?: string) => {
    if (!entry.reply) return;
    lines.push({ key: `o${entry.id}`, owner: true, nickname: OWNER_NAME, to, content: entry.reply, at: entry.repliedAt });
  };
  pushOwner(item);
  for (const r of item.replies ?? []) {
    lines.push({ key: `v${r.id}`, owner: false, nickname: r.nickname, content: r.content, at: r.createdAt });
    pushOwner(r, r.nickname);
  }
  // 两种时间都是 D1 的 "YYYY-MM-DD HH:MM:SS"（UTC），可以直接按字符串比较
  return lines.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
}

function ThreadRow({ line }: { line: ThreadLine }) {
  return (
    <li
      className={`flex gap-2 rounded-lg border-l-2 px-3 py-2 ${
        line.owner ? 'border-sky-400 bg-sky-50/80' : 'border-slate-200 bg-slate-50/80'
      }`}
    >
      {line.owner ? <MessageSquareReply className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" /> : null}
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className={`truncate text-[11px] font-bold ${line.owner ? 'text-sky-700' : 'text-slate-800'}`}>
            {line.owner ? `${line.nickname} 回复${line.to ? ` @${line.to}` : ''}` : line.nickname}
          </p>
          <span className="font-mono-tech shrink-0 text-[10px] text-slate-400">{formatDate(line.at)}</span>
        </div>
        <p className="text-[12.5px] leading-relaxed break-words whitespace-pre-line text-slate-700">{line.content}</p>
      </div>
    </li>
  );
}

interface MessageCardProps {
  item: GuestbookPublicItem;
  canReply: boolean;
  replying: boolean;
  onToggleReply: () => void;
  form: ReactNode;
}

function MessageCard({ item, canReply, replying, onToggleReply, form }: MessageCardProps) {
  const thread = buildThread(item);
  return (
    <li className="rounded-xl border border-slate-100 bg-white/90 px-3.5 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[13px] font-bold text-slate-900">{item.nickname}</span>
        <span className="font-mono-tech shrink-0 text-[10px] text-slate-400">{formatDate(item.createdAt)}</span>
      </div>
      <p className="mt-1.5 text-[13px] leading-relaxed break-words whitespace-pre-line text-slate-700">{item.content}</p>
      {thread.length > 0 ? (
        <ul aria-label={`${item.nickname} 这条留言的回复`} className="mt-2.5 flex flex-col gap-1.5">
          {thread.map((line) => (
            <ThreadRow key={line.key} line={line} />
          ))}
        </ul>
      ) : null}
      {canReply && !replying ? (
        <div className="mt-1.5 flex justify-end">
          <button
            type="button"
            onClick={onToggleReply}
            aria-label={`回复 ${item.nickname} 的留言`}
            className="-mr-1.5 inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-sky-50 hover:text-sky-700"
          >
            <MessageSquareReply className="h-3.5 w-3.5" />
            回复
          </button>
        </div>
      ) : null}
      {replying ? <div className="mt-2.5 border-t border-dashed border-slate-200 pt-3">{form}</div> : null}
    </li>
  );
}

interface MessageFormProps {
  turnstile: TurnstilePublicConfig | null;
  nickname: string;
  onNicknameChange: (nickname: string) => void;
  /** 传入即为回复这条留言，否则是新留言 */
  parentId?: number;
  onCancel?: () => void;
  className?: string;
}

/** 新留言与回复共用的投递表单，各自持有一个 Turnstile 组件 */
function MessageForm({ turnstile, nickname, onNicknameChange, parentId, onCancel, className }: MessageFormProps) {
  const isReply = parentId !== undefined;
  const [content, setContent] = useState('');
  const [state, setState] = useState<SubmitState>({ kind: 'idle' });
  const [token, setToken] = useState('');
  const [widgetError, setWidgetError] = useState(false);
  const widgetRef = useRef<HTMLDivElement | null>(null);
  const widgetId = useRef<string | null>(null);
  const contentRef = useRef<HTMLTextAreaElement | null>(null);

  const canSubmit = Boolean(turnstile?.enabled && turnstile.siteKey);

  // 回复框是访客主动点开的，直接把光标放进去
  useEffect(() => {
    if (isReply) contentRef.current?.focus();
  }, [isReply]);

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
    const parsed = GuestbookSubmitSchema.safeParse({ nickname, content, parentId });
    if (!parsed.success) {
      const msg = parsed.error.issues.map((i) => i.message).join('; ');
      const hint = ZOD_HINTS.find(([re]) => re.test(msg))?.[1];
      setState({ kind: 'error', message: hint ?? '昵称 1–24 字，内容 2–500 字哦' });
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

  return (
    <form onSubmit={handleSubmit} onFocus={ensureWidget} className={className}>
      {isReply ? null : (
        <p className="text-xs leading-relaxed text-slate-500">
          在车站笔记本上给晴空线留一句话吧：路过的感想、想看的内容，或者只是打个招呼。
        </p>
      )}
      <fieldset disabled={!canSubmit} className={`flex flex-col gap-2.5 disabled:opacity-60 ${isReply ? '' : 'mt-3'}`}>
        <input
          type="text"
          value={nickname}
          maxLength={NICK_MAX}
          onChange={(e) => onNicknameChange(e.target.value)}
          placeholder="昵称"
          aria-label="昵称"
          autoComplete="nickname"
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
        />
        <div className="relative">
          <textarea
            ref={contentRef}
            value={content}
            maxLength={CONTENT_MAX}
            onChange={(e) => setContent(e.target.value)}
            placeholder={isReply ? '接着聊点什么？' : canSubmit ? '想对晴空线说些什么？' : '留言投递暂未开放，先看看大家写了什么吧'}
            aria-label={isReply ? '回复内容' : '留言内容'}
            rows={isReply ? 3 : 5}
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
          <div className="ml-auto flex items-center gap-2">
            {onCancel ? (
              <button
                type="button"
                onClick={onCancel}
                className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                {state.kind === 'sent' ? '收起' : '取消'}
              </button>
            ) : null}
            <button
              type="submit"
              className="anime-btn-sweep inline-flex items-center gap-1.5 rounded-lg border border-sky-500 bg-white px-4 py-1.5 text-xs font-bold text-sky-700 shadow-2xs disabled:cursor-not-allowed"
            >
              {state.kind === 'sending' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              {isReply ? '投递回复' : '投递留言'}
            </button>
          </div>
        </div>
      </fieldset>
    </form>
  );
}

/** 留言站「駅ノート」：先审后发的访客留言簿（#8），提交复用 Turnstile（#6） */
export function Guestbook() {
  const turnstile = usePublicJson<TurnstilePublicConfig>('/api/public/turnstile');
  const [items, setItems] = useState<GuestbookPublicItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const [nickname, setNickname] = useState('');
  const [repliesEnabled, setRepliesEnabled] = useState(false);
  const [replyingTo, setReplyingTo] = useState<number | null>(null);

  const canReply = repliesEnabled && Boolean(turnstile?.enabled && turnstile.siteKey);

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
        setRepliesEnabled(Boolean(payload.repliesEnabled));
        setItems(payload.items);
        setTotal(payload.total);
      })
      .catch(() => alive && setEnabled(false));
    return () => {
      alive = false;
    };
  }, [loadPage]);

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

  if (enabled === null) {
    return (
      <div aria-busy="true" className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-72 animate-pulse rounded-2xl bg-white/50 lg:col-span-5" />
        <div className="h-96 animate-pulse rounded-2xl bg-white/50 lg:col-span-7" />
      </div>
    );
  }

  if (!enabled) {
    return (
      <section data-guide="駅ノート" aria-label="晴空留言 · 駅ノート" className="line-panel-wrap">
        <div className="line-panel flex flex-col items-center gap-2 rounded-2xl px-6 py-12 text-center">
          <BookOpenText className="h-6 w-6 text-sky-500" />
          <p className="font-editorial text-lg font-bold text-slate-900">车站笔记本暂时收起来了</p>
          <p className="max-w-sm text-xs leading-relaxed text-slate-500">
            留言簿还没有开放，或者正在维护。下次路过这一站时再来看看吧。
          </p>
        </div>
      </section>
    );
  }

  return (
    <div data-guide="駅ノート" className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      {/* 桌面：左列投递窗口 + 乘车须知，右列留言；手机：投递 → 留言 → 须知 */}
      <section aria-label="投递留言" className="line-panel-wrap lg:col-span-5 lg:row-start-1">
        <div className="line-panel overflow-hidden rounded-2xl">
          <header className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
            <PenLine className="h-4 w-4 text-sky-600" />
            <h2 className="font-mono-tech text-xs font-bold tracking-[0.18em] text-slate-900">
              投递窗口 · 写一页駅ノート
            </h2>
          </header>

          <MessageForm
            turnstile={turnstile}
            nickname={nickname}
            onNicknameChange={setNickname}
            className="px-4 py-4 sm:px-5"
          />
        </div>
      </section>

      <section aria-label="留言须知" className="line-panel-wrap order-last lg:order-none lg:col-span-5 lg:row-start-2">
        <div className="line-panel rounded-2xl px-4 py-4 sm:px-5">
          <h2 className="font-mono-tech flex items-center gap-2 text-xs font-bold tracking-[0.18em] text-slate-900">
            <ShieldCheck className="h-4 w-4 text-sky-600" />
            乘车须知
          </h2>
          <ul className="mt-3 flex flex-col gap-2 text-xs leading-relaxed text-slate-600">
            {GUIDELINES.map((line, idx) => (
              <li key={line} className="flex gap-2">
                <span className="font-mono-tech mt-px shrink-0 text-[10px] font-bold text-sky-600">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section
        aria-label="晴空留言 · 駅ノート"
        className="line-panel-wrap lg:col-span-7 lg:col-start-6 lg:row-span-2 lg:row-start-1"
      >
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

          <div className="px-4 py-4 sm:px-5">
            {items.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-400">笔记本还是空白的，来写下第一句吧。</p>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {items.map((item) => (
                  <MessageCard
                    key={item.id}
                    item={item}
                    canReply={canReply}
                    replying={replyingTo === item.id}
                    onToggleReply={() => setReplyingTo(item.id)}
                    form={
                      <MessageForm
                        turnstile={turnstile}
                        nickname={nickname}
                        onNicknameChange={setNickname}
                        parentId={item.id}
                        onCancel={() => setReplyingTo(null)}
                      />
                    }
                  />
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
    </div>
  );
}
