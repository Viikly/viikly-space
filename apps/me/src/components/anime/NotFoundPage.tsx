import { ArrowLeft } from 'lucide-react';
import { useEffect } from 'react';
import { LINE } from '../../lib/lineConfig';
import { buildPortalReturnUrl, getLocalHour } from '../../lib/skyClock';
import { StationBadge } from '../line/StationBadge';
import { SkyStage } from '../sky/SkyStage';

export function NotFoundPage() {
  const hour = getLocalHour();

  useEffect(() => {
    document.title = 'VK?? · 此站不存在 | Viikly';
  }, []);

  return (
    <div className="relative flex min-h-screen items-center justify-center px-5">
      <SkyStage hour={hour} weather="clear" soundEnabled={false} interactive={false} />

      <div className="line-panel-wrap relative z-10 w-full max-w-lg">
        <main className="line-panel overflow-hidden rounded-2xl text-center">
          <div className="px-7 pt-7 pb-5">
            <p className="text-[11px] font-medium tracking-[0.35em] text-slate-500">
              {LINE.kana} · 臨時案内
            </p>

            <div className="mt-3 flex items-center justify-center gap-3">
              <StationBadge number="??" size="lg" />
              <div className="text-left">
                <p className="font-mono-tech text-xs font-bold tracking-wider text-sky-600">
                  ERROR 404 // UNKNOWN STATION
                </p>
                <h1 className="font-editorial text-2xl font-bold text-slate-900 sm:text-3xl">
                  この駅は存在しません
                </h1>
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-600">
              此站不存在或已停运（路径未收录于晴空线时刻表），请返回始发站重新乘车。
            </p>
          </div>

          <div className="h-2 w-full" style={{ backgroundColor: LINE.color }} />

          <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-7 py-4">
            <a
              href="/"
              className="anime-btn-sweep anime-skew inline-flex items-center rounded-xl border border-sky-500 bg-sky-50/75 px-4 py-2 text-xs font-bold text-sky-700"
            >
              <span className="anime-unskew inline-flex items-center gap-1.5">
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>返回晴空站</span>
              </span>
            </a>

            <a
              href={buildPortalReturnUrl(hour)}
              className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition-colors hover:border-sky-300 hover:text-sky-700"
            >
              viikly.com
            </a>
          </div>
        </main>
      </div>
    </div>
  );
}
