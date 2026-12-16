// Thin wrapper around Sleeper's public API (no auth, CORS-enabled).
// Docs: https://docs.sleeper.com — stats/projections endpoints are undocumented but public.

const V1 = 'https://api.sleeper.app/v1';
const V2 = 'https://api.sleeper.com';
const CACHE_NAME = 'fantasy-unwrapped-v1';
const POS_QUERY = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'].map(p => `position[]=${p}`).join('&');

async function cacheGet(url) {
  try {
    if (!('caches' in window)) return null;
    const c = await caches.open(CACHE_NAME);
    const res = await c.match(url);
    return res ? res.json() : null;
  } catch { return null; }
}

async function cachePut(url, data) {
  try {
    if (!('caches' in window)) return;
    const c = await caches.open(CACHE_NAME);
    await c.put(url, new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } }));
  } catch { /* storage full or unavailable: ignore */ }
}

/**
 * Fetch JSON. `immutable` data (finished weeks/seasons) is kept in Cache Storage so
 * re-opening the wrapped (or switching managers) is instant.
 */
export async function getJSON(url, { immutable = false, retries = 2 } = {}) {
  if (immutable) {
    const hit = await cacheGet(url);
    if (hit) return hit;
  }
  let lastErr;
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(url);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      const data = await res.json();
      if (immutable && data != null) cachePut(url, data);
      return data;
    } catch (e) {
      lastErr = e;
      await new Promise(r => setTimeout(r, 400 * (i + 1)));
    }
  }
  throw lastErr;
}

/** Run async tasks with a concurrency cap. */
export async function pool(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return out;
}

export const sleeper = {
  state: () => getJSON(`${V1}/state/nfl`),
  user: (name) => getJSON(`${V1}/user/${encodeURIComponent(name)}`),
  userLeagues: (userId, season) => getJSON(`${V1}/user/${userId}/leagues/nfl/${season}`),
  league: (id) => getJSON(`${V1}/league/${id}`),
  users: (id) => getJSON(`${V1}/league/${id}/users`),
  rosters: (id) => getJSON(`${V1}/league/${id}/rosters`),
  matchups: (id, week, immutable) => getJSON(`${V1}/league/${id}/matchups/${week}`, { immutable }),
  transactions: (id, week, immutable) => getJSON(`${V1}/league/${id}/transactions/${week}`, { immutable }),
  winnersBracket: (id) => getJSON(`${V1}/league/${id}/winners_bracket`),
  losersBracket: (id) => getJSON(`${V1}/league/${id}/losers_bracket`),
  drafts: (id) => getJSON(`${V1}/league/${id}/drafts`),
  draftPicks: (draftId, immutable) => getJSON(`${V1}/draft/${draftId}/picks`, { immutable }),
  // Weekly stats with team / opponent / game date per player (api.sleeper.com).
  weekStats: (season, week, immutable) =>
    getJSON(`${V2}/stats/nfl/${season}/${week}?season_type=regular&${POS_QUERY}`, { immutable }),
  // Weekly projections keyed by player id (lighter v1 endpoint).
  weekProjections: (season, week, immutable) =>
    getJSON(`${V1}/projections/nfl/regular/${season}/${week}`, { immutable }),
};

const PLAYERS_KEY = 'fu_players_v1';

/**
 * The full NFL player dictionary is ~2.5 MB gzipped, so we trim it to what we need
 * and keep it in localStorage for 24h (Sleeper asks clients to fetch it at most daily).
 */
export async function loadPlayers() {
  try {
    const raw = localStorage.getItem(PLAYERS_KEY);
    if (raw) {
      const { t, d } = JSON.parse(raw);
      if (Date.now() - t < 24 * 3600 * 1000) return d;
    }
  } catch { /* ignore */ }
  const all = await getJSON(`${V1}/players/nfl`);
  const d = {};
  for (const [id, p] of Object.entries(all || {})) {
    if (!p) continue;
    const pos = p.position || (p.fantasy_positions || [])[0];
    if (!['QB', 'RB', 'WR', 'TE', 'K', 'DEF'].includes(pos) && !(p.fantasy_positions || []).some(x => ['DL', 'LB', 'DB'].includes(x))) continue;
    d[id] = [
      pos === 'DEF' ? `${p.first_name} ${p.last_name}` : (p.full_name || `${p.first_name || ''} ${p.last_name || ''}`.trim()),
      pos,
      p.team || null,
      p.birth_date || null,
      p.years_exp ?? null,
      (p.fantasy_positions || [pos]).join('/'),
    ];
  }
  try { localStorage.setItem(PLAYERS_KEY, JSON.stringify({ t: Date.now(), d })); } catch { /* quota */ }
  return d;
}

/** Accepts a raw league id or any sleeper.com/sleeper.app URL containing one. */
export function parseLeagueId(input) {
  const s = String(input || '').trim();
  const m = s.match(/(\d{15,20})/);
  return m ? m[1] : null;
}
