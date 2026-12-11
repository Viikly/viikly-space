import { ChevronLeft, ChevronRight } from 'lucide-react';
import { LINE } from '../../lib/lineConfig';
import { getAdjacentStations, getStationMeta, type ObservatoryDeck } from '../../lib/router';
import { StationBadge } from './StationBadge';

interface StationHeaderProps {
  deck: ObservatoryDeck;
  onSelectDeck: (deck: ObservatoryDeck) => void;
}

export function StationHeader({ deck, onSelectDeck }: StationHeaderProps) {
  const station = getStationMeta(deck);
  const { prev, next } = getAdjacentStations(deck);

  return (
    <div data-guide="站台" className="line-panel-wrap mb-6">
      <div className="line-panel overflow-hidden rounded-xl">
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-6">
          {/* Left: Mini Station Nameplate */}
          <div className="flex items-center gap-3.5">
            <StationBadge number={station.number} size="md" />
            <div>
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h1 className="font-editorial text-[30px] leading-none font-bold text-slate-900 sm:text-[32px]">
                  {station.zh}
                </h1>
                <span className="text-[11px] font-medium text-sky-700">
                  {station.kana} · {station.romaji}
                </span>
              </div>
              <p className="font-mono-tech mt-1 text-xs text-slate-500">
                {LINE.zh} {station.code} · {station.tagline}
              </p>
            </div>
          </div>

          {/* Right: Adjacent Station Switches */}
          <div className="flex flex-wrap items-center gap-2">
            {prev ? (
              <button
                type="button"
                onClick={() => onSelectDeck(prev.deck)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-sky-400 hover:text-sky-700"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>前站 {prev.zh}</span>
              </button>
            ) : null}
            {next ? (
              <button
                type="button"
                onClick={() => onSelectDeck(next.deck)}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50/75 px-3 py-1.5 text-xs font-semibold text-sky-700 transition-colors hover:border-sky-400 hover:bg-sky-100/80"
              >
                <span>次站 {next.zh}</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Full-Width 6px Line Color Strip */}
        <div aria-hidden="true" className="h-px w-full bg-amber-300/90" />
        <div className="h-1.5 w-full" style={{ backgroundColor: LINE.color }} />
      </div>
    </div>
  );
}
