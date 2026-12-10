import { useReducedMotion } from 'framer-motion';
import type { NowStatus, ProfileConfig } from '@viikly/shared';

interface LedBoardProps {
  statusState: ProfileConfig['statusState'];
  statusText: string;
  motto?: string;
  /** 后台「此刻状态 NOW」：启用且有标题时优先于个人档案的状态文本 */
  now?: NowStatus | null;
}

const STATUS_META: Record<
  ProfileConfig['statusState'],
  { label: string; dotClass: string }
> = {
  ONLINE: { label: '在线运行中', dotClass: 'bg-emerald-500' },
  BUILDING: { label: '整备建造中', dotClass: 'bg-amber-500' },
  AWAY: { label: '回送休息中', dotClass: 'bg-slate-400' },
};

export function LedBoard({ statusState, statusText, motto, now }: LedBoardProps) {
  const prefersReducedMotion = useReducedMotion();
  const meta = STATUS_META[statusState] ?? STATUS_META.ONLINE;
  const liveNow = now?.enabled && now.headline ? now : null;
  const line = (
    liveNow
      ? [liveNow.headline, ...liveNow.items.map((item) => `${item.label}：${item.value}`)]
      : [statusText || '晴空线全线平稳运行中', motto]
  )
    .filter(Boolean)
    .join('   ◆   ');

  return (
    <div className="line-panel-wrap w-full">
      <div className="line-panel flex items-center gap-3 overflow-hidden rounded-lg px-3 py-2">
        <div className="flex shrink-0 items-center gap-1.5 border-r border-slate-200 pr-3">
          <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
          <span className="font-mono-tech text-[10px] font-bold tracking-wider text-slate-700">
            运行情报 NOW
          </span>
        </div>

        <div className="min-w-0 flex-1 overflow-hidden rounded-md border border-sky-100 bg-sky-50/70 px-2.5 py-0.5">
          {prefersReducedMotion ? (
            <p className="dot-matrix block w-full truncate text-xs" title={`${meta.label} · ${line}`}>
              [{meta.label}] {line}
            </p>
          ) : (
            <div className="animate-marquee flex w-max whitespace-nowrap">
              <span className="dot-matrix pr-10 text-xs">
                [{meta.label}] {line}
              </span>
              <span aria-hidden="true" className="dot-matrix pr-10 text-xs">
                [{meta.label}] {line}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
