import { ArrowRight } from 'lucide-react';
import type { MePublicPayload } from '@viikly/shared';
import { STATIONS } from '../../lib/lineConfig';
import type { ObservatoryDeck } from '../../lib/router';
import { StationBadge } from '../line/StationBadge';

interface StopsGuideProps {
  data: MePublicPayload;
  onSelectDeck: (deck: ObservatoryDeck) => void;
  onOpenNote: (slug: string) => void;
}

export function StopsGuide({ data, onSelectDeck, onOpenNote }: StopsGuideProps) {
  const stopStations = STATIONS.slice(1); // VK01 起至终点
  const firstStop = stopStations[0];
  const lastStop = stopStations[stopStations.length - 1];
  const railEdge = 50 / Math.max(stopStations.length, 1);
  const firstProject = data.projects[0];
  const latestNotes = data.notes.slice(0, 2);
  const topSkills = data.skills.slice(0, 5);
  const latestTimeline = data.timeline[0];

  const countTextMap: Record<ObservatoryDeck, string> = {
    lobby: '始发站',
    works: `${data.projects.length} 件作品`,
    notes: `${data.notes.length} 篇手记`,
    radar: `${data.skills.length} 项技能`,
    guestbook: '駅ノート',
    log: `${data.timeline.length} 段历程`,
  };

  return (
    <section data-guide="停车导览" aria-label="晴空线各站停车导览" className="space-y-4">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className="h-4 w-1 rounded-full bg-sky-500" />
          <h2 className="font-mono-tech text-xs font-bold tracking-[0.2em] text-slate-800">
            LOCAL STOPS // 各站停车导览（{firstStop?.code} – {lastStop?.code}）
          </h2>
        </div>
        <span className="font-mono-tech text-[11px] font-medium text-slate-600">
          {stopStations.length} STATIONS AHEAD
        </span>
      </div>

      {/* Desktop Top Horizontal Rail Track Line (lg+) */}
      <div aria-hidden="true" className="relative hidden lg:block">
        <div className="mx-auto grid grid-cols-5 gap-4">
          {stopStations.map((st) => (
            <div key={st.code} className="relative flex flex-col items-center">
              <span className="h-3.5 w-3.5 rounded-full border-[3px] border-sky-600 bg-white shadow-2xs" />
              <span className="block h-5 w-0.5 bg-sky-400/80" />
            </div>
          ))}
        </div>
        <div
          className="pointer-events-none absolute top-[6px] -z-10 h-1 rounded-full bg-sky-500"
          style={{ left: `${railEdge}%`, right: `${railEdge}%` }}
        />
      </div>

      {/* Station Hanging Cards Grid (5 cols lg, 2 cols md, vertical rail mobile) */}
      <div className="relative pl-6 md:pl-0">
        {/* Mobile Vertical Left Track */}
        <div
          aria-hidden="true"
          className="absolute top-6 bottom-6 left-2 w-1 rounded-full bg-sky-500 md:hidden"
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">
          {stopStations.map((station) => (
            <div key={station.code} className="relative flex flex-col">
              {/* Mobile Left Track Node */}
              <span
                aria-hidden="true"
                className="absolute top-6 -left-[22px] h-3.5 w-3.5 rounded-full border-[3px] border-sky-600 bg-white md:hidden"
              />

              <div className="line-panel-wrap flex h-full flex-col">
                <article className="line-panel flex flex-1 flex-col justify-between rounded-2xl p-4 sm:p-5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <StationBadge number={station.number} size="sm" />
                        <div>
                          <h3 className="font-editorial text-lg leading-tight font-bold text-slate-900">
                            {station.zh}
                          </h3>
                          <p className="text-[11px] font-medium whitespace-nowrap text-sky-700">
                            {station.kana} · {station.romaji}
                          </p>
                        </div>
                      </div>
                    </div>

                    <p className="mt-2.5 text-xs font-medium text-slate-500">{station.tagline}</p>

                    {/* Station-Specific Preview */}
                    <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                      {station.deck === 'works' ? (
                        firstProject ? (
                          <div>
                            <p className="font-mono-tech text-[10px] font-semibold text-sky-600">
                              领衔车厢 · {firstProject.subdomainLabel}
                            </p>
                            <p className="mt-0.5 truncate text-[13px] font-bold text-slate-900">
                              {firstProject.title}
                            </p>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400">暂无公开作品</p>
                        )
                      ) : null}

                      {station.deck === 'notes' ? (
                        latestNotes.length > 0 ? (
                          <ul className="space-y-1.5">
                            {latestNotes.map((note) => (
                              <li key={note.id}>
                                <button
                                  type="button"
                                  onClick={() => onOpenNote(note.slug)}
                                  className="w-full truncate text-left text-xs font-semibold text-slate-800 transition-colors hover:text-sky-600"
                                >
                                  ▸ {note.title}
                                </button>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-xs text-slate-400">暂无手记</p>
                        )
                      ) : null}

                      {station.deck === 'radar' ? (
                        <div className="flex flex-wrap gap-1">
                          {topSkills.map((sk) => (
                            <span
                              key={sk.id}
                              className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200/80"
                            >
                              {sk.name}
                            </span>
                          ))}
                        </div>
                      ) : null}

                      {station.deck === 'guestbook' ? (
                        <div>
                          <p className="font-mono-tech text-[10px] font-semibold text-sky-600">
                            车站笔记本
                          </p>
                          <p className="mt-0.5 text-[13px] leading-snug font-bold text-slate-900">
                            给晴空线留一句话
                          </p>
                        </div>
                      ) : null}

                      {station.deck === 'log' ? (
                        latestTimeline ? (
                          <div>
                            <p className="font-mono-tech text-[10px] font-semibold text-sky-600">
                              {latestTimeline.period}
                            </p>
                            <p className="mt-0.5 truncate text-[13px] font-bold text-slate-900">
                              {latestTimeline.title}
                            </p>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400">持续记录中</p>
                        )
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <span className="font-mono-tech truncate rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                      {countTextMap[station.deck]}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectDeck(station.deck)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-sky-600 transition-colors hover:text-sky-700"
                    >
                      <span>下车</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
