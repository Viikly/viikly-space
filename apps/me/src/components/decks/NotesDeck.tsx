import type { NoteItem } from '@viikly/shared';
import type { ObservatoryDeck } from '../../lib/router';
import { StudyNotesSection } from '../bento/StudyNotesSection';
import { StationHeader } from '../line/StationHeader';

interface NotesDeckProps {
  notes: NoteItem[];
  activeSlug: string | null;
  onActiveSlugChange: (slug: string | null) => void;
  onSelectDeck: (deck: ObservatoryDeck) => void;
}

export function NotesDeck({
  notes,
  activeSlug,
  onActiveSlugChange,
  onSelectDeck,
}: NotesDeckProps) {
  return (
    <div className="flex flex-col gap-2">
      <StationHeader deck="notes" onSelectDeck={onSelectDeck} />
      <StudyNotesSection
        notes={notes}
        activeSlug={activeSlug}
        onActiveSlugChange={onActiveSlugChange}
      />
    </div>
  );
}
