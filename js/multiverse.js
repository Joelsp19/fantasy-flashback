// The Fantasy Multiverse: playoff odds over time, alternate schedules and
// "what if" counterfactual seasons.
//
// ASSUMPTIONS (shown to the user in the app):
//  * Opponents' scores never change unless the scenario touches their roster.
//  * When a player is added back to a roster, he replaces the starter with the lowest
//    projection at a slot he can fill, only if his projection is higher. Projections, not
//    hindsight, decide lineups, so the counterfactual manager is as smart as Sleeper's projections.
//  * When a player leaves a roster, his slot goes to the best-projected eligible bench player.
//  * Rosters may temporarily exceed limits; no further moves cascade from the change.
//  * Seeding uses win % then points for.
import { sum, mean, sd, r1, r2, maxBy } from './model.js';

// deterministic PRNG so the same league always shows the same odds
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function gauss(rand) { let u = 0, v = 0; while (!u) u = rand(); while (!v) v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

/** Playoff odds after each regular-season week, via Monte Carlo of the remaining schedule. */
export function playoffOdds(M, sims = 600) {
  const N = M.playoffTeamsN || Math.ceil(M.n / 2);
  const reg = M.regWeeks;
  const fullReg = []; // include unplayed regular-season weeks for in-progress seasons
  const lastReg = M.pws < 99 ? M.pws - 1 : Math.max(...reg, 14);
  for (let w = 1; w <= lastReg; w++) fullReg.push(w);
  const pairs = {};
  for (const w of fullReg) {
    pairs[w] = [];
    const seen = new Set();
    for (const r of M.rids) { const t = M.tw[r][w]; if (t && t.opp != null && !seen.has(r)) { pairs[w].push([r, t.opp]); seen.add(r); seen.add(t.opp); } }
    if (!pairs[w].length) pairs[w] = M.upcoming[w] || [];
  }
  const allPts = M.rids.flatMap(r => reg.map(w => M.tw[r][w]?.pts).filter(x => x != null));
  const lgMean = mean(allPts); const lgSd = sd(allPts) || 20;
  const rand = rng(Number(String(M.league.league_id).slice(-8)) || 7);
  const odds = { 0: Object.fromEntries(M.rids.map(r => [r, N / M.n])) };
  for (let k = 1; k <= reg.length; k++) {
    const played = reg.slice(0, k); const future = fullReg.filter(w => w > played[played.length - 1] && pairs[w].length);
    const base = {}; const mu = {};
    for (const r of M.rids) {
      const rec = M.recordOf(r, played);
      base[r] = { W: rec.W + rec.T / 2, PF: rec.PF };
      const mine = played.map(w => M.tw[r][w]?.pts).filter(x => x != null);
      mu[r] = (mean(mine) * mine.length + lgMean * 3) / (mine.length + 3);
    }
    const made = Object.fromEntries(M.rids.map(r => [r, 0]));
    for (let s = 0; s < sims; s++) {
      const W = {}; const PF = {};
      for (const r of M.rids) { W[r] = base[r].W; PF[r] = base[r].PF; }
      for (const w of future) {
        const score = {};
        for (const r of M.rids) { score[r] = mu[r] + gauss(rand) * lgSd; PF[r] += score[r]; }
        for (const [a, b] of pairs[w]) { if (score[a] > score[b]) W[a]++; else W[b]++; }
        if (M.medianGames) [...M.rids].sort((a, b) => score[b] - score[a]).slice(0, M.n >> 1).forEach(r => W[r]++); // the top half also beats the median
      }
      const order = [...M.rids].sort((a, b) => W[b] - W[a] || PF[b] - PF[a]);
      for (let i = 0; i < N; i++) made[order[i]]++;
    }
    odds[played[played.length - 1]] = Object.fromEntries(M.rids.map(r => [r, made[r] / sims]));
  }
  return odds;
}

export function oddsStories(M, odds) {
  const weeks = Object.keys(odds).map(Number).sort((a, b) => a - b);
  const turning = {}; const impacts = []; // impacts: winner's effect on loser's odds
  for (const r of M.rids) {
    let best = null;
    for (let i = 1; i < weeks.length; i++) {
      const d = odds[weeks[i]][r] - odds[weeks[i - 1]][r];
      if (!best || Math.abs(d) > Math.abs(best.delta)) best = { w: weeks[i], delta: d, before: odds[weeks[i - 1]][r], after: odds[weeks[i]][r], result: M.tw[r][weeks[i]]?.result, opp: M.tw[r][weeks[i]]?.opp };
    }
    turning[r] = best;
  }
  for (let i = 1; i < weeks.length; i++) {
    const w = weeks[i];
    for (const r of M.rids) {
      const t = M.tw[r][w]; if (!t || t.result !== 'L') continue;
      impacts.push({ w, victim: r, assassin: t.opp, after: odds[w][r], drop: odds[weeks[i - 1]][r] - odds[w][r] });
    }
  }
  const assassin = maxBy(impacts, x => x.drop);
  const butterfly = {};
  for (const x of impacts) butterfly[x.assassin] = (butterfly[x.assassin] || 0) + Math.max(0, x.drop);
  const bf = Object.entries(butterfly).sort((a, b) => b[1] - a[1])[0];
  return { turning, assassin, butterfly: bf ? { rid: Number(bf[0]), total: bf[1] } : null, weeks };
}

/** Record of `rid` if they had played `other`'s schedule (all regular-season weeks). */
export function alternateUniverse(M) {
  const mat = {};
  for (const a of M.rids) {
    mat[a] = {};
    for (const b of M.rids) {
      let W = 0, L = 0, T = 0;
      for (const w of M.regWeeks) {
        const ta = M.tw[a][w]; const tb = M.tw[b][w]; if (!ta || !tb || tb.opp == null) continue;
        const opp = tb.opp === a ? b : tb.opp;
        const op = M.tw[opp][w].pts;
        if (ta.pts > op) W++; else if (ta.pts < op) L++; else T++;
        if (M.medianGames) { if (ta.pts > ta.median) W++; else if (ta.pts < ta.median) L++; else T++; } // the same whoever you play
      }
      mat[a][b] = { W, L, T };
    }
  }
  return mat;
}

// ------------------------------------------------------------------ counterfactual engine
function makeSim(M) {
  const valFor = (pid, w) => (M.hasProj ? M.projOf(pid, w) : mean(M.weeks.filter(x => x < w && M.played(pid, x)).map(x => M.ptsOf(pid, x))) || 0);

  /** Recompute a team-week score after roster edits. Returns new score. */
  function rescore(rid, w, add = [], remove = []) {
    const t = M.tw[rid][w]; if (!t) return 0;
    add = add.filter(p => !t.players.includes(p)); // already on the roster: the real lineup decision stands
    const starters = [...t.starters, ...t.empty.map(() => null)]; const slots = [...t.slots, ...t.empty];
    const rem = new Set(remove);
    const bench = [...t.bench.filter(p => !rem.has(p)), ...add];
    // vacated slots
    starters.forEach((s, i) => {
      if (!rem.has(s)) return;
      const cand = bench.filter(b => M.eligible(b, slots[i])).sort((a, b) => valFor(b, w) - valFor(a, w))[0];
      starters[i] = cand || null; if (cand) bench.splice(bench.indexOf(cand), 1);
    });
    // added players push out the weakest-projected eligible starter
    for (const p of add) {
      if (starters.includes(p) || !bench.includes(p)) continue;
      let worst = -1; let wv = Infinity;
      starters.forEach((s, i) => { if (s && M.eligible(p, slots[i]) && valFor(s, w) < wv) { wv = valFor(s, w); worst = i; } else if (!s && M.eligible(p, slots[i])) { wv = -1; worst = i; } });
      if (worst >= 0 && valFor(p, w) > wv) { const out = starters[worst]; starters[worst] = p; bench.splice(bench.indexOf(p), 1); if (out) bench.push(out); }
    }
    return sum(starters.filter(Boolean).map(p => M.ptsOf(p, w)));
  }

  /** changes: [{rid, from, to?, add:[], remove:[]}] → points override function */
  function override(changes) {
    const cache = {};
    for (const c of changes) for (const w of M.weeks) {
      if (w < c.from || (c.to != null && w > c.to)) continue;
      const k = `${c.rid}|${w}`;
      cache[k] = cache[k] || { add: [], remove: [] };
      cache[k].add.push(...c.add); cache[k].remove.push(...c.remove);
    }
    const memo = {};
    return (rid, w) => {
      const k = `${rid}|${w}`;
      if (!cache[k]) return M.tw[rid][w]?.pts ?? 0;
      if (memo[k] == null) memo[k] = rescore(rid, w, cache[k].add, cache[k].remove);
      return memo[k];
    };
  }
  return { rescore, override, valFor };
}

function outcome(M, rid, ptsFn) {
  const st = M.standings(ptsFn);
  const me = st.find(s => s.rid === rid);
  return { W: me.W, L: me.L, T: me.T, seed: me.seed, playoffs: me.seed <= (M.playoffTeamsN || 0), standings: st };
}

/** Replay the season's moves after one of them goes differently, week by week.
 *  start: {pid: {h: who holds the player in the what-if, r: who really does}}, at = index in `txs` of the changed move.
 *  A later trade falls through if someone no longer has what they gave; a later pickup fails if the player was never free. */
function replay(M, txs, at, from, start) {
  const D = new Map(Object.entries(start)); const changes = []; let i = at + 1;
  const settle = () => { for (const [p, d] of D) if (d.h === d.r) D.delete(p); };
  const step = (t) => {
    const adds = Object.entries(t.adds || {}), drops = Object.entries(t.drops || {}); const lacks = ([p, x]) => D.has(p) && D.get(p).h !== x;
    const off = t.type === 'trade' ? drops.some(lacks) : adds.some(([p]) => D.has(p) && D.get(p).h != null);
    const to = Object.fromEntries(adds);
    for (const [p, x] of drops) { const d = D.get(p) || { h: x, r: x }; const nr = to[p] ?? null; D.set(p, { h: off || d.h !== x ? d.h : nr, r: nr }); }
    for (const [p, y] of adds) { if (p in (t.drops || {})) continue; const d = D.get(p) || { h: null, r: null }; D.set(p, { h: off ? d.h : d.h ?? y, r: y }); }
    settle();
  };
  settle();
  for (const w of M.weeks) {
    if (w < from) continue;
    while (i < txs.length && txs[i].week <= w) step(txs[i++]);
    for (const [p, d] of D) { if (d.h != null) changes.push({ rid: d.h, from: w, to: w, add: [p], remove: [] }); if (d.r != null) changes.push({ rid: d.r, from: w, to: w, add: [], remove: [p] }); }
  }
  return changes;
}

/** All "what if" scenarios for one manager. */
export function multiverseFor(M, rid, T, L, altU) {
  const sim = makeSim(M);
  const real = outcome(M, rid, null);
  const scenarios = [];
  const lastReg = Math.max(...M.regWeeks, 0);
  const txs = [...M.done].sort((a, b) => a.week - b.week || (a.status_updated || a.created || 0) - (b.status_updated || b.created || 0));
  const before = (w) => { const i = txs.findIndex(t => t.week > w); return (i < 0 ? txs.length : i) - 1; };
  const at = (w, ok) => { const i = txs.findIndex(t => t.week === w && ok(t)); return i < 0 ? before(w) : i; };
  // the weeks whose result changes for this manager
  const flipped = (pts) => M.regWeeks.filter(w => { if (!M.tw[rid][w]) return false; const a = M.recordOf(rid, [w]), b = M.recordOf(rid, [w], pts); return a.W !== b.W || a.L !== b.L; });
  const push = (s) => {
    if (s.from > lastReg && s.kind !== 'lineup') return;
    const ptsFn = sim.override(s.changes);
    const o = outcome(M, rid, ptsFn);
    const myDelta = (o.W + o.T / 2) - (real.W + real.T / 2);
    // did it change anyone else's playoff fate?
    const flips = M.rids.filter(r => (M.seedOf[r] <= M.playoffTeamsN) !== (o.standings.find(x => x.rid === r).seed <= M.playoffTeamsN));
    scenarios.push({ ...s, out: o, weeks: flipped(ptsFn), winDelta: myDelta, playoffFlip: o.playoffs !== real.playoffs, otherFlips: flips.filter(r => r !== rid) });
  };

  // 1) undo each trade
  for (const d of T.tradeDetails) {
    const start = {}; for (const [p, x] of Object.entries(d.t.drops || {})) start[p] = { h: x, r: d.t.adds?.[p] ?? null };
    const changes = replay(M, txs, txs.indexOf(d.t) < 0 ? before(d.week) : txs.indexOf(d.t), d.week, start);
    push({ kind: 'trade', label: `never made the week ${d.week} trade`, detail: d, from: d.week, changes });
  }
  // 2) keep each dropped player (only the meaningful ones)
  for (const d of T.dropped.filter(x => x.after > 0).sort((a, b) => b.after - a.after)) {
    const changes = replay(M, txs, at(d.week, t => t.drops?.[d.pid] === rid), d.week, { [d.pid]: { h: rid, r: null } });
    push({ kind: 'drop', label: `never dropped ${M.name(d.pid)}`, pid: d.pid, from: d.week, changes });
  }
  // 3) win each failed waiver claim
  for (const b of L.waiverBattles.filter(b => b.loser === rid)) {
    const k = at(b.week, t => t.adds?.[b.pid] === b.winner); const start = { [b.pid]: { h: rid, r: b.winner } };
    if (txs[k]?.adds?.[b.pid] === b.winner) for (const [p, x] of Object.entries(txs[k].drops || {})) start[p] = { h: x, r: null };
    push({ kind: 'waiver', label: `won the waiver claim for ${M.name(b.pid)}`, pid: b.pid, rival: b.winner, from: b.week, changes: replay(M, txs, k, b.week, start) });
  }
  // 4) best single start/sit change each week (hindsight-free version: just the one swap)
  for (const w of M.regWeeks) {
    const t = M.tw[rid][w]; if (!t || t.result !== 'L') continue;
    let best = null;
    t.starters.forEach((s, i) => { for (const b of t.bench) if (M.eligible(b, t.slots[i])) { const g = M.ptsOf(b, w) - M.ptsOf(s, w); if (!best || g > best.g) best = { s, b, g }; } });
    if (best && best.g > t.oppPts - t.pts) {
      push({ kind: 'lineup', label: `started ${M.name(best.b)} over ${M.name(best.s)} in week ${w}`, from: w,
        changes: [{ rid, from: w, to: w, add: [best.b], remove: [best.s] }], swap: best, w });
    }
  }
  // fix lineup scenarios: forced swap regardless of projection
  for (const s of scenarios.filter(s => s.kind === 'lineup')) {
    const ptsFn = (r, w) => (r === rid && w === s.w ? M.tw[rid][w].pts + s.swap.g : M.tw[r][w]?.pts ?? 0);
    const o = outcome(M, rid, ptsFn);
    s.out = o; s.weeks = [s.w]; s.winDelta = (o.W + o.T / 2) - (real.W + real.T / 2); s.playoffFlip = o.playoffs !== real.playoffs;
  }

  // 5) other managers' schedules
  const schedules = M.rids.filter(o => o !== rid).map(o => ({ rid: o, ...altU[rid][o] }));
  const bestSched = maxBy(schedules, s => s.W - s.L); const worstSched = maxBy(schedules, s => s.L - s.W);

  // 6) perfect lineups every week (opponents unchanged)
  const perfect = outcome(M, rid, (r, w) => (r === rid ? M.tw[r][w]?.optimal ?? 0 : M.tw[r][w]?.pts ?? 0));

  const meaningful = scenarios.filter(s => s.winDelta !== 0 || s.playoffFlip);
  const playoffDecider = maxBy(scenarios.filter(s => s.playoffFlip), s => Math.abs(s.winDelta) + (s.kind === 'lineup' ? 0 : 0.5));
  return { real, scenarios: meaningful.sort((a, b) => Math.abs(b.winDelta) - Math.abs(a.winDelta)), allScenarios: scenarios, bestSched, worstSched, perfect, playoffDecider };
}

/** One start/sit change that would have knocked out the eventual champion. */
export function championDecider(M) {
  if (M.champion == null) return null;
  const games = M.playoffGames(M.champion).filter(g => g.decided && g.opp != null);
  let best = null;
  for (const g of games) {
    if (M.twoLeg(g.week)) continue; const t = M.tw[g.opp]?.[g.week]; const c = M.tw[M.champion]?.[g.week]; if (!t || !c) continue;
    const deficit = c.pts - t.pts;
    t.starters.forEach((s, i) => { for (const b of t.bench) if (M.eligible(b, t.slots[i])) {
      const gain = M.ptsOf(b, g.week) - M.ptsOf(s, g.week);
      if (gain > deficit && (!best || gain - deficit > best.spare)) best = { rid: g.opp, start: b, sit: s, w: g.week, round: g.round, gain: r2(gain), deficit: r2(deficit), spare: gain - deficit };
    } });
  }
  return best;
}

// ------------------------------------------------------------------ DNA + social network
export function fantasyDNA(M, all, prof, psych) {
  const P = (vals, v) => { const a = vals.filter(x => x != null); if (a.length < 2 || v == null || a.every(x => x === a[0])) return 50; return Math.round(100 * a.filter(x => x < v).length / (a.length - 1)); };
  const metric = {};
  for (const r of M.rids) {
    const T = all[r];
    const cvs = Object.values(T.agg).filter(a => a.startList.length >= 3).map(a => sd(a.startList) / Math.max(1, mean(a.startList)));
    const posInvest = (ps) => {
      const draftCap = T.picks.filter(p => M.pos(p.pid) === ps).reduce((x, p) => x + Math.max(0, 16 - p.round), 0);
      return draftCap + (T.posMoves[ps] || 0) * 2;
    };
    metric[r] = {
      risk: mean(cvs), activity: T.moves, trades: T.tradeDetails.length, loyalty: T.draftSurvival ?? null,
      optimization: M.kind.lineups ? T.efficiency : null, star: prof[r].starShare, adapt: T.uniqueKDef, cycling: T.lineupChurn,
      quant: M.kind.proj === false ? null : T.adherence ?? null, treasure: T.waiverPts, tradeROI: T.tradeROI, young: prof[r].youngShare + prof[r].rookieShare,
      rb: posInvest('RB'), wr: posInvest('WR'),
      ...(() => { const h = ['QB', 'RB', 'WR', 'TE'].map(ps => ({ ps, v: mean(M.weeks.filter(w => M.tw[r][w]).map(w => M.tw[r][w].players.filter(p => M.pos(p) === ps).length)) / Math.max(1, M.slots.filter(s => s === ps).length) })); const top = maxBy(h, x => x.v); return { hoard: top.v, hoardPos: top.ps }; })(),
      panic: psych[r].panic.v,
    };
  }
  const out = {};
  const col = (k) => M.rids.map(r => metric[r][k]);
  for (const r of M.rids) {
    const m = metric[r]; const p = (k) => P(col(k), m[k]);
    const dims = {
      'Risk-Taking': p('risk'), Activity: p('activity'), Loyalty: p('loyalty'), Optimization: p('optimization'),
      'Star Dependency': p('star'), Adaptability: p('cycling'), Streaming: p('adapt'),
    };
    const rbVsWr = m.rb + m.wr ? m.rb / (m.rb + m.wr) : 0.5;
    const archetypes = [
      ['The Gambler', dims['Risk-Taking'], 'You chase ceilings. Boom-or-bust players and gut calls defined your season.'],
      ['The Quant', m.quant == null ? 0 : p('quant') * 0.9 + dims.Optimization * 0.1, 'Projections are scripture. You trusted the numbers almost every week.'],
      ['The Day Trader', m.trades >= 2 ? p('trades') * 0.7 + dims.Activity * 0.3 : 0, 'The trade button is worn out. Your roster had more turnover than a bad QB.'],
      ['The Loyalist', m.loyalty == null ? 0 : dims.Loyalty * 0.7 + (100 - dims.Activity) * 0.3, "You dance with the ones that brought you. Draft day picks stayed put."],
      ['Stars and Scrubs', dims['Star Dependency'], 'Two superstars and a prayer. When they ate, you ate.'],
      ['The Treasure Hunter', p('treasure'), 'You dig where others don\'t. The waiver wire was your personal gold mine.'],
      ['The Autopilot', M.kind.lineups ? (100 - dims.Activity) * 0.6 + (100 - dims.Adaptability) * 0.4 : 100 - dims.Activity, 'Set it and forget it. You trusted the process (or forgot your password).'],
      ['The Streamer', m.adapt ? dims.Streaming : 0, 'K and DEF? Week-to-week rentals. Nothing is permanent in your world.'],
      ['The RB Purist', M.kind.usual && rbVsWr > 0.58 ? 50 + (rbVsWr - 0.5) * 200 : 0, 'Zero RB? Never heard of it. You live and die by the ground game.'],
      ['The WR Enthusiast', M.kind.usual && rbVsWr < 0.42 ? 50 + (0.5 - rbVsWr) * 200 : 0, 'Give you all the pass catchers. Target share is your love language.'],
      ['The Prospect Collector', p('young'), 'Youth movement. Rookies and second-year breakouts fill your roster.'],
      ['The Panic Seller', m.panic >= 2 ? p('panic') : 0, 'One bad week and they\'re gone. Patience is not your virtue.'],
      ['The Hoarder', p('hoard') * 0.9, 'Depth at one position, stacked like canned goods before a storm.'],
      ['The Matchup Scientist', M.kind.lineups ? dims.Adaptability * 0.5 + dims.Optimization * 0.5 : 0, 'Every week is a new experiment, and your lineups follow the matchups.'],
      ['The Trade Shark', m.tradeROI != null && m.tradeROI > 0 ? p('tradeROI') : 0, 'You win trades. Ask your league mates, they know.'],
    ].sort((a, b) => b[1] - a[1]);
    const ps = Object.entries(all[r].posMoves).sort((a, b) => b[1] - a[1])[0];
    out[r] = { dims, archetype: { name: archetypes[0][0], blurb: archetypes[0][2], score: archetypes[0][1] }, secondary: { name: archetypes[1][0], score: archetypes[1][1] }, posPref: ps ? ps[0] : null, metric: m };
  }
  return out;
}

export function socialNetwork(M, all, L, oddsInfo) {
  const S = { perTeam: {} };
  // head-to-head
  const h2h = {};
  for (const r of M.rids) {
    h2h[r] = {};
    for (const w of M.weeks) { const t = M.tw[r][w]; if (!t || t.opp == null) continue;
      const x = (h2h[r][t.opp] = h2h[r][t.opp] || { W: 0, L: 0, diff: 0, games: 0 });
      x.games++; x.diff += t.pts - t.oppPts; if (t.result === 'W') x.W++; if (t.result === 'L') x.L++; }
  }
  // trades between pairs
  const tradePairs = {};
  for (const t of M.trades) for (let i = 0; i < t.rids.length; i++) for (let j = i + 1; j < t.rids.length; j++) {
    const k = [t.rids[i], t.rids[j]].sort((a, b) => a - b).join('-'); tradePairs[k] = (tradePairs[k] || 0) + 1;
  }
  S.tradePairs = tradePairs;
  // waiver rivalries
  const rival = {};
  for (const b of L.waiverBattles) { const k = `${b.loser}>${b.winner}`; rival[k] = (rival[k] || 0) + 1; }
  S.waiverEdges = rival;
  const tally = (side) => { const n = {}; for (const b of L.waiverBattles) (n[b[side]] = n[b[side]] || new Set()).add(`${b.week}|${b.pid}`); return Object.fromEntries(M.rids.map(r => [r, n[r]?.size || 0])); }; // one fight per player, however many wanted them
  S.fightsWon = tally('winner'); S.fightsLost = tally('loser');
  // value flows: started points generated by players a manager let go (drops + trades)
  const flows = {}; // giver -> receiver -> pts
  const held = {}; // player -> who had them, in order, with the week it began
  for (const p of M.picks) held[p.pid] = [{ r: p.rid, w: 0 }];
  for (const t of M.done) { for (const [pid, r] of Object.entries(t.drops)) if (!held[pid]) held[pid] = [{ r, w: 0 }]; for (const [pid, r] of Object.entries(t.adds)) { const h = (held[pid] = held[pid] || []); if (h[h.length - 1]?.r !== r) h.push({ r, w: t.week }); } }
  for (const r of M.rids) for (const [pid, a] of Object.entries(all[r].agg)) {
    for (const w of a.started) {
      // who had this player right before r, at the time?
      const path = (held[pid] || []).filter(h => h.w <= w); let idx = path.length - 1; while (idx >= 0 && path[idx].r !== r) idx--;
      const prev = idx > 0 ? path[idx - 1].r : null;
      if (prev == null || prev === r) continue;
      flows[prev] = flows[prev] || {}; flows[prev][r] = (flows[prev][r] || 0) + M.ptsOf(pid, w);
    }
  }
  S.flows = flows;
  const given = Object.fromEntries(M.rids.map(r => [r, sum(Object.values(flows[r] || {}))]));
  S.mostGenerous = maxBy(M.rids, r => given[r]);
  S.given = given;
  // main character: involvement in league headlines
  const headline = Object.fromEntries(M.rids.map(r => [r, 0]));
  for (const r of M.rids) headline[r] += all[r].tradeDetails.length * 3 + all[r].weeklyWins * 2 + (all[r].moves / 5);
  if (M.champion != null) headline[M.champion] += 6;
  const last = M.rids.find(r => M.place[r] === M.n); if (last != null) headline[last] += 4;
  for (const k of ['highestScore', 'lowestScore', 'highestLoss', 'lowestWin', 'biggestBlowout']) if (L[k]) headline[L[k].rid] += 2;
  if (L.robbery) for (const s of L.robbery.sides) headline[s.rid] += 3;
  S.mainCharacter = maxBy(M.rids, r => headline[r]);
  S.headline = headline;
  S.assassin = oddsInfo?.assassin || null;
  S.butterfly = oddsInfo?.butterfly || null;

  for (const r of M.rids) {
    const opps = Object.entries(h2h[r]).map(([o, x]) => ({ rid: Number(o), ...x }));
    const nemesis = maxBy(opps, x => (x.L - x.W) * 1000 - x.diff);
    const victim = maxBy(opps, x => (x.W - x.L) * 1000 + x.diff);
    const partners = Object.entries(tradePairs).filter(([k]) => k.split('-').map(Number).includes(r)).map(([k, c]) => ({ rid: k.split('-').map(Number).find(x => x !== r), count: c }));
    const lostTo = Object.entries(rival).filter(([k]) => Number(k.split('>')[0]) === r).map(([k, c]) => ({ rid: Number(k.split('>')[1]), count: c }));
    const benefactor = maxBy(Object.entries(flows).filter(([g]) => Number(g) !== r && flows[g][r]).map(([g, x]) => ({ rid: Number(g), pts: r1(x[r]) })), x => x.pts);
    S.perTeam[r] = {
      nemesis: nemesis && nemesis.L > 0 ? nemesis : null, victim: victim && victim.W > 0 ? victim : null,
      tradeFriend: maxBy(partners, x => x.count), neverTraded: M.rids.filter(o => o !== r && !partners.some(p => p.rid === o)),
      waiverRival: maxBy(lostTo, x => x.count), benefactor,
      custody: L.custody && L.custody.pair.includes(r) ? L.custody : null,
    };
  }
  return S;
}
