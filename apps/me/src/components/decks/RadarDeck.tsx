import type { SkillItem } from '@viikly/shared';
import type { ObservatoryDeck } from '../../lib/router';
import { SkillsMatrix } from '../bento/SkillsMatrix';
import { StationHeader } from '../line/StationHeader';

interface RadarDeckProps {
  skills: SkillItem[];
  onSelectDeck: (deck: ObservatoryDeck) => void;
}

export function RadarDeck({ skills, onSelectDeck }: RadarDeckProps) {
  return (
    <div className="flex flex-col gap-2">
      <StationHeader deck="radar" onSelectDeck={onSelectDeck} />
      <div className="grid grid-cols-1 lg:grid-cols-7">
        <SkillsMatrix skills={skills} />
      </div>
    </div>
  );
}
