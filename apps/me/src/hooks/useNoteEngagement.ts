import { useCallback, useEffect, useState } from 'react';
import type { NoteBacklinksPayload, NoteEngagementPayload } from '@viikly/shared';
import { apiUrl } from '../lib/api';

const LIKED_KEY = 'viikly_me_liked_notes';
const VIEWED_KEY = 'viikly_me_viewed_notes';

function readSet(storage: Storage | undefined, key: string): Set<string> {
  try {
    const raw = storage?.getItem(key);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return new Set(Array.isArray(list) ? list.filter((v): v is string => typeof v === 'string') : []);
  } catch {
    return new Set();
  }
}

function addToSet(storage: Storage | undefined, key: string, value: string): void {
  try {
    const set = readSet(storage, key);
    set.add(value);
    storage?.setItem(key, JSON.stringify([...set].slice(-200)));
  } catch {
    // ignore storage errors
  }
}

function safeStorage(kind: 'local' | 'session'): Storage | undefined {
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return undefined;
  }
}

async function postAction(slug: string, action: 'view' | 'like'): Promise<NoteEngagementPayload | null> {
  try {
    const res = await fetch(apiUrl(`/api/public/notes/${encodeURIComponent(slug)}/${action}`), { method: 'POST' });
    return res.ok ? ((await res.json()) as NoteEngagementPayload) : null;
  } catch {
    return null;
  }
}

/**
 * 手记阅读数 / 点赞（#3）与反向链接（#40）。计数关闭或接口失败时返回 null，
 * 阅读本身永远不受影响。同一会话同一篇只上报一次阅读，点过赞的记在本机。
 */
export function useNoteEngagement(slug: string | null) {
  const [engagement, setEngagement] = useState<NoteEngagementPayload | null>(null);
  const [backlinks, setBacklinks] = useState<NoteBacklinksPayload | null>(null);
  const [liked, setLiked] = useState(false);
  const [liking, setLiking] = useState(false);

  useEffect(() => {
    setEngagement(null);
    setBacklinks(null);
    if (!slug) return undefined;
    let alive = true;
    setLiked(readSet(safeStorage('local'), LIKED_KEY).has(slug));

    const session = safeStorage('session');
    const alreadyViewed = readSet(session, VIEWED_KEY).has(slug);
    const request = alreadyViewed
      ? fetch(apiUrl(`/api/public/notes/${encodeURIComponent(slug)}/engagement`))
          .then((res) => (res.ok ? (res.json() as Promise<NoteEngagementPayload>) : null))
          .catch(() => null)
      : postAction(slug, 'view').then((payload) => {
          if (payload) addToSet(session, VIEWED_KEY, slug);
          return payload;
        });
    void request.then((payload) => {
      if (alive) setEngagement(payload?.enabled ? payload : null);
    });

    fetch(apiUrl(`/api/public/notes/${encodeURIComponent(slug)}/backlinks`))
      .then((res) => (res.ok ? (res.json() as Promise<NoteBacklinksPayload>) : null))
      .then((payload) => {
        if (alive) setBacklinks(payload?.enabled ? payload : null);
      })
      .catch(() => undefined);

    return () => {
      alive = false;
    };
  }, [slug]);

  const like = useCallback(async () => {
    if (!slug || liked || liking) return;
    setLiking(true);
    const payload = await postAction(slug, 'like');
    setLiking(false);
    if (payload?.enabled) {
      setEngagement(payload);
      setLiked(true);
      addToSet(safeStorage('local'), LIKED_KEY, slug);
    }
  }, [slug, liked, liking]);

  return { engagement, backlinks, liked, liking, like };
}
