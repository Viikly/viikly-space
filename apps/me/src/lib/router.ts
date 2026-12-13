import { useCallback, useEffect, useState } from 'react';
import { STATIONS, type StationMeta } from './lineConfig';

export type ObservatoryDeck = 'lobby' | 'works' | 'notes' | 'radar' | 'guestbook' | 'log';

export interface DeckMeta extends StationMeta {
  index: string;
  zhLabel: string;
  enLabel: string;
}

export const DECK_META: DeckMeta[] = STATIONS.map((station) => ({
  ...station,
  index: station.number,
  zhLabel: station.zh,
  enLabel: station.romaji.toUpperCase(),
}));

export interface ParsedObservatoryRoute {
  valid: boolean;
  deck: ObservatoryDeck;
  noteSlug: string | null;
  /** `/notes/map`：手记线网图（#40）。`map` 因此是保留字，不能作为手记 slug。 */
  notesView?: 'map';
}

export const NOTES_MAP_PATH = '/notes/map';

export function normalizePathname(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed || '/';
}

export function parseObservatoryRoute(pathname: string): ParsedObservatoryRoute {
  const normalized = normalizePathname(pathname);
  if (normalized === '/') {
    return { valid: true, deck: 'lobby', noteSlug: null };
  }
  if (normalized === '/works') {
    return { valid: true, deck: 'works', noteSlug: null };
  }
  if (normalized === '/notes') {
    return { valid: true, deck: 'notes', noteSlug: null };
  }
  if (normalized === NOTES_MAP_PATH) {
    return { valid: true, deck: 'notes', noteSlug: null, notesView: 'map' };
  }
  if (normalized.startsWith('/notes/')) {
    const rawSlug = normalized.slice('/notes/'.length);
    if (!rawSlug || rawSlug.includes('/')) {
      return { valid: false, deck: 'notes', noteSlug: null };
    }
    try {
      return { valid: true, deck: 'notes', noteSlug: decodeURIComponent(rawSlug) };
    } catch {
      return { valid: false, deck: 'notes', noteSlug: null };
    }
  }
  if (normalized === '/radar') {
    return { valid: true, deck: 'radar', noteSlug: null };
  }
  if (normalized === '/guestbook') {
    return { valid: true, deck: 'guestbook', noteSlug: null };
  }
  if (normalized === '/log') {
    return { valid: true, deck: 'log', noteSlug: null };
  }
  return { valid: false, deck: 'lobby', noteSlug: null };
}

function resolveLegacyHashPath(hash: string): string | null {
  if (!hash || hash === '#') return null;
  if (hash.startsWith('#note-')) {
    const slug = hash.slice('#note-'.length).trim();
    return slug ? `/notes/${encodeURIComponent(decodeURIComponent(slug))}` : '/notes';
  }
  if (hash === '#works') return '/works';
  if (hash === '#notes') return '/notes';
  if (hash === '#skills') return '/radar';
  if (hash === '#guestbook') return '/guestbook';
  if (hash === '#chronicle' || hash === '#comm') return '/log';
  if (hash === '#identity') return '/';
  return null;
}

export function getDeckMeta(deck: ObservatoryDeck): DeckMeta {
  return DECK_META.find((item) => item.deck === deck) ?? DECK_META[0];
}

export function getStationMeta(deck: ObservatoryDeck): StationMeta {
  return STATIONS.find((item) => item.deck === deck) ?? STATIONS[0];
}

export function getAdjacentStations(deck: ObservatoryDeck): {
  prev: StationMeta | null;
  next: StationMeta | null;
} {
  const idx = STATIONS.findIndex((item) => item.deck === deck);
  if (idx < 0) {
    return { prev: null, next: STATIONS[1] ?? null };
  }
  return {
    prev: idx > 0 ? STATIONS[idx - 1] : null,
    next: idx < STATIONS.length - 1 ? STATIONS[idx + 1] : null,
  };
}

export function useObservatoryRouter() {
  const [route, setRoute] = useState<ParsedObservatoryRoute>(() => {
    if (typeof window === 'undefined') {
      return { valid: true, deck: 'lobby', noteSlug: null };
    }
    const legacyTarget = resolveLegacyHashPath(window.location.hash);
    if (legacyTarget && window.location.pathname === '/') {
      const nextUrl = `${legacyTarget}${window.location.search}`;
      window.history.replaceState(null, '', nextUrl);
    }
    return parseObservatoryRoute(window.location.pathname);
  });

  useEffect(() => {
    const syncFromLocation = () => {
      const legacyTarget = resolveLegacyHashPath(window.location.hash);
      if (legacyTarget) {
        const nextUrl = `${legacyTarget}${window.location.search}`;
        window.history.replaceState(null, '', nextUrl);
      }
      setRoute(parseObservatoryRoute(window.location.pathname));
    };

    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('hashchange', syncFromLocation);
    return () => {
      window.removeEventListener('popstate', syncFromLocation);
      window.removeEventListener('hashchange', syncFromLocation);
    };
  }, []);

  const pushPath = useCallback((nextPath: string, scrollTop = true) => {
    if (typeof window === 'undefined') return;
    const search = window.location.search;
    const targetUrl = `${nextPath}${search}`;
    if (`${window.location.pathname}${window.location.search}` !== targetUrl) {
      window.history.pushState(null, '', targetUrl);
    }
    setRoute(parseObservatoryRoute(nextPath));
    if (scrollTop) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const navigateDeck = useCallback(
    (deck: ObservatoryDeck) => {
      const meta = getDeckMeta(deck);
      pushPath(meta.path, true);
    },
    [pushPath]
  );

  const navigateNote = useCallback(
    (slug: string | null) => {
      if (slug) {
        pushPath(`/notes/${encodeURIComponent(slug)}`, false);
      } else {
        pushPath('/notes', false);
      }
    },
    [pushPath]
  );

  const navigateNotesView = useCallback(
    (view: 'board' | 'map') => pushPath(view === 'map' ? NOTES_MAP_PATH : '/notes', false),
    [pushPath]
  );

  return {
    route,
    navigateDeck,
    navigateNote,
    navigateNotesView,
  };
}
