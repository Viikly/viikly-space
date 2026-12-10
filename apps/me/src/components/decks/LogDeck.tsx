import { ArrowLeft, Compass } from 'lucide-react';
import type { SocialLinkItem, TimelineItem } from '@viikly/shared';
import { ChronicleTimeline } from '../bento/ChronicleTimeline';
import { CommLinkBar } from '../bento/CommLinkBar';

interface LogDeckProps {
  timeline: TimelineItem[];
  socials: SocialLinkItem[];
  openSourceUrl?: string;
  onBackToLobby: () => void;
}

export function LogDeck({
  timeline,
  socials,
  openSourceUrl,
  onBackToLobby,
}: LogDeckProps) {
  return (
    <div className="flex flex-col gap-8">
      <div className="obs-glass flex flex-wrap items-center justify-between gap-3 rounded-3xl border px-5 py-4 sm:px-6">
        <div>
          <span className="font-mono-tech obs-accent-text inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.2em]">
            <Compass className="h-3.5 w-3.5" />
            <span>DECK 04 // STATION LOG & SIGNALS</span>
          </span>
          <h1 className="font-editorial mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
            航行日志 · 轨迹与联络信号塔
          </h1>
        </div>

        <button
          type="button"
          onClick={onBackToLobby}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white bg-white/85 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>返回大厅</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5">
        <ChronicleTimeline timeline={timeline} />
      </div>

      <CommLinkBar socials={socials} openSourceUrl={openSourceUrl} />
    </div>
  );
}
