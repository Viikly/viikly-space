import type { ProjectItem } from '@viikly/shared';
import type { ObservatoryDeck } from '../../lib/router';
import { ProjectsMatrix } from '../bento/ProjectsMatrix';
import { StationHeader } from '../line/StationHeader';

interface WorksDeckProps {
  projects: ProjectItem[];
  onSelectDeck: (deck: ObservatoryDeck) => void;
}

export function WorksDeck({ projects, onSelectDeck }: WorksDeckProps) {
  return (
    <div className="flex flex-col gap-2">
      <StationHeader deck="works" onSelectDeck={onSelectDeck} />
      <ProjectsMatrix projects={projects} />
    </div>
  );
}
