import type { SocialLinkItem, TimelineItem } from '@viikly/shared';
import type { ObservatoryDeck } from '../../lib/router';
import { ChronicleTimeline } from '../bento/ChronicleTimeline';
import { CommLinkBar } from '../bento/CommLinkBar';
import { StationHeader } from '../line/StationHeader';

interface LogDeckProps {
  timeline: TimelineItem[];
  socials: SocialLinkItem[];
  openSourceUrl?: string;
  onSelectDeck: (deck: ObservatoryDeck) => void;
}

export function LogDeck({
  timeline,
  socials,
  openSourceUrl,
  onSelectDeck,
}: LogDeckProps) {
  return (
    <div className="flex flex-col gap-6">
      <StationHeader deck="log" onSelectDeck={onSelectDeck} />
      <div className="grid grid-cols-1 lg:grid-cols-5">
        <ChronicleTimeline timeline={timeline} />
      </div>
      <CommLinkBar socials={socials} openSourceUrl={openSourceUrl} />
    </div>
  );
}
