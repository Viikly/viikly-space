import type { ProjectItem } from '@viikly/shared';
import type { ObservatoryDeck } from '../../lib/router';
import { StationHeader } from '../line/StationHeader';
import { TrainFormation } from '../works/TrainFormation';

interface WorksDeckProps {
  projects: ProjectItem[];
  onSelectDeck: (deck: ObservatoryDeck) => void;
}

export function WorksDeck({ projects, onSelectDeck }: WorksDeckProps) {
  return (
    <div className="flex flex-col gap-2">
      <StationHeader deck="works" onSelectDeck={onSelectDeck} />
      <TrainFormation projects={projects} />
    </div>
  );
}

