import { useCallback, useEffect, useRef, useState } from 'react';
import { getStationMeta, type ObservatoryDeck } from '../../lib/router';

/**
 * 本站导览条（scroll-spy）
 *
 * 站台之间用火车左右切换，但站台内部其实还能往下滑。这条竖向导览条放在画面左侧，
 * 列出当前站台的各个区块：点击跳转，滚动时自动高亮所在区块。
 *
 * 区块由各组件自己声明：在根元素上加 `data-guide="区块名"` 即可，导览条按文档顺序收集，
 * 未渲染（返回 null）或高度为 0 的区块自动跳过。
 *
 * - xl 及以上：带节点的竖向面板；≥1400px 常显文字，较窄时悬停/聚焦出标签。
 * - xl 以下：左缘一条细进度线（纯装饰，不可交互），只提示「下面还有内容」。
 */

interface GuideItem {
  key: string;
  label: string;
}

interface StationGuideProps {
  deck: ObservatoryDeck;
  /** 阅读手记抽屉、换站转场时隐藏 */
  hidden?: boolean;
}

/** 区块顶部越过视口这一比例处即视为「到达」 */
const ACTIVE_LINE = 0.35;
/** 跳转时为吸顶路线栏留出的空间 */
const SCROLL_OFFSET = 104;

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function sameItems(a: GuideItem[], b: GuideItem[]): boolean {
  return a.length === b.length && a.every((item, i) => item.key === b[i]?.key);
}

function sameMarks(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((v, i) => Math.abs(v - (b[i] ?? 0)) < 0.002);
}

export function StationGuide({ deck, hidden = false }: StationGuideProps) {
  const station = getStationMeta(deck);
  const elementsRef = useRef<HTMLElement[]>([]);
  const [items, setItems] = useState<GuideItem[]>([]);
  const [active, setActive] = useState(0);
  const [progress, setProgress] = useState(0);
  const [scrollable, setScrollable] = useState(false);
  /** 每个区块在滚动进度（0–1）上的到达位置，用于窄屏细线上的刻度 */
  const [marks, setMarks] = useState<number[]>([]);
  /** 较窄桌面上的悬停/聚焦标签（面板有切角 clip-path，气泡只能放在面板外） */
  const navRef = useRef<HTMLElement>(null);
  const [peek, setPeek] = useState<{ idx: number; top: number } | null>(null);

  const measure = useCallback(() => {
    const els = elementsRef.current;
    const vh = window.innerHeight;
    const maxScroll = Math.max(document.documentElement.scrollHeight - vh, 0);
    const y = window.scrollY;
    const line = vh * ACTIVE_LINE;

    let idx = 0;
    const nextMarks = els.map((el, i) => {
      const top = el.getBoundingClientRect().top;
      if (top <= line) idx = i;
      if (i === 0 || maxScroll === 0) return 0;
      return Math.min(1, Math.max(0, (top + y - line) / maxScroll));
    });
    // 滚到底时最后几个区块可能永远够不到判定线，直接点亮最后一项
    if (y <= 4) idx = 0;
    else if (maxScroll > 0 && y >= maxScroll - 4) idx = els.length - 1;

    setActive(Math.max(0, idx));
    setScrollable(maxScroll > 24);
    setProgress(maxScroll > 0 ? Math.min(1, y / maxScroll) : 0);
    setMarks((prev) => (sameMarks(prev, nextMarks) ? prev : nextMarks));
  }, []);

  // 收集区块：换站、数据晚到、区块按需出现/消失时重新扫描
  useEffect(() => {
    let frame = 0;
    const collect = () => {
      frame = 0;
      const els = Array.from(document.querySelectorAll<HTMLElement>('[data-guide]')).filter(
        (el) => el.offsetHeight > 0
      );
      elementsRef.current = els;
      const next = els.map((el, i) => ({
        key: `${i}:${el.dataset.guide ?? ''}`,
        label: el.dataset.guide ?? '',
      }));
      setItems((prev) => (sameItems(prev, next) ? prev : next));
      measure();
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(collect);
    };

    schedule();
    const main = document.querySelector('main') ?? document.body;
    const mutations = new MutationObserver(schedule);
    mutations.observe(main, { childList: true, subtree: true });
    const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
    resize?.observe(main);
    window.addEventListener('resize', schedule);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      mutations.disconnect();
      resize?.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [deck, measure]);

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        measure();
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, [measure]);

  const jumpTo = (idx: number) => {
    const el = elementsRef.current[idx];
    if (!el) return;
    const top = idx === 0 ? 0 : el.getBoundingClientRect().top + window.scrollY - SCROLL_OFFSET;
    window.scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    setActive(idx);
  };

  const showPeek = (idx: number, target: HTMLElement) => {
    const nav = navRef.current;
    if (!nav) return;
    const navBox = nav.getBoundingClientRect();
    const box = target.getBoundingClientRect();
    setPeek({ idx, top: box.top - navBox.top + box.height / 2 });
  };

  if (items.length < 2) return null;

  const visible = !hidden;
  const showHint = scrollable && progress < 0.02;
  const fillHeight = items.length > 1 ? (active / (items.length - 1)) * 100 : 0;

  return (
    <>
      {/* xl+: 竖向导览面板 */}
      <nav
        ref={navRef}
        aria-label={`${station.zh}站 · 本站导览`}
        aria-hidden={visible ? undefined : true}
        className={`fixed top-1/2 left-4 z-30 hidden -translate-y-1/2 transition-opacity duration-300 motion-reduce:transition-none xl:block 2xl:left-6 ${
          visible ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div className="line-panel-wrap">
          <div className="line-panel rounded-xl px-2 pt-2.5 pb-2 min-[1400px]:pr-3.5">
            <p className="font-mono-tech mb-2 text-center text-[9px] font-bold tracking-[0.16em] text-sky-700 min-[1400px]:pl-1 min-[1400px]:text-left">
              {station.code}
              <span className="hidden text-slate-400 min-[1400px]:inline"> · 本站导览</span>
            </p>

            <ol className="relative">
              {/* 轨道：底色 + 已到达部分 */}
              <span
                aria-hidden="true"
                className="absolute top-3 bottom-3 left-[13px] w-[3px] -translate-x-1/2 rounded-full bg-sky-100"
              />
              <span
                aria-hidden="true"
                className="absolute top-3 left-[13px] w-[3px] -translate-x-1/2 rounded-full bg-sky-500 transition-[height] duration-300 motion-reduce:transition-none"
                style={{ height: `calc((100% - 24px) * ${fillHeight / 100})` }}
              />

              {items.map((item, idx) => {
                const isCurrent = idx === active;
                const isPassed = idx < active;
                return (
                  <li key={item.key} className="relative">
                    <button
                      type="button"
                      onClick={() => jumpTo(idx)}
                      onMouseEnter={(e) => showPeek(idx, e.currentTarget)}
                      onMouseLeave={() => setPeek(null)}
                      onFocus={(e) => showPeek(idx, e.currentTarget)}
                      onBlur={() => setPeek(null)}
                      aria-label={item.label}
                      aria-current={isCurrent ? 'location' : undefined}
                      tabIndex={visible ? undefined : -1}
                      className="group relative flex h-6 items-center gap-2 rounded-md pr-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                    >
                      <span className="flex w-[26px] shrink-0 justify-center">
                        <span
                          className={`relative z-10 block rounded-full border-2 transition-all duration-200 motion-reduce:transition-none ${
                            isCurrent
                              ? 'h-3.5 w-3.5 border-sky-500 bg-white shadow-[0_0_0_3px_rgba(14,165,233,0.18)]'
                              : isPassed
                                ? 'h-2.5 w-2.5 border-sky-500 bg-sky-500'
                                : 'h-2.5 w-2.5 border-sky-300 bg-white group-hover:border-sky-500'
                          }`}
                        />
                      </span>
                      {/* ≥1400px 常显；更窄时用面板外的气泡 */}
                      <span
                        aria-hidden="true"
                        className={`hidden text-[12px] whitespace-nowrap min-[1400px]:inline ${
                          isCurrent
                            ? 'font-bold text-sky-700'
                            : 'text-slate-500 group-hover:text-slate-900'
                        }`}
                      >
                        {item.label}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>

            <div
              aria-hidden="true"
              className={`font-mono-tech mt-1.5 flex flex-col items-center text-[9px] tracking-[0.14em] text-sky-600 transition-opacity duration-300 motion-reduce:transition-none min-[1400px]:flex-row min-[1400px]:gap-1 min-[1400px]:pl-1.5 ${
                showHint ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <span className="station-guide-hint">↓</span>
              <span className="hidden min-[1400px]:inline">下滑浏览本站</span>
            </div>
          </div>
        </div>

        {peek && items[peek.idx] ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-full ml-2 -translate-y-1/2 rounded-md border border-sky-100 bg-white/95 px-2 py-0.5 text-[12px] font-bold whitespace-nowrap text-sky-700 shadow-sm min-[1400px]:hidden"
            style={{ top: peek.top }}
          >
            {items[peek.idx]?.label}
          </span>
        ) : null}
      </nav>

      {/* xl 以下：左缘细进度线，只做提示，不拦截触摸 */}
      {scrollable ? (
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed top-[28vh] left-1 z-30 h-[40vh] w-[3px] rounded-full bg-sky-200/70 transition-opacity duration-300 motion-reduce:transition-none xl:hidden ${
            visible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <span
            className="absolute inset-x-0 top-0 rounded-full bg-sky-500"
            style={{ height: `${progress * 100}%` }}
          />
          {marks.map((mark, idx) => (
            <span
              key={items[idx]?.key ?? idx}
              className={`absolute left-1/2 h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full border ${
                idx <= active ? 'border-sky-500 bg-sky-500' : 'border-sky-300 bg-white'
              }`}
              style={{ top: `${mark * 100}%` }}
            />
          ))}
        </div>
      ) : null}
    </>
  );
}
