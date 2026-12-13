import type { NoteItem } from '@viikly/shared';
import { GitBranch, TrainFront } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { ObservatoryDeck } from '../../lib/router';
import { StationHeader } from '../line/StationHeader';
import { DepartureBoard } from '../notes/DepartureBoard';
import { NoteNetworkMap } from '../notes/NoteNetworkMap';
import { NoteReaderDrawer } from '../notes/NoteReaderDrawer';

export type NotesView = 'board' | 'map';

interface NotesDeckProps {
  notes: NoteItem[];
  activeSlug: string | null;
  /** 地址栏决定的视图；阅读抽屉打开时为 null（沿用上一次的视图）。 */
  view: NotesView | null;
  onActiveSlugChange: (slug: string | null) => void;
  onViewChange: (view: NotesView) => void;
  onSelectDeck: (deck: ObservatoryDeck) => void;
}

const VIEW_TABS = [
  { view: 'board', label: '发车案内', sub: '时刻表', Icon: TrainFront },
  { view: 'map', label: '线网图', sub: '路線図', Icon: GitBranch },
] as const;

export function NotesDeck({
  notes,
  activeSlug,
  view,
  onActiveSlugChange,
  onViewChange,
  onSelectDeck,
}: NotesDeckProps) {
  // 从线网图打开的手记，关闭抽屉后回到线网图而不是时刻表
  const lastView = useRef<NotesView>(view ?? 'board');
  useEffect(() => {
    if (view) lastView.current = view;
  }, [view]);
  const shown: NotesView = view ?? lastView.current;

  return (
    <div className="flex flex-col gap-2">
      <StationHeader deck="notes" onSelectDeck={onSelectDeck} />
      <div role="tablist" aria-label="手记视图" className="mb-2 flex gap-2">
        {VIEW_TABS.map(({ view: v, label, sub, Icon }) => {
          const active = shown === v;
          return (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onViewChange(v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'border-sky-500 bg-sky-500 text-white shadow-sm'
                  : 'border-slate-200 bg-white/90 text-slate-600 hover:border-sky-300 hover:text-sky-700'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
              <span className={`font-mono-tech text-[10px] ${active ? 'text-sky-100' : 'text-slate-400'}`}>{sub}</span>
            </button>
          );
        })}
      </div>
      {shown === 'map' ? (
        <NoteNetworkMap onOpenNote={(slug) => onActiveSlugChange(slug)} />
      ) : (
        <DepartureBoard notes={notes} onOpenNote={(slug) => onActiveSlugChange(slug)} />
      )}
      <NoteReaderDrawer
        notes={notes}
        activeSlug={activeSlug}
        onActiveSlugChange={(slug) => {
          if (slug === null && lastView.current === 'map') onViewChange('map');
          else onActiveSlugChange(slug);
        }}
      />
    </div>
  );
}
