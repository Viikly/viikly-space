import { ArrowUpRight, Github, Radio, Star } from 'lucide-react';
import type { GitHubActivitySnapshot, NowPublicPayload } from '@viikly/shared';

interface NowPanelProps {
  payload: NowPublicPayload | null;
}

/** 晴空蓝 5 级：0 为空白点阵 */
const LEVEL_FILL = ['#E8EEF5', '#BAE6FD', '#7DD3FC', '#38BDF8', '#0284C7'];
const CELL = 11;
const GAP = 3;
const MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

function relativeDays(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  if (days <= 0) return '今天';
  if (days === 1) return '昨天';
  return `${days} 天前`;
}

function Heatmap({ github }: { github: GitHubActivitySnapshot }) {
  const weeks = github.weeks.slice(-53);
  const width = weeks.length * (CELL + GAP) - GAP;
  const top = 14;
  const height = top + 7 * (CELL + GAP) - GAP;

  // 每月第一周的上方标月份
  const monthMarks: Array<{ x: number; label: string }> = [];
  let lastMonth = -1;
  weeks.forEach((week, wi) => {
    const first = week[0];
    if (!first) return;
    const month = Number(first.date.slice(5, 7)) - 1;
    if (month !== lastMonth) {
      if (wi < weeks.length - 2) monthMarks.push({ x: wi * (CELL + GAP), label: MONTHS[month] });
      lastMonth = month;
    }
  });

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full"
      role="img"
      aria-label={`过去一年共 ${github.totalContributions} 次 GitHub 贡献`}
    >
      {monthMarks.map((m) => (
        <text key={`${m.x}-${m.label}`} x={m.x} y={9} className="fill-slate-400" fontSize={8.5} fontFamily="var(--font-mono)">
          {m.label}
        </text>
      ))}
      {weeks.map((week, wi) =>
        week.map((day) => {
          const weekday = new Date(`${day.date}T00:00:00Z`).getUTCDay();
          return (
            <rect
              key={day.date}
              x={wi * (CELL + GAP)}
              y={top + weekday * (CELL + GAP)}
              width={CELL}
              height={CELL}
              rx={2.5}
              fill={LEVEL_FILL[day.level] ?? LEVEL_FILL[0]}
            >
              <title>{`${day.date} · ${day.count} 次贡献`}</title>
            </rect>
          );
        })
      )}
    </svg>
  );
}

/** 首页「沿線の今」：后台 NOW 状态 + GitHub 贡献点阵（#4）。两者都没有时整块隐藏。 */
export function NowPanel({ payload }: NowPanelProps) {
  const now = payload?.now.enabled && (payload.now.headline || payload.now.items.length) ? payload.now : null;
  const github = payload?.github && payload.github.weeks.length > 0 ? payload.github : null;
  if (!now && !github) return null;

  return (
    <section id="now" data-guide="此刻 NOW" aria-label="此刻状态与 GitHub 活动" className="line-panel-wrap scroll-mt-28">
      <div className="line-panel overflow-hidden rounded-2xl">
        <header className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-orange-500" />
            <h2 className="font-mono-tech text-xs font-bold tracking-[0.18em] text-slate-900">
              沿線の今 · NOW
            </h2>
          </div>
          {now?.updatedAt ? (
            <span className="font-mono-tech text-[11px] font-medium text-slate-500">
              更新于 {formatDate(now.updatedAt)}
            </span>
          ) : null}
        </header>

        <div className={`grid grid-cols-1 ${now && github ? 'lg:grid-cols-12' : ''}`}>
          {now ? (
            <div
              className={`flex flex-col gap-3 p-4 sm:p-5 ${
                github ? 'border-b border-slate-100 lg:col-span-5 lg:border-r lg:border-b-0' : ''
              }`}
            >
              <div>
                <span className="inline-flex items-center rounded-md border border-orange-200 bg-orange-50 px-1.5 py-0.5 text-[11px] font-bold text-orange-600">
                  特急 · 此刻
                </span>
                {now.headline ? (
                  <p className="mt-2 text-lg leading-snug font-bold text-slate-900">{now.headline}</p>
                ) : null}
                {now.body ? (
                  <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-line text-slate-600">{now.body}</p>
                ) : null}
              </div>
              {now.items.length > 0 ? (
                <ul className="flex flex-col gap-1.5">
                  {now.items.map((item) => (
                    <li
                      key={`${item.label}-${item.value}`}
                      className="flex items-center gap-2.5 rounded-lg border border-slate-100 bg-slate-50/75 px-3 py-1.5"
                    >
                      <span className="font-mono-tech w-[4.8rem] shrink-0 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                        {item.label}
                      </span>
                      {item.url ? (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-w-0 items-center gap-1 truncate text-[13px] font-semibold text-sky-700 hover:text-sky-900"
                        >
                          <span className="truncate">{item.value}</span>
                          <ArrowUpRight className="h-3 w-3 shrink-0" />
                        </a>
                      ) : (
                        <span className="truncate text-[13px] font-semibold text-slate-800">{item.value}</span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          {github ? (
            <div className={`flex min-w-0 flex-col gap-3 p-4 sm:p-5 ${now ? 'lg:col-span-7' : ''}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Github className="h-3.5 w-3.5" />
                  <a
                    href={`https://github.com/${encodeURIComponent(github.login)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-sky-700"
                  >
                    @{github.login}
                  </a>
                </span>
                <span className="font-mono-tech text-[11px] text-slate-500">
                  过去一年 <b className="text-sky-700">{github.totalContributions}</b> 次贡献
                </span>
              </div>
              <div className="daylight-scroll overflow-x-auto">
                <div className="min-w-[560px]">
                  <Heatmap github={github} />
                </div>
              </div>
              <div className="font-mono-tech flex items-center justify-end gap-1 text-[10px] text-slate-400">
                <span>少</span>
                {LEVEL_FILL.map((c) => (
                  <span key={c} className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: c }} />
                ))}
                <span>多</span>
              </div>
              {github.recentRepos.length > 0 ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {github.recentRepos.slice(0, 3).map((repo) => (
                    <a
                      key={repo.name}
                      href={repo.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex min-w-0 flex-col gap-1 rounded-xl border border-slate-100 bg-white px-3 py-2 transition-colors hover:border-sky-300 hover:bg-sky-50/40"
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-[13px] font-bold text-slate-900 group-hover:text-sky-700">
                          {repo.name}
                        </span>
                        {repo.stars > 0 ? (
                          <span className="font-mono-tech inline-flex shrink-0 items-center gap-0.5 text-[10px] text-slate-500">
                            <Star className="h-3 w-3" />
                            {repo.stars}
                          </span>
                        ) : null}
                      </span>
                      <span className="font-mono-tech flex items-center gap-1.5 text-[10px] text-slate-500">
                        {repo.language ? (
                          <>
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: /^#[0-9a-f]{3,8}$/i.test(repo.languageColor) ? repo.languageColor : '#94A3B8' }}
                            />
                            <span>{repo.language}</span>
                            <span>·</span>
                          </>
                        ) : null}
                        <span>{relativeDays(repo.pushedAt)}</span>
                      </span>
                    </a>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
