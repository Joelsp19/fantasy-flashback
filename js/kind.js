// What kind of league this is, read from its settings and from what actually happened in it,
// and which slides only make sense in some kinds.
import { sum } from './model.js';

const OFFENSE = /^(pass|rush|rec|bonus_(pass|rush|rec|fd))(_|$)/;

export function leagueKind(M) {
  const tws = M.rids.flatMap((r) => M.weeks.map((w) => M.tw[r][w]).filter(Boolean)); const reg = tws.filter((t) => !t.isPlayoff);
  let off = 0, all = 0; // how much of the scoring is ordinary offense
  for (const t of tws) for (const p of t.starters) {
    const st = M.statRow[t.week]?.[p]?.stats; if (!st) continue; all += Math.abs(M.ptsOf(p, t.week)); for (const k in M.ss) if (M.ss[k] && st[k] && OFFENSE.test(k)) off += st[k] * M.ss[k];
  }
  const withProj = tws.filter((t) => t.projected); const ratio = sum(withProj.map((t) => t.projected)) / Math.max(1, sum(withProj.map((t) => Math.abs(t.pts))));
  return {
    chopped: M.chopped, // the lowest score goes home each week
    h2h: reg.filter((t) => t.opp != null).length >= reg.length / 2, // teams play each other
    usual: !all || off / all >= 0.4, // passing, rushing and catching decide it
    // in best ball the line-up is only known afterwards, so beating its projection says nothing
    proj: Number(M.league.settings.best_ball) === 1 ? false : withProj.length >= tws.length / 2 ? ratio > 0.5 && ratio < 2 : M.hasProj ? false : null, // null: there are none at all
    lineups: Number(M.league.settings.best_ball) !== 1, // managers pick who starts
  };
}

/** Slides that need a certain kind of league. Anything not listed works everywhere. */
const opponents = (k) => k.h2h, offense = (k) => k.usual, lineups = (k) => k.lineups;
export const NEEDS = {
  5.1: opponents, 5.3: opponents, 5.4: opponents, 5.6: (k) => k.proj !== false, 6.2: lineups, 6.5: lineups, 8.4: lineups, 8.5: opponents, 8.6: offense, 9.1: offense,
  10.1: opponents, 10.3: offense, 11.1: opponents, 11.2: opponents, 11.3: opponents, 11.4: (k) => k.h2h && k.lineups, 11.5: opponents, 11.6: opponents, 12.1: offense, 12.2: offense, 13.2: opponents,
};
