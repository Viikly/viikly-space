import type { ObservatoryDeck } from '../../lib/router';
import { Guestbook } from '../guestbook/Guestbook';
import { StationHeader } from '../line/StationHeader';

interface GuestbookDeckProps {
  onSelectDeck: (deck: ObservatoryDeck) => void;
}

/** VK04 留言站：独立的駅ノート留言簿（原先挂在终点站底部） */
export function GuestbookDeck({ onSelectDeck }: GuestbookDeckProps) {
  return (
    <div className="flex flex-col gap-2">
      <StationHeader deck="guestbook" onSelectDeck={onSelectDeck} />
      <Guestbook />
    </div>
  );
}
