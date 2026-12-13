import {
  type GitHubActivitySnapshot,
  GitHubActivitySnapshotSchema,
  type GitHubSyncStatus,
  type NowStatus,
  NowStatusSchema,
} from '@viikly/shared';
import { getConfigValue, setConfigValue } from '../db/database.js';
import type { AppBindings } from '../env.js';

/** Must match the first entry of `triggers.crons` in wrangler.jsonc (the worker entry may only export handlers). */
export const GITHUB_CRON = '17 */6 * * *';

export const GITHUB_GRAPHQL_URL = 'https://api.github.com/graphql';
const FETCH_TIMEOUT_MS = 10_000;
export const MANUAL_REFRESH_COOLDOWN_MS = 60_000;
const LOGIN_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;

const LEVELS: Record<string, number> = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

// Only public data: contribution calendar + public repos the user owns, by last push.
export const ACTIVITY_QUERY = `query ViiklyActivity($login: String!) {
  user(login: $login) {
    login
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount contributionLevel } }
      }
    }
    repositories(first: 6, privacy: PUBLIC, ownerAffiliations: OWNER, isFork: false, orderBy: { field: PUSHED_AT, direction: DESC }) {
      nodes { name url description stargazerCount pushedAt isArchived primaryLanguage { name color } }
    }
  }
}`;

export function getGitHubConfig(env: AppBindings): { token: string; login: string } | null {
  const token = env.GITHUB_TOKEN?.trim();
  const login = env.GITHUB_LOGIN?.trim();
  if (!token || !login || !LOGIN_RE.test(login)) return null;
  return { token, login };
}

interface GraphQLDay {
  date: string;
  contributionCount: number;
  contributionLevel: string;
}
interface GraphQLRepo {
  name: string;
  url: string;
  description: string | null;
  stargazerCount: number;
  pushedAt: string | null;
  isArchived: boolean;
  primaryLanguage: { name: string; color: string | null } | null;
}
interface GraphQLResponse {
  data?: {
    user: {
      login: string;
      contributionsCollection: {
        contributionCalendar: { totalContributions: number; weeks: { contributionDays: GraphQLDay[] }[] };
      };
      repositories: { nodes: GraphQLRepo[] };
    } | null;
  };
  errors?: { message?: string }[];
}

export class GitHubSyncError extends Error {}

/** Maps a GraphQL response to the stored snapshot (validated with the shared Zod schema). */
export function mapGitHubResponse(body: GraphQLResponse, fetchedAt: Date): GitHubActivitySnapshot {
  if (body.errors?.length) {
    throw new GitHubSyncError(`GitHub GraphQL error: ${String(body.errors[0]?.message ?? 'unknown').slice(0, 160)}`);
  }
  const user = body.data?.user;
  if (!user) throw new GitHubSyncError('GitHub user not found');
  const cal = user.contributionsCollection.contributionCalendar;
  const snapshot = {
    login: user.login,
    fetchedAt: fetchedAt.toISOString(),
    totalContributions: cal.totalContributions,
    weeks: cal.weeks.map((w) =>
      w.contributionDays.map((d) => ({
        date: d.date,
        count: d.contributionCount,
        level: LEVELS[d.contributionLevel] ?? 0,
      }))
    ),
    recentRepos: user.repositories.nodes
      .filter((r) => !r.isArchived && r.pushedAt)
      .slice(0, 6)
      .map((r) => ({
        name: r.name,
        url: r.url,
        description: (r.description ?? '').slice(0, 200),
        language: r.primaryLanguage?.name ?? '',
        languageColor: r.primaryLanguage?.color ?? '',
        stars: r.stargazerCount,
        pushedAt: r.pushedAt as string,
      })),
  };
  const parsed = GitHubActivitySnapshotSchema.safeParse(snapshot);
  if (!parsed.success) throw new GitHubSyncError('GitHub response failed schema validation');
  return parsed.data;
}

export async function fetchGitHubActivity(
  cfg: { token: string; login: string },
  fetchImpl: typeof fetch = fetch,
  now: Date = new Date()
): Promise<GitHubActivitySnapshot> {
  let res: Response;
  try {
    res = await fetchImpl(GITHUB_GRAPHQL_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'viikly-space-worker',
      },
      body: JSON.stringify({ query: ACTIVITY_QUERY, variables: { login: cfg.login } }),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      // Workers reject redirect: 'error' unless the fetch_redirect_error flag is on (#116);
      // 'manual' never follows either, and a 3xx fails the res.ok check below.
      redirect: 'manual',
    });
  } catch (err) {
    const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    throw new GitHubSyncError(
      timedOut ? 'GitHub request timed out' : `GitHub request failed (${err instanceof Error ? err.name : 'unknown'})`
    );
  }
  if (!res.ok) {
    throw new GitHubSyncError(
      res.status === 401 ? 'GitHub token rejected (401)' : `GitHub responded with HTTP ${res.status}`
    );
  }
  return mapGitHubResponse((await res.json()) as GraphQLResponse, now);
}

const EMPTY_STATUS: GitHubSyncStatus = {
  configured: false,
  lastAttemptAt: '',
  lastSuccessAt: '',
  lastError: '',
  trigger: '',
};

export async function getGitHubSyncStatus(db: D1Database, env: AppBindings): Promise<GitHubSyncStatus> {
  const stored = (await getConfigValue<Partial<GitHubSyncStatus>>(db, 'github_sync')) ?? {};
  return { ...EMPTY_STATUS, ...stored, configured: Boolean(getGitHubConfig(env)) };
}

export async function getGitHubSnapshot(db: D1Database): Promise<GitHubActivitySnapshot | null> {
  const raw = await getConfigValue<unknown>(db, 'github_activity');
  const parsed = GitHubActivitySnapshotSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/**
 * Pulls the snapshot and persists it to D1. A failure keeps the previous snapshot
 * and only records a sanitized error, so the public page never goes blank.
 */
export async function syncGitHubActivity(
  db: D1Database,
  env: AppBindings,
  trigger: 'cron' | 'manual',
  fetchImpl: typeof fetch = fetch
): Promise<GitHubSyncStatus> {
  const cfg = getGitHubConfig(env);
  const previous = await getGitHubSyncStatus(db, env);
  const attemptAt = new Date();
  if (!cfg) {
    return previous;
  }
  let status: GitHubSyncStatus;
  try {
    const snapshot = await fetchGitHubActivity(cfg, fetchImpl, attemptAt);
    await setConfigValue(db, 'github_activity', snapshot);
    status = {
      configured: true,
      lastAttemptAt: attemptAt.toISOString(),
      lastSuccessAt: attemptAt.toISOString(),
      lastError: '',
      trigger,
    };
  } catch (err) {
    const message = err instanceof GitHubSyncError ? err.message : 'Unexpected sync error';
    status = { ...previous, configured: true, lastAttemptAt: attemptAt.toISOString(), lastError: message, trigger };
    console.warn(JSON.stringify({ message: 'github sync failed', trigger, error: message }));
  }
  await setConfigValue(db, 'github_sync', status);
  return status;
}

export async function getNowStatus(db: D1Database): Promise<NowStatus> {
  const raw = await getConfigValue<unknown>(db, 'now');
  const parsed = NowStatusSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : NowStatusSchema.parse({});
}
