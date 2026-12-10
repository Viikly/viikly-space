import { motion } from 'framer-motion';
import { BookOpen, Compass, Home, Layers, Orbit } from 'lucide-react';
import { DECK_META, type ObservatoryDeck } from '../../lib/router';
import { SPRING_SNAPPY } from '../fui/MotionTokens';

interface MobileDeckDockProps {
  activeDeck: ObservatoryDeck;
  onSelectDeck: (deck: ObservatoryDeck) => void;
}

function DeckIcon({ deck }: { deck: ObservatoryDeck }) {
  if (deck === 'works') return <Layers className="h-4 w-4" />;
  if (deck === 'notes') return <BookOpen className="h-4 w-4" />;
  if (deck === 'radar') return <Orbit className="h-4 w-4" />;
  if (deck === 'log') return <Compass className="h-4 w-4" />;
  return <Home className="h-4 w-4" />;
}

export function MobileDeckDock({ activeDeck, onSelectDeck }: MobileDeckDockProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-40 flex justify-center px-3 md:hidden">
      <nav
        aria-label="移动端舱室切换底栏"
        className="obs-glass-strong pointer-events-auto flex w-full max-w-md items-center justify-between gap-1 rounded-2xl border p-1.5 shadow-xl"
      >
        {DECK_META.map((item) => {
          const isActive = activeDeck === item.deck;
          return (
            <button
              key={item.deck}
              type="button"
              onClick={() => onSelectDeck(item.deck)}
              className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10.5px] font-medium transition-colors ${
                isActive ? 'obs-accent-text font-semibold' : 'text-slate-600'
              }`}
            >
              {isActive ? (
                <motion.span
                  layoutId="mobile-dock-pill"
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-xl bg-white shadow-2xs ring-1 ring-sky-200/80"
                />
              ) : null}
              <span className="relative z-10">
                <DeckIcon deck={item.deck} />
              </span>
              <span className="relative z-10 leading-none">{item.zhLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
