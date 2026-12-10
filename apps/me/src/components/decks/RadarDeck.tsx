import type { SkillItem } from '@viikly/shared';
import type { ObservatoryDeck } from '../../lib/router';
import { StationHeader } from '../line/StationHeader';
import { MetroMap } from '../radar/MetroMap';

interface RadarDeckProps {
  skills: SkillItem[];
  onSelectDeck: (deck: ObservatoryDeck) => void;
}

export function RadarDeck({ skills, onSelectDeck }: RadarDeckProps) {
  return (
    <div className="flex flex-col gap-2">
      <StationHeader deck="radar" onSelectDeck={onSelectDeck} />
      <MetroMap skills={skills} />
    </div>
  );
}
