import type { NoteItem } from '@viikly/shared';
import type { ObservatoryDeck } from '../../lib/router';
import { StationHeader } from '../line/StationHeader';
import { DepartureBoard } from '../notes/DepartureBoard';
import { NoteReaderDrawer } from '../notes/NoteReaderDrawer';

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
      <DepartureBoard notes={notes} onOpenNote={(slug) => onActiveSlugChange(slug)} />
      <NoteReaderDrawer
        notes={notes}
        activeSlug={activeSlug}
        onActiveSlugChange={onActiveSlugChange}
      />
    </div>
  );
}
