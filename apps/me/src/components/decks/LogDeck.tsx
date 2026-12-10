import type { SocialLinkItem, TimelineItem } from '@viikly/shared';
import type { ObservatoryDeck } from '../../lib/router';
import { StationHeader } from '../line/StationHeader';
import { FriendLinks } from '../log/FriendLinks';
import { Guestbook } from '../log/Guestbook';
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
      {/* 駅ノート留言 + 星轨友链（后端未启用时各自隐藏） */}
      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Guestbook />
        </div>
        <div className="lg:col-span-5">
          <FriendLinks />
        </div>
      </div>
    </div>
  );
}
