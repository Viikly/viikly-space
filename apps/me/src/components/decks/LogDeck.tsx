import type { SocialLinkItem, TimelineItem } from '@viikly/shared';
import { BookOpenText, ChevronRight } from 'lucide-react';
import type { ObservatoryDeck } from '../../lib/router';
import { StationHeader } from '../line/StationHeader';
import { FriendLinks } from '../log/FriendLinks';
import { LineHistory } from '../log/LineHistory';
import { TransferGuide } from '../log/TransferGuide';

interface LogDeckProps {
  timeline: TimelineItem[];
  socials: SocialLinkItem[];
  openSourceUrl?: string;
  hour: number;
  onSelectDeck: (deck: ObservatoryDeck) => void;
}

export function LogDeck({
  timeline,
  socials,
  openSourceUrl,
  hour,
  onSelectDeck,
}: LogDeckProps) {
  return (
    <div className="flex flex-col gap-2">
      <StationHeader deck="log" onSelectDeck={onSelectDeck} />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <LineHistory timeline={timeline} />
        </div>
        <div className="lg:sticky lg:top-24 lg:col-span-5">
          <TransferGuide
            socials={socials}
            openSourceUrl={openSourceUrl}
            hour={hour}
          />
        </div>
      </div>
      {/* 星轨友链（后端未启用时隐藏） + 留言站入口 */}
      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <FriendLinks />
        </div>
        <div className="line-panel-wrap lg:col-span-5">
          <button
            type="button"
            onClick={() => onSelectDeck('guestbook')}
            className="line-panel group flex w-full items-center gap-3 rounded-2xl px-4 py-4 text-left transition-colors hover:bg-sky-50/60 sm:px-5"
          >
            <BookOpenText className="h-5 w-5 shrink-0 text-sky-600" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-slate-900">想留句话？回到前一站</span>
              <span className="mt-0.5 block text-xs text-slate-500">駅ノート留言簿在 VK04 留言站</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-sky-600 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
