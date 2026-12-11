import { ArrowUpRight, Orbit } from 'lucide-react';
import { useState } from 'react';
import type { FriendLinkItem } from '@viikly/shared';
import { usePublicJson } from '../../hooks/usePublicJson';

const BADGE_COLORS = ['#0EA5E9', '#10B981', '#F59E0B', '#6366F1', '#EC4899', '#14B8A6'];

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function FriendAvatar({ item, index }: { item: FriendLinkItem; index: number }) {
  const [broken, setBroken] = useState(false);
  if (item.avatarUrl && !broken) {
    return (
      <img
        src={item.avatarUrl}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className="h-10 w-10 shrink-0 rounded-full border border-white object-cover shadow-2xs"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white shadow-2xs"
      style={{ backgroundColor: BADGE_COLORS[index % BADGE_COLORS.length] }}
    >
      {Array.from(item.name)[0]?.toUpperCase() ?? '?'}
    </span>
  );
}

/** 終点站「星轨友链」：站长精选的直通运行线路（#9），没有友链时整块隐藏 */
export function FriendLinks() {
  const payload = usePublicJson<{ items: FriendLinkItem[] }>('/api/public/friends');
  const items = payload?.items ?? [];
  if (items.length === 0) return null;

  return (
    <section data-guide="星轨友链" aria-label="星轨友链" className="line-panel-wrap">
      <div className="line-panel overflow-hidden rounded-2xl">
        <header className="flex items-center justify-between gap-2 border-b border-emerald-100 bg-emerald-50/60 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <Orbit className="h-4 w-4 text-emerald-600" />
            <h2 className="font-mono-tech text-xs font-bold tracking-[0.18em] text-emerald-900">
              直通運転 · 星轨友链
            </h2>
          </div>
          <span className="font-mono-tech text-[10px] font-semibold text-emerald-800/80">ORBITAL LINKS</span>
        </header>
        <ul className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-1">
          {items.map((item, idx) => (
            <li key={item.id}>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3 rounded-xl border border-slate-100 bg-white p-3 transition-all hover:border-emerald-300 hover:bg-emerald-50/40"
              >
                <FriendAvatar item={item} index={idx} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1">
                    <span className="truncate text-sm font-bold text-slate-900 group-hover:text-emerald-700">
                      {item.name}
                    </span>
                    <ArrowUpRight className="h-3 w-3 shrink-0 text-slate-400 group-hover:text-emerald-600" />
                  </span>
                  {item.description ? (
                    <span className="line-clamp-1 text-xs text-slate-500">{item.description}</span>
                  ) : null}
                  <span className="font-mono-tech block truncate text-[10px] text-slate-400">{hostOf(item.url)}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
