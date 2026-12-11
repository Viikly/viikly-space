import { useReducedMotion } from 'framer-motion';
import { ArrowUpRight, TrainFront } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { DepartureItem, DepartureKind, DeparturesPayload, NowStatus } from '@viikly/shared';
import { usePublicJson } from '../../hooks/usePublicJson';
import { SplitFlap } from '../line/SplitFlap';

interface LiveDeparturesProps {
  now?: NowStatus | null;
  onOpenNote: (slug: string) => void;
}

const MAX_ROWS = 7;

/** 种别：手记=快速（青）、代码=普通（灰蓝）、NOW=特急（橙）、项目上线=新干线（金） */
const KIND_META: Record<DepartureKind, { zh: string; en: string; badge: string; bar: string }> = {
  note: { zh: '快速', en: 'Rapid', badge: 'border-sky-200 bg-sky-50 text-sky-700', bar: 'bg-sky-500' },
  code: { zh: '普通', en: 'Local', badge: 'border-slate-200 bg-slate-100 text-slate-600', bar: 'bg-slate-400' },
  now: { zh: '特急', en: 'Ltd.Exp', badge: 'border-orange-200 bg-orange-50 text-orange-600', bar: 'bg-orange-500' },
  project: { zh: '新幹線', en: 'Shinkansen', badge: 'border-amber-300 bg-amber-50 text-amber-700', bar: 'bg-amber-400' },
};

const KIND_LABEL: Record<DepartureKind, string> = {
  note: '手记',
  code: '提交',
  now: 'NOW',
  project: '上线',
};

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** 今天显示 HH:MM，昨天显示「昨日」，更早显示 MM/DD */
export function formatDepartureTime(iso: string, ref: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  const dayStart = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate()).getTime();
  const t = d.getTime();
  if (t >= dayStart) return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (t >= dayStart - 86_400_000) return '昨日';
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
}

function noteSlugFromHref(href: string): string | null {
  const m = href.match(/^\/notes\/([^/?#]+)$/);
  return m ? decodeURIComponent(m[1]) : null;
}

function DepartureRow({
  item,
  index,
  active,
  reduced,
  onOpenNote,
}: {
  item: DepartureItem;
  index: number;
  active: boolean;
  reduced: boolean;
  onOpenNote: (slug: string) => void;
}) {
  const meta = KIND_META[item.kind];
  const delay = index * 140;
  const slug = noteSlugFromHref(item.href);
  const external = /^https:\/\//.test(item.href);

  const cells = (
    <>
      <span className="font-mono-tech text-[13px] font-bold text-slate-900 sm:text-sm">
        <SplitFlap text={formatDepartureTime(item.at)} active={active} delayMs={delay} reduced={reduced} />
      </span>
      <span
        className={`inline-flex w-fit items-center rounded-md border px-1.5 py-0.5 text-[11px] font-bold ${meta.badge}`}
        title={meta.en}
      >
        {meta.zh}
      </span>
      <span
        className={`flex min-w-0 flex-col ${active && !reduced ? 'split-flap-row-in' : active ? '' : 'opacity-0'}`}
        style={active && !reduced ? { animationDelay: `${delay + 180}ms` } : undefined}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="font-mono-tech shrink-0 text-[10px] font-semibold text-slate-400">
            {KIND_LABEL[item.kind]}
          </span>
          <span className="truncate text-[13px] font-semibold text-slate-900 group-hover:text-sky-700 sm:text-sm">
            {item.title}
          </span>
          {external ? <ArrowUpRight className="h-3 w-3 shrink-0 text-slate-400 group-hover:text-sky-600" /> : null}
        </span>
        {item.detail ? <span className="truncate text-[11px] text-slate-500">{item.detail}</span> : null}
      </span>
      <span className="font-mono-tech hidden text-center text-sm font-bold text-slate-800 sm:block">
        <SplitFlap text={String(item.track)} active={active} delayMs={delay + 90} steps={4} reduced={reduced} />
      </span>
      <span className="font-mono-tech hidden truncate text-right text-[11px] font-semibold text-slate-500 sm:block">
        {item.remark === '新着' ? <span className="text-emerald-600">● 新着</span> : item.remark}
      </span>
    </>
  );

  const rowClass =
    'group grid w-full grid-cols-[3.6rem_3.6rem_minmax(0,1fr)] items-center gap-2.5 border-b border-slate-100 px-4 py-2.5 text-left transition-colors last:border-b-0 hover:bg-sky-50/60 sm:grid-cols-[4.4rem_4.4rem_minmax(0,1fr)_2.6rem_4.4rem] sm:px-5';

  if (slug) {
    return (
      <button type="button" className={rowClass} onClick={() => onOpenNote(slug)}>
        {cells}
      </button>
    );
  }
  if (item.href === '/#now') {
    return (
      <a
        href="#now"
        className={rowClass}
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('now')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
        }}
      >
        {cells}
      </a>
    );
  }
  if (external) {
    return (
      <a href={item.href} target="_blank" rel="noopener noreferrer" className={rowClass}>
        {cells}
      </a>
    );
  }
  return <div className={rowClass}>{cells}</div>;
}

/** 首页「発車標」：把站点最近动态排成一块白底翻牌时刻表（#34） */
export function LiveDepartures({ now, onOpenNote }: LiveDeparturesProps) {
  const payload = usePublicJson<DeparturesPayload>('/api/public/departures');
  const reduced = Boolean(useReducedMotion());
  const ref = useRef<HTMLElement | null>(null);
  const [active, setActive] = useState(false);
  const [clock, setClock] = useState(() => formatDepartureTime(new Date().toISOString()));

  useEffect(() => {
    const t = window.setInterval(() => setClock(formatDepartureTime(new Date().toISOString())), 15_000);
    return () => window.clearInterval(t);
  }, []);

  const items = payload?.items.slice(0, MAX_ROWS) ?? [];

  useEffect(() => {
    const el = ref.current;
    if (!el || active || items.length === 0) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setActive(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setActive(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [active, items.length]);

  if (items.length === 0) return null;

  const notice = now?.enabled && now.headline ? `NOW · ${now.headline}` : '本日も晴空線をご利用いただきありがとうございます · 今天也感谢乘坐晴空线';

  return (
    <section ref={ref} data-guide="发车标" aria-label="发车标 · 最近动态" className="line-panel-wrap">
      <div className="line-panel overflow-hidden rounded-2xl">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <TrainFront className="h-4 w-4 text-sky-600" />
            <h2 className="font-mono-tech text-xs font-bold tracking-[0.18em] text-slate-900">
              発車標 · DEPARTURES
            </h2>
            <span className="hidden text-[11px] font-medium text-slate-500 sm:inline">最近动态时刻表</span>
          </div>
          <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-md border border-sky-100 bg-sky-50/80 px-2 py-0.5 text-[11px] font-bold text-sky-700">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-500" />
            現在 {clock}
          </span>
        </header>

        <div
          aria-hidden="true"
          className="font-mono-tech grid grid-cols-[3.6rem_3.6rem_minmax(0,1fr)] gap-2.5 bg-slate-50/80 px-4 py-1.5 text-[10px] font-bold tracking-wider text-slate-400 sm:grid-cols-[4.4rem_4.4rem_minmax(0,1fr)_2.6rem_4.4rem] sm:px-5"
        >
          <span>時刻 TIME</span>
          <span>種別</span>
          <span>行先 DESTINATION</span>
          <span className="hidden text-center sm:block">番線</span>
          <span className="hidden text-right sm:block">備考</span>
        </div>

        <div>
          {items.map((item, idx) => (
            <DepartureRow
              key={item.id}
              item={item}
              index={idx}
              active={active}
              reduced={reduced}
              onOpenNote={onOpenNote}
            />
          ))}
        </div>

        <footer className="flex items-center gap-3 border-t border-slate-100 bg-amber-50/60 px-4 py-1.5 sm:px-5">
          <span className="font-mono-tech shrink-0 text-[10px] font-extrabold tracking-wider text-amber-800">
            お知らせ
          </span>
          <div className="min-w-0 flex-1 overflow-hidden">
            {reduced ? (
              <p className="truncate text-[11px] font-medium text-amber-900/80">{notice}</p>
            ) : (
              <div className="animate-marquee flex w-max whitespace-nowrap">
                <span className="pr-16 text-[11px] font-medium text-amber-900/80">{notice}</span>
                <span aria-hidden="true" className="pr-16 text-[11px] font-medium text-amber-900/80">
                  {notice}
                </span>
              </div>
            )}
          </div>
        </footer>
      </div>
    </section>
  );
}
