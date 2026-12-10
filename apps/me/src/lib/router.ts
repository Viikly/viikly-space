import { useCallback, useEffect, useState } from 'react';

export type ObservatoryDeck = 'lobby' | 'works' | 'notes' | 'radar' | 'log';

export interface DeckMeta {
  deck: ObservatoryDeck;
  path: string;
  index: string;
  zhLabel: string;
  enLabel: string;
  tagline: string;
}

export const DECK_META: DeckMeta[] = [
  {
    deck: 'lobby',
    path: '/',
    index: '00',
    zhLabel: '大厅',
    enLabel: 'LOBBY',
    tagline: '晴空观测站主甲板与核心档案',
  },
  {
    deck: 'works',
    path: '/works',
    index: '01',
    zhLabel: '造物',
    enLabel: 'WORKS HANGAR',
    tagline: '线上子域矩阵、开源工程与实验站',
  },
  {
    deck: 'notes',
    path: '/notes',
    index: '02',
    zhLabel: '手记',
    enLabel: 'FIELD NOTES',
    tagline: '技术折腾记录、踩坑笔记与构思手稿',
  },
  {
    deck: 'radar',
    path: '/radar',
    index: '03',
    zhLabel: '星盘',
    enLabel: 'TELEMETRY',
    tagline: '技术栈能力分布与观测站信号参数',
  },
  {
    deck: 'log',
    path: '/log',
    index: '04',
    zhLabel: '日志',
    enLabel: 'STATION LOG',
    tagline: '成长轨迹时间线与跨站联络信号塔',
  },
];

export interface ParsedObservatoryRoute {
  valid: boolean;
  deck: ObservatoryDeck;
  noteSlug: string | null;
}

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
  if (hash === '#chronicle' || hash === '#comm') return '/log';
  if (hash === '#identity') return '/';
  return null;
}

export function getDeckMeta(deck: ObservatoryDeck): DeckMeta {
  return DECK_META.find((item) => item.deck === deck) ?? DECK_META[0];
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

  return {
    route,
    navigateDeck,
    navigateNote,
  };
}
