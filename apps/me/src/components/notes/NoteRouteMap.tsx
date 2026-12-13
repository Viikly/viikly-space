import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { collectStamp } from '../../lib/stampRally';

/**
 * 手记路线图目录（#37）
 *
 * 把文章的 h2/h3 当作沿线车站：h2 是大站、h3 是小站，阅读进度就是列车开到了哪里。
 *
 * - 所有宽度：阅读抽屉顶部一条横向线路（替代原来的进度条），站点是刻度，可点击跳转。
 * - xl 及以上：抽屉左侧再挂一块竖向「车厢路线显示屏」，列出站名，当前站有列车停靠。
 * - 进入新章节时，顶部滑出一条白底 LCD 风提示「ただいま ○○ / 次は ○○」，2 秒后收起。
 *
 * 标题由 Markdown 渲染结果里直接收集，不需要后端数据；少于 2 个标题时只显示进度线。
 */

interface RouteStop {
  key: string;
  label: string;
  level: 2 | 3;
}

interface NoteRouteMapProps {
  /** 抽屉内的滚动容器 */
  scrollRef: RefObject<HTMLDivElement | null>;
  /** 文章变化时重新收集标题（slug + 渲染后的 Markdown） */
  contentKey: string;
  /** 显示在终点站上的字样，通常是文章标题 */
  title: string;
}

/** 标题越过滚动容器高度这一比例处即视为「到站」 */
const ACTIVE_LINE = 0.3;
/** 跳转后标题距容器顶部的留白 */
const JUMP_OFFSET = 18;
const ANNOUNCE_MS = 2200;

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function sameStops(a: RouteStop[], b: RouteStop[]): boolean {
  return a.length === b.length && a.every((s, i) => s.key === b[i]?.key);
}

function sameMarks(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((v, i) => Math.abs(v - (b[i] ?? 0)) < 0.002);
}

export function NoteRouteMap({ scrollRef, contentKey, title }: NoteRouteMapProps) {
  const headingsRef = useRef<HTMLElement[]>([]);
  const [stops, setStops] = useState<RouteStop[]>([]);
  /** 每个站在滚动进度（0–1）上的位置 */
  const [marks, setMarks] = useState<number[]>([]);
  /** 当前所在站；-1 表示还在始发（文章开头、第一个标题之前） */
  const [active, setActive] = useState(-1);
  const [progress, setProgress] = useState(0);
  const [announce, setAnnounce] = useState<number | null>(null);
  const announceTimer = useRef(0);
  const lastActive = useRef(-1);

  const measure = useCallback(() => {
    const box = scrollRef.current;
    if (!box) return;
    const maxScroll = Math.max(box.scrollHeight - box.clientHeight, 0);
    const y = box.scrollTop;
    const line = box.clientHeight * ACTIVE_LINE;
    const boxTop = box.getBoundingClientRect().top;

    let idx = -1;
    const nextMarks = headingsRef.current.map((el, i) => {
      const top = el.getBoundingClientRect().top - boxTop;
      if (top <= line) idx = i;
      if (maxScroll === 0) return 0;
      return Math.min(1, Math.max(0, (top + y - line) / maxScroll));
    });
    // 文末几个标题可能永远到不了判定线：滚到底就算全部到站
    if (maxScroll > 0 && y >= maxScroll - 4) idx = headingsRef.current.length - 1;

    setActive(idx);
    setProgress(maxScroll > 0 ? Math.min(1, y / maxScroll) : 1);
    // 真正往下读到底（不是短到一屏放得下）才算「読了」隐藏章（#33）
    if (maxScroll > box.clientHeight * 0.5 && y >= maxScroll - 4) collectStamp('read-through');
    setMarks((prev) => (sameMarks(prev, nextMarks) ? prev : nextMarks));
  }, [scrollRef]);

  // 收集标题：换文章、图片加载撑高正文、窗口尺寸变化时重新测量
  useEffect(() => {
    const box = scrollRef.current;
    if (!box) return;
    let frame = 0;
    const collect = () => {
      frame = 0;
      const els = Array.from(box.querySelectorAll<HTMLElement>('.study-prose h2, .study-prose h3'));
      headingsRef.current = els;
      const next = els.map((el, i) => ({
        key: `${i}:${el.textContent ?? ''}`,
        label: (el.textContent ?? '').trim(),
        level: (el.tagName === 'H2' ? 2 : 3) as 2 | 3,
      }));
      setStops((prev) => (sameStops(prev, next) ? prev : next));
      measure();
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(collect);
    };

    lastActive.current = -1;
    setAnnounce(null);
    schedule();
    const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
    const prose = box.querySelector('.study-prose');
    if (prose) resize?.observe(prose);
    resize?.observe(box);

    let scrollFrame = 0;
    const onScroll = () => {
      if (scrollFrame) return;
      scrollFrame = window.requestAnimationFrame(() => {
        scrollFrame = 0;
        measure();
      });
    };
    box.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      if (scrollFrame) window.cancelAnimationFrame(scrollFrame);
      resize?.disconnect();
      box.removeEventListener('scroll', onScroll);
    };
  }, [scrollRef, contentKey, measure]);

  // 进入新章节时播一次「次は」提示
  useEffect(() => {
    if (active === lastActive.current) return;
    const forward = active > lastActive.current;
    lastActive.current = active;
    if (active < 0 || !forward) return;
    setAnnounce(active);
    window.clearTimeout(announceTimer.current);
    announceTimer.current = window.setTimeout(() => setAnnounce(null), ANNOUNCE_MS);
  }, [active]);

  useEffect(() => () => window.clearTimeout(announceTimer.current), []);

  const jumpTo = (idx: number) => {
    const box = scrollRef.current;
    const el = headingsRef.current[idx];
    if (!box || !el) return;
    const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - JUMP_OFFSET;
    box.scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };

  const hasRoute = stops.length >= 2;
  const arrived = progress >= 0.995;
  const announced = announce !== null ? stops[announce] : undefined;
  const nextStop = announce !== null ? stops[announce + 1] : undefined;
  const pct = Math.round(progress * 100);

  return (
    <>
      {/* 横向线路：所有宽度都显示，没有标题时退化为普通进度线 */}
      <div className="relative shrink-0 border-b border-sky-50 bg-white px-3 sm:px-4">
        <div
          role="progressbar"
          aria-label="阅读进度"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className={`relative ${hasRoute ? 'h-5' : 'h-1.5'}`}
        >
          <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-sky-100" />
          <span
            aria-hidden="true"
            className="absolute top-1/2 left-0 h-[3px] -translate-y-1/2 rounded-full bg-gradient-to-r from-sky-400 to-cyan-500"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
        {hasRoute ? (
          <ol aria-label="本文路线图" className="pointer-events-none absolute inset-x-3 top-0 h-5 sm:inset-x-4">
            {stops.map((stop, idx) => {
              const passed = idx <= active;
              const big = stop.level === 2;
              return (
                <li
                  key={stop.key}
                  className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${(marks[idx] ?? 0) * 100}%` }}
                >
                  <button
                    type="button"
                    onClick={() => jumpTo(idx)}
                    title={stop.label}
                    aria-label={`跳到：${stop.label}`}
                    aria-current={idx === active ? 'location' : undefined}
                    className="group pointer-events-auto flex h-5 w-5 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  >
                    <span
                      className={`block rounded-full border-2 transition-colors duration-200 motion-reduce:transition-none ${
                        big ? 'h-2.5 w-2.5' : 'h-1.5 w-1.5 border'
                      } ${passed ? 'border-sky-500 bg-sky-500' : 'border-sky-300 bg-white group-hover:border-sky-500'}`}
                    />
                  </button>
                </li>
              );
            })}
          </ol>
        ) : null}

        {/* 车厢 LCD 风提示条（白底），只做视觉提示；读屏用户由 aria-current 获知位置 */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-full left-1/2 z-10 mt-2 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 transition-all duration-300 motion-reduce:transition-none ${
            announced ? 'translate-y-0 opacity-100' : '-translate-y-1 opacity-0'
          }`}
        >
          {announced ? (
            <div className="route-lcd flex items-center gap-2.5 rounded-lg border border-sky-200 bg-white/95 px-3 py-1.5 shadow-[0_6px_18px_-10px_rgba(14,116,144,0.45)] backdrop-blur">
              <span className="font-mono-tech rounded bg-sky-500 px-1.5 py-px text-[9px] font-bold tracking-[0.14em] text-white">
                {String((announce ?? 0) + 1).padStart(2, '0')}
              </span>
              <span className="min-w-0 truncate text-[12px] font-bold text-slate-800">{announced.label}</span>
              <span className="font-mono-tech shrink-0 text-[10px] tracking-[0.12em] text-sky-600">
                {nextStop ? '次は' : '終点まで'}
              </span>
              <span className="min-w-0 max-w-[11rem] truncate text-[12px] text-slate-500">
                {nextStop ? nextStop.label : title}
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {/* xl+：抽屉左侧的竖向路线显示屏 */}
      {hasRoute ? (
        <nav
          aria-label="本文路线图（竖向）"
          className="absolute top-1/2 right-full mr-5 hidden max-h-[72vh] w-56 -translate-y-1/2 xl:block"
        >
          <div className="line-panel-wrap">
            <div className="line-panel daylight-scroll max-h-[72vh] overflow-y-auto rounded-xl px-3 pt-3 pb-2.5">
              <p className="font-mono-tech mb-2.5 flex items-center justify-between text-[9px] font-bold tracking-[0.16em] text-sky-700">
                <span>ROUTE · 路線図</span>
                <span className="text-slate-400">{pct}%</span>
              </p>
              <ol className="relative">
                <span aria-hidden="true" className="absolute top-2.5 bottom-2.5 left-[11px] w-[3px] -translate-x-1/2 rounded-full bg-sky-100" />
                <span
                  aria-hidden="true"
                  className="absolute top-2.5 left-[11px] w-[3px] -translate-x-1/2 rounded-full bg-sky-500 transition-[height] duration-300 motion-reduce:transition-none"
                  style={{
                    height: `calc((100% - 20px) * ${arrived ? 1 : Math.max(0, active) / Math.max(1, stops.length)})`,
                  }}
                />
                {stops.map((stop, idx) => {
                  const current = idx === active && !arrived;
                  const passed = idx < active || (idx === active && arrived);
                  const big = stop.level === 2;
                  return (
                    <li key={stop.key} className="relative">
                      <button
                        type="button"
                        onClick={() => jumpTo(idx)}
                        aria-current={idx === active ? 'location' : undefined}
                        className={`group flex w-full items-center gap-2 rounded-md py-1 pr-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                          big ? '' : 'pl-0'
                        }`}
                      >
                        <span className="flex w-[22px] shrink-0 justify-center">
                          {current ? (
                            <span aria-hidden="true" className="route-train relative z-10 flex h-4 w-[18px] items-center justify-center rounded-[5px_9px_9px_5px] border-2 border-sky-500 bg-white">
                              <span className="h-1 w-2 rounded-sm bg-sky-400" />
                            </span>
                          ) : (
                            <span
                              className={`relative z-10 block rounded-full border-2 transition-colors duration-200 motion-reduce:transition-none ${
                                big ? 'h-3 w-3' : 'h-2 w-2'
                              } ${passed ? 'border-sky-500 bg-sky-500' : 'border-sky-300 bg-white group-hover:border-sky-500'}`}
                            />
                          )}
                        </span>
                        <span
                          className={`min-w-0 truncate ${big ? 'text-[12.5px]' : 'pl-1 text-[11.5px]'} ${
                            current
                              ? 'font-bold text-sky-700'
                              : passed
                                ? 'text-slate-500'
                                : 'text-slate-700 group-hover:text-slate-950'
                          }`}
                        >
                          {stop.label}
                        </span>
                      </button>
                    </li>
                  );
                })}
                {/* 终点站：读完时点亮 */}
                <li className="relative">
                  <span className="flex items-center gap-2 py-1">
                    <span className="flex w-[22px] shrink-0 justify-center">
                      <span
                        className={`relative z-10 block h-3 w-3 rotate-45 border-2 ${
                          arrived ? 'border-sky-500 bg-sky-500' : 'border-sky-300 bg-white'
                        }`}
                      />
                    </span>
                    <span className={`font-mono-tech text-[10px] tracking-[0.14em] ${arrived ? 'font-bold text-sky-700' : 'text-slate-400'}`}>
                      {arrived ? '終点 · 到着' : '終点'}
                    </span>
                  </span>
                </li>
              </ol>
            </div>
          </div>
        </nav>
      ) : null}
    </>
  );
}
