// Who was really hurt, from official injury reports and IR lists (data/injuries/<season>.json).
// Without that file a missed week is only known as "didn't play", and the injury slide stays out.
import { sum, mean } from './model.js';

const KEY = new Set(['QB', 'RB', 'WR', 'TE']);

export function buildInjuries(M, data) {
  const P = data?.players || null; const avg = {}; const left = (pid, w) => P?.[pid]?.x?.[w] || null;
  /** A player's points per game in games they finished. */
  const healthy = (pid) => { if (!(pid in avg)) { const g = M.weeks.filter((w) => M.played(pid, w) && !left(pid, w)); avg[pid] = { n: g.length, v: g.length ? mean(g.map((w) => M.ptsOf(pid, w))) : 0 }; } return avg[pid]; };
  /** Missed this week through injury? Null when fine, on a bye or unknown. */
  const out = (pid, w) => {
    if (!M.hasStats || M.played(pid, w) || M.onBye(pid, w) || !KEY.has(M.pos(pid))) return null;
    if (P) return P[pid]?.s?.[w] || (P[pid]?.p?.[w] ? 'Q' : null); // on the report and didn't play counts too
    return healthy(pid).n >= 4 && healthy(pid).v >= 7 ? '?' : null;
  };
  /** The injury behind a missed week; after leaving a game early it's on the next week's report. */
  const part = (pid, w, during = false) => { const p = P?.[pid]?.p || {}; for (const k of during ? [w + 1, w + 2, w] : [w, w + 1, w - 1, w - 2]) if (p[k]) return p[k].toLowerCase(); return null; };
  const matters = (pid) => (healthy(pid).n >= 2 ? healthy(pid).v >= 7 : (M.draftByPid[pid]?.pick || 999) <= 8 * M.n);

  const team = {}; for (const r of M.rids) {
    const by = {}; for (const w of M.weeks) for (const pid of M.tw[r][w]?.players || []) if (matters(pid) && out(pid, w)) (by[pid] = by[pid] || []).push(w);
    team[r] = { by, weeks: sum(Object.values(by).map((x) => x.length)), players: Object.keys(by).length, pts: sum(Object.entries(by).map(([p, x]) => (healthy(p).n >= 2 ? healthy(p).v * x.length : 0))) };
  }
  // averages dragged down by games that ended early
  const dragged = []; if (P) for (const pid of new Set(M.rids.flatMap((r) => M.weeks.flatMap((w) => M.tw[r][w]?.players || [])))) {
    const ws = M.weeks.filter((w) => left(pid, w) && M.played(pid, w)); const h = healthy(pid); if (!ws.length || h.n < 4 || h.v < 7) continue;
    const all = (h.v * h.n + sum(ws.map((w) => M.ptsOf(pid, w)))) / (h.n + ws.length); const worst = [...ws].sort((a, b) => M.ptsOf(pid, a) - M.ptsOf(pid, b))[0];
    const rid = M.rids.find((r) => M.tw[r][worst]?.players.includes(pid)); if (rid == null || h.v - all < 0.3) continue;
    dragged.push({ pid, rid, ws, w: worst, pts: M.ptsOf(pid, worst), ppg: all, healthy: h.v, drop: h.v - all, part: part(pid, worst, true), started: !!M.tw[rid][worst].starters.includes(pid) });
  }
  dragged.sort((a, b) => b.drop - a.drop);
  return { real: !!P, out, part, left, team, dragged, healthy };
}
