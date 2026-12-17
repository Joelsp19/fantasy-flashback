// Season analytics: per-team metrics for every team (so we can rank within the league),
// league-wide stats and awards. Each metric is null when the data needed for it is missing.
import { sum, mean, sd, pct, r1, r2, maxBy, minBy } from './model.js';

const TD_KEYS = (ss) => Object.keys(ss).filter(k => /(^|_)td(_|$)/.test(k) && !k.includes('lng'));
const isSkill = (p) => ['QB', 'RB', 'WR', 'TE'].includes(p);

/** percentile rank of `v` within `arr` (0..100) */
export function prank(arr, v) {
  const vals = arr.filter(x => x != null && !Number.isNaN(x));
  if (vals.length < 2 || v == null) return 50;
  const below = vals.filter(x => x < v).length;
  const eq = vals.filter(x => x === v).length;
  return Math.round(((below + (eq - 1) / 2) / (vals.length - 1)) * 100);
}
/** 1-based rank (1 = highest value) */
export function rankOf(arr, v, asc = false) {
  const vals = arr.filter(x => x != null);
  return 1 + vals.filter(x => (asc ? x < v : x > v)).length;
}

// ---------------------------------------------------------------- per player on a team
function playerAgg(M, rid) {
  const agg = {};
  const g = (pid) => (agg[pid] = agg[pid] || { pid, rostered: [], started: [], benched: [], startedPts: 0, benchPts: 0, startList: [], projList: [], allList: [] });
  for (const w of M.weeks) {
    const t = M.tw[rid][w]; if (!t) continue;
    for (const pid of t.players) {
      const a = g(pid); a.rostered.push(w);
      const p = M.ptsOf(pid, w);
      a.allList.push({ w, p, played: M.played(pid, w) || p !== 0, bye: M.onBye(pid, w) });
      if (t.starters.includes(pid)) { a.started.push(w); a.startedPts += p; a.startList.push(p); a.projList.push(M.projOf(pid, w)); }
      else { a.benched.push(w); a.benchPts += p; }
    }
  }
  return agg;
}

function transactionsFor(M, rid) {
  const adds = []; const drops = []; const tradesIn = []; const tradesOut = [];
  for (const t of M.done) {
    for (const [pid, r] of Object.entries(t.adds)) if (r === rid) (t.type === 'trade' ? tradesIn : adds).push({ pid, week: t.week, tx: t });
    for (const [pid, r] of Object.entries(t.drops)) if (r === rid) (t.type === 'trade' ? tradesOut : drops).push({ pid, week: t.week, tx: t });
  }
  return { adds, drops, tradesIn, tradesOut, trades: M.trades.filter(t => t.rids.includes(rid)) };
}

// slot index -> slot name for a starter
const slotOfStarter = (M, t, pid) => t.slots[t.starters.indexOf(pid)];

/** Best single bench-for-starter swap in a team-week, scored by `val`. */
function bestSwap(M, t, val, filter = () => true) {
  let best = null;
  t.starters.forEach((s, i) => {
    const slot = t.slots[i];
    for (const b of t.bench) {
      if (!M.eligible(b, slot) || !filter(s, b)) continue;
      const gain = val(b) - val(s);
      if (!best || gain > best.gain) best = { start: b, sit: s, gain, slot };
    }
  });
  return best;
}

// ---------------------------------------------------------------- team metrics
export function teamMetrics(M, rid) {
  const T = { rid, team: M.teams[rid] };
  const weeksAll = M.weeks.filter(w => M.tw[rid][w]);
  const reg = M.regWeeks.filter(w => M.tw[rid][w]);
  const tws = weeksAll.map(w => M.tw[rid][w]);
  const regT = reg.map(w => M.tw[rid][w]);
  const n = M.n;

  // ----- placement / general
  T.record = M.records[rid];
  T.seed = M.seedOf[rid];
  T.place = M.place[rid];
  T.madePlayoffs = M.playoffTeams.has(rid);
  T.playoffGames = M.playoffGames(rid);
  T.champion = M.champion === rid;
  T.PF = r2(sum(regT.map(t => t.pts)));
  T.PFall = r2(sum(tws.map(t => t.pts)));
  T.weekly = tws.map(t => ({ w: t.week, pts: t.pts, rank: t.rank, result: t.result, opp: t.opp, oppPts: t.oppPts, margin: t.oppPts != null ? r2(t.pts - t.oppPts) : null, playoff: t.isPlayoff, projected: t.projected, optimal: t.optimal }));
  T.avgRank = r1(mean(regT.map(t => t.rank)));
  T.weeklyWins = regT.filter(t => t.rank === 1).length;

  // ----- luck
  let apW = 0, apL = 0, apT = 0, xW = 0;
  for (const t of regT) {
    const others = M.rids.filter(r => r !== rid && M.tw[r][t.week]).map(r => M.tw[r][t.week].pts);
    const beat = others.filter(x => t.pts > x).length; const tie = others.filter(x => x === t.pts).length;
    apW += beat; apT += tie; apL += others.length - beat - tie;
    if (others.length) xW += (beat + tie / 2) / others.length;
  }
  const h2h = regT.filter(t => t.result);
  const h2hW = h2h.filter(t => t.result === 'W').length + h2h.filter(t => t.result === 'T').length / 2;
  T.allPlay = { W: apW, L: apL, T: apT, pct: apW / Math.max(1, apW + apL + apT) };
  T.xW = r1(xW); T.h2hW = h2hW; T.luck = r1(h2hW - xW);
  const q = Math.max(1, Math.ceil(n * 0.25));
  T.robbed = h2h.filter(t => t.result === 'L' && t.rank <= q).map(t => ({ w: t.week, pts: t.pts, rank: t.rank, opp: t.opp, oppPts: t.oppPts }));
  T.stolen = h2h.filter(t => t.result === 'W' && t.rank > n - q).map(t => ({ w: t.week, pts: t.pts, rank: t.rank, opp: t.opp, oppPts: t.oppPts }));
  const oppAvg = (o) => mean(M.regWeeks.filter(w => M.tw[o][w]).map(w => M.tw[o][w].pts));
  T.oppCurse = h2h.length ? r1(mean(h2h.map(t => t.oppPts - oppAvg(t.opp)))) : 0;
  T.avgOppPts = h2h.length ? r1(mean(h2h.map(t => t.oppPts))) : 0;
  const close = tws.filter(t => t.result && Math.abs(t.pts - t.oppPts) < 10);
  T.clutch = { W: close.filter(t => t.result === 'W').length, L: close.filter(t => t.result === 'L').length, games: close.length };
  T.clutch.pct = close.length ? T.clutch.W / close.length : null;

  // Monday-night miracles (needs game dates from stats)
  const monday = (pid, w) => M.gameDay[w]?.[M.teamOfPlayer(pid, w)] === 1;
  T.mnf = null; T.mnfMeltdowns = null;
  if (M.hasStats) {
    T.mnf = []; T.mnfMeltdowns = [];
    for (const t of tws.filter(t => t.result)) {
      const o = M.tw[t.opp][t.week];
      const pre = sum(t.starters.filter(p => !monday(p, t.week)).map(p => M.ptsOf(p, t.week)));
      const oPre = sum(o.starters.filter(p => !monday(p, t.week)).map(p => M.ptsOf(p, t.week)));
      if (t.result === 'W' && pre < oPre) T.mnf.push({ w: t.week, deficit: r2(oPre - pre), opp: t.opp, heroes: t.starters.filter(p => monday(p, t.week)).sort((a, b) => M.ptsOf(b, t.week) - M.ptsOf(a, t.week)) });
      if (t.result === 'L' && pre > oPre) T.mnfMeltdowns.push({ w: t.week, lead: r2(pre - oPre), opp: t.opp });
      // garbage time: points from Monday games while trailing by more than the opponent could plausibly lose
      const myMon = sum(t.starters.filter(p => monday(p, t.week)).map(p => M.ptsOf(p, t.week)));
      const myMonProj = sum(t.starters.filter(p => monday(p, t.week)).map(p => M.projOf(p, t.week)));
      t._garbage = (oPre - pre > Math.max(15, myMonProj * 2) && t.result === 'L') ? myMon : 0;
    }
    T.garbage = r1(sum(tws.map(t => t._garbage || 0)));
  }

  // touchdown dependency
  if (M.hasStats) {
    const tdKeys = TD_KEYS(M.ss);
    let tdPts = 0, all = 0;
    for (const t of tws) for (const p of t.starters) {
      const st = M.statRow[t.week]?.[p]?.stats; all += M.ptsOf(p, t.week);
      if (st) for (const k of tdKeys) tdPts += (st[k] || 0) * M.ss[k];
    }
    T.tdDependency = all ? tdPts / all : null;
  }

  // ----- streaks
  const res = h2h.map(t => t.result);
  const streak = (ch) => { let best = 0, cur = 0, end = null; res.forEach((r, i) => { cur = r === ch ? cur + 1 : 0; if (cur > best) { best = cur; end = i; } }); return { len: best, from: end != null ? h2h[end - best + 1].week : null, to: end != null ? h2h[end].week : null }; };
  T.winStreak = streak('W'); T.loseStreak = streak('L');

  // underdog victories
  T.underdog = M.hasProj ? h2h.filter(t => t.result === 'W' && t.projected > 0 && M.tw[t.opp][t.week].projected > t.projected)
    .map(t => ({ w: t.week, by: r1(M.tw[t.opp][t.week].projected - t.projected), opp: t.opp })) : null;

  // eras
  const roll = [];
  for (let i = 0; i + 2 < tws.length; i++) roll.push({ from: tws[i].week, to: tws[i + 2].week, pts: tws[i].pts + tws[i + 1].pts + tws[i + 2].pts, rec: tws.slice(i, i + 3).map(t => t.result || '-').join('') });
  T.peak = maxBy(roll, x => x.pts); T.dark = minBy(roll, x => x.pts);

  // trajectory: average weekly rank, first half vs second half
  const half = Math.floor(regT.length / 2);
  const r1h = mean(regT.slice(0, half).map(t => t.rank)), r2h = mean(regT.slice(half).map(t => t.rank));
  T.arc = { firstHalfRank: r1(r1h), secondHalfRank: r1(r2h), delta: r1(r1h - r2h) }; // positive = improved
  const ptsArr = regT.map(t => t.pts);
  T.floor = r1(pct(ptsArr, 0.1)); T.ceiling = r1(pct(ptsArr, 0.9));
  T.mean = r1(mean(ptsArr)); T.sd = r1(sd(ptsArr));
  T.cv = T.mean ? T.sd / T.mean : 0;
  T.projBeat = M.hasProj ? tws.filter(t => t.projected > 0 && t.pts > t.projected).length / Math.max(1, tws.filter(t => t.projected > 0).length) : null;
  T.benchBeatStarters = tws.filter(t => t.benchPts > t.pts).map(t => t.week);
  T.highestBench = maxBy(tws, t => t.benchPts);

  // ----- manager
  const known = tws.filter(t => t.starters.length); // weeks imported from another app have a score but no lineup
  T.efficiency = sum(known.map(t => t.pts)) / Math.max(1, sum(known.map(t => t.optimal)));
  T.leftBehind = r1(sum(tws.map(t => t.optimal - t.pts)));
  T.avoidableLosses = tws.filter(t => t.result === 'L' && t.optimal > t.oppPts).map(t => t.week);
  let costliest = null; let worstSwap = null;
  const lost = tws.filter(t => t.result === 'L');
  for (const t of lost.length ? lost : tws) { // never lost, or nobody to lose to: any week's mistake will do
    const s = bestSwap(M, t, p => M.ptsOf(p, t.week)); if (!s || s.gain <= 0) continue;
    const deficit = t.oppPts - t.pts;
    const c = { ...s, w: t.week, deficit: r2(deficit), opp: t.opp, flips: t.result === 'L' && s.gain > deficit, saves: M.outWeek[rid] === t.week && t.pts + s.gain > Math.min(...M.rids.filter(r => r !== rid && M.tw[r][t.week]).map(r => M.tw[r][t.week].pts)), playoff: t.isPlayoff };
    if ((c.flips || c.saves) && (!costliest || c.gain > costliest.gain)) costliest = c;
    if (!worstSwap || c.gain > worstSwap.gain) worstSwap = c;
  }
  T.costliest = costliest || worstSwap;
  let greatest = null;
  for (const t of tws.filter(t => t.result === 'W')) {
    const margin = t.pts - t.oppPts;
    t.starters.forEach((s, i) => {
      for (const b of t.bench) {
        if (!M.eligible(b, t.slots[i])) continue;
        const projSays = M.hasProj ? M.projOf(b, t.week) > M.projOf(s, t.week) : true;
        const gain = M.ptsOf(s, t.week) - M.ptsOf(b, t.week);
        if (!projSays || gain <= margin) continue;
        if (!greatest || gain > greatest.gain) greatest = { start: s, sit: b, gain: r2(gain), margin: r2(margin), w: t.week, opp: t.opp, against: M.hasProj };
      }
    });
  }
  T.greatestDecision = greatest;

  // ----- players & transactions
  const agg = playerAgg(M, rid); T.agg = agg;
  const tx = transactionsFor(M, rid); T.tx = tx;
  const myPicks = M.picks.filter(p => p.rid === rid);
  T.picks = myPicks;
  const lastWeekPlayers = new Set(M.tw[rid][weeksAll[weeksAll.length - 1]]?.players || M.teams[rid].finalPlayers);
  T.draftSurvival = myPicks.length ? myPicks.filter(p => lastWeekPlayers.has(p.pid)).length / myPicks.length : null;

  // started points for this team from a set of (pid, fromWeek)
  const startedAfter = (pid, from) => sum((agg[pid]?.started || []).filter(w => w >= from).map(w => M.ptsOf(pid, w)));
  const waiverAdds = tx.adds.filter(a => a.tx.type === 'waiver' || a.tx.type === 'free_agent');
  T.waiverCount = waiverAdds.length;
  T.waiverPts = r1(sum([...new Set(waiverAdds.map(a => a.pid))].map(pid => startedAfter(pid, Math.min(...waiverAdds.filter(a => a.pid === pid).map(a => a.week))))));
  T.faabSpent = sum(waiverAdds.map(a => a.tx.bid || 0));
  T.bestPickup = maxBy([...new Set(waiverAdds.map(a => a.pid))].map(pid => ({ pid, week: Math.min(...waiverAdds.filter(a => a.pid === pid).map(a => a.week)), bid: waiverAdds.find(a => a.pid === pid)?.tx.bid })).map(x => ({ ...x, pts: r1(startedAfter(x.pid, x.week)) })), x => x.pts);

  // trades
  T.tradeDetails = tx.trades.map(t => {
    const got = Object.entries(t.adds).filter(([, r]) => r === rid).map(([p]) => p);
    const gave = Object.entries(t.drops).filter(([, r]) => r === rid).map(([p]) => p);
    const partner = t.rids.find(r => r !== rid);
    const gotPts = sum(got.map(p => M.seasonPts(p, t.week)));
    const gavePts = sum(gave.map(p => M.seasonPts(p, t.week)));
    return { t, week: t.week, partner, got, gave, picks: t.picks.length > 0 || t.faab, gotPts: r1(gotPts), gavePts: r1(gavePts), net: r1(gotPts - gavePts), gotStarted: r1(sum(got.map(p => startedAfter(p, t.week)))), picksIn: t.picks.filter(pk => pk.owner_id === rid).length, picksOut: t.picks.filter(pk => pk.previous_owner_id === rid).length };
  });
  const judged = T.tradeDetails.filter(d => !d.picks); // a deal with draft picks in it can't be judged on points
  T.tradeROI = judged.length ? r1(sum(judged.map(d => d.net))) : null;
  const sold = T.tradeDetails.flatMap(d => d.gave.map(p => ({ pid: p, after: r1(M.seasonPts(p, d.week)), week: d.week })));
  T.sellersRemorse = maxBy(sold, x => x.after);
  // drops
  const dropped = tx.drops.map(d => {
    const back = tx.adds.find(a => a.pid === d.pid && a.week >= d.week && a.tx.created > d.tx.created);
    const until = back ? back.week - 1 : 99;
    return { pid: d.pid, week: d.week, after: r1(M.seasonPts(d.pid, d.week, until)), by: M.ownership[M.weeks[M.weeks.length - 1]]?.[d.pid] };
  });
  T.dropped = dropped;
  T.prematureGoodbye = maxBy(dropped, x => x.after);
  // positional obsession
  const posMoves = {};
  for (const a of [...tx.adds, ...tx.tradesIn]) { const p = M.pos(a.pid); posMoves[p] = (posMoves[p] || 0) + 1; }
  T.posMoves = posMoves;
  T.positionalObsession = Object.entries(posMoves).sort((a, b) => b[1] - a[1])[0] || null;
  T.moves = tx.adds.length + T.tradeDetails.length;

  // greatest draft pick handled league-wide (needs all picks), see leagueMetrics

  // ----- injuries
  const ppg = {};
  for (const pid of Object.keys(agg)) {
    const g = M.weeks.filter(w => M.played(pid, w));
    ppg[pid] = g.length ? sum(g.map(w => M.ptsOf(pid, w))) / g.length : 0;
  }
  T.ppg = ppg;
  let injWeeks = 0, injTax = 0; const injByPlayer = {};
  for (const t of regT) {
    for (const pid of t.players) {
      if (!M.hasStats || M.played(pid, t.week) || M.onBye(pid, t.week)) continue;
      if (!isSkill(M.pos(pid)) || ppg[pid] < 7) continue; // only count players who mattered
      injWeeks++; injTax += ppg[pid];
      injByPlayer[pid] = (injByPlayer[pid] || 0) + 1;
    }
  }
  T.injuryWeeks = M.hasStats ? injWeeks : null;
  T.injuryTax = M.hasStats ? r1(injTax) : null;
  T.injByPlayer = injByPlayer;

  // ----- lineup projection adherence (for Quant / Overconfidence / Loss aversion)
  if (M.hasProj) {
    let dev = 0, devWin = 0, slotsN = 0; const adherence = [];
    for (const t of tws) {
      let wDev = 0;
      const spare = new Set(t.bench); // one benched player can only have replaced one starter
      t.starters.map((s, i) => [s, t.slots[i]]).sort((a, b) => M.projOf(a[0], t.week) - M.projOf(b[0], t.week)).forEach(([s, slot]) => {
        slotsN++;
        const better = maxBy([...spare].filter(b => M.eligible(b, slot) && M.projOf(b, t.week) > M.projOf(s, t.week) + 1.5), b => M.projOf(b, t.week));
        if (better) { spare.delete(better); dev++; wDev++; if (M.ptsOf(s, t.week) >= M.ptsOf(better, t.week)) devWin++; }
      });
      adherence.push({ w: t.week, rate: 1 - wDev / Math.max(1, t.starters.length), prev: null });
    }
    T.deviations = dev; T.deviationMiss = dev - devWin; T.deviationHit = dev ? devWin / dev : null; T.adherence = 1 - dev / Math.max(1, slotsN);
    T.adherenceByWeek = adherence;
  }

  // lineup cycling: starters changed week to week
  const changes = [];
  for (let i = 1; i < tws.length; i++) changes.push(tws[i].starters.filter(p => !tws[i - 1].starters.includes(p)).length);
  T.lineupChurn = mean(changes);
  T.uniqueKDef = new Set(tws.flatMap(t => t.starters.filter(p => ['K', 'DEF'].includes(M.pos(p))))).size;
  T.uniqueStarters = new Set(tws.flatMap(t => t.starters)).size;

  return T;
}

// ---------------------------------------------------------------- player awards for a team
export function playerAwards(M, T) {
  const rid = T.rid; const agg = Object.values(T.agg);
  const A = {};
  const nm = (pid) => M.name(pid);
  const ok = (x) => x && x.pid;
  const tws = M.weeks.map(w => M.tw[rid][w]).filter(Boolean);

  A.mvp = maxBy(agg, a => a.startedPts);
  const topCount = {};
  for (const t of tws) { const top = maxBy(t.starters, p => M.ptsOf(p, t.week)); if (top) topCount[top] = (topCount[top] || 0) + 1; }
  const bp = Object.entries(topCount).sort((a, b) => b[1] - a[1])[0];
  A.backpack = bp ? { pid: bp[0], weeks: bp[1], share: T.agg[bp[0]].startedPts / Math.max(1, sum(tws.map(t => t.pts))) } : null;
  A.reliable = minBy(agg.filter(a => a.startList.length >= 5 && mean(a.startList) >= 8 && Math.min(...a.startList) >= 4), a => sd(a.startList) / mean(a.startList));
  if (M.hasProj) {
    const under = agg.map(a => ({ ...a, under: a.startList.filter((p, i) => a.projList[i] > 0 && p < a.projList[i]).length, short: sum(a.startList.map((p, i) => (a.projList[i] > 0 ? a.projList[i] - p : 0))) }));
    A.heartbreaker = maxBy(under.filter(a => a.under >= 3), a => a.under * 100 + a.short);
    A.catfish = maxBy(under.filter(a => a.startList.length >= 3 && mean(a.projList) >= 10 && a.short > 0), a => a.short);
    A.tease = maxBy(under.filter(a => a.startList.length >= 4 && mean(a.projList) >= 12), a => a.under / a.startList.length);
    A.silentAssassin = maxBy(under.filter(a => a.startList.length >= 3 && mean(a.projList) < 11 && a.short < 0), a => -a.short);
  }
  A.toxicEx = maxBy(T.dropped.filter(d => d.after > 30), d => d.after);
  const addCounts = {}; for (const a of T.tx.adds) addCounts[a.pid] = (addCounts[a.pid] || 0) + 1;
  const sit = Object.entries(addCounts).filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1])[0];
  A.situationship = sit ? { pid: sit[0], times: sit[1] } : null;
  const redFlag = agg.map(a => ({ ...a, bad: a.startList.filter(p => p < 6).length })).filter(a => !['K', 'DEF'].includes(M.pos(a.pid)) && a.bad >= 3);
  A.redFlag = maxBy(redFlag, a => a.bad);
  A.benchWarmer = maxBy(agg.filter(a => a.started.length === 0 && a.rostered.length >= 3), a => a.rostered.length);
  // only games they played: sitting out a bye or an injury isn't being kept on the bench
  A.prisoner = maxBy(agg.map(a => { const g = new Set(a.allList.filter(x => x.played).map(x => x.w)); return { ...a, benched: a.benched.filter(w => g.has(w) && M.tw[rid][w].bench.includes(a.pid)), rostered: a.rostered.filter(w => g.has(w)) }; })
    .filter(a => a.pid !== A.benchWarmer?.pid && a.benched.length >= 4 && a.benched.length / a.rostered.length >= 0.7), a => a.benched.length);
  const inj = Object.entries(T.injByPlayer).sort((a, b) => b[1] - a[1])[0];
  A.hospital = inj ? { pid: inj[0], weeks: inj[1] } : null;
  A.insurance = maxBy(agg.filter(a => M.pos(a.pid) === 'RB' && a.started.length <= 1 && a.rostered.length >= 4 && (T.ppg[a.pid] || 0) < 6), a => a.rostered.length);
  A.oneHit = maxBy(agg.filter(a => a.allList.filter(x => x.played).length >= 4).map(a => {
    const best = Math.max(...a.allList.map(x => x.p)); const rest = a.allList.filter(x => x.played).map(x => x.p).sort((x, y) => y - x).slice(1);
    return { ...a, best, restAvg: mean(rest) };
  }).filter(a => a.best >= 20 && a.best >= 3 * Math.max(1, a.restAvg)), a => a.best / Math.max(1, a.restAvg));
  A.rollerCoaster = maxBy(agg.filter(a => a.startList.length >= 5), a => sd(a.startList));
  A.unappreciated = maxBy(agg.filter(a => a.benchPts > 0), a => a.benchPts);
  const clutch = {};
  for (const t of tws.filter(t => t.result === 'W' && t.pts - t.oppPts < 15)) for (const p of t.starters) if (M.ptsOf(p, t.week) > t.pts - t.oppPts) clutch[p] = (clutch[p] || 0) + 1;
  const cg = Object.entries(clutch).sort((a, b) => b[1] - a[1] || T.agg[b[0]].startedPts - T.agg[a[0]].startedPts)[0];
  A.clutchGene = cg ? { pid: cg[0], games: cg[1] } : null;
  // opponents' players
  let enemy = null; const kryp = {};
  for (const t of tws.filter(t => t.opp != null)) {
    const o = M.tw[t.opp][t.week];
    for (const p of o.starters) {
      const v = M.ptsOf(p, t.week);
      if (!enemy || v > enemy.pts) enemy = { pid: p, pts: v, w: t.week, by: t.opp };
      if (t.result === 'L') { kryp[p] = kryp[p] || { pid: p, pts: 0, games: 0 }; kryp[p].pts += v; kryp[p].games++; }
    }
  }
  A.publicEnemy = enemy;
  A.kryptonite = maxBy(Object.values(kryp).filter(k => k.games >= 2), k => k.pts) || maxBy(Object.values(kryp), k => k.pts);
  A.rideOrDie = maxBy(agg.filter(a => {
    const healthy = a.allList.filter(x => x.played && !x.bye).length;
    return healthy >= 5 && a.started.length / healthy >= 0.9;
  }), a => a.started.length);
  // personalities
  if (M.hasStats) {
    const touches = (a) => sum(a.started.map(w => { const s = M.statRow[w]?.[a.pid]?.stats || {}; return (s.rush_att || 0) + (s.rec || 0); }));
    A.workhorse = maxBy(agg.map(a => ({ ...a, touches: touches(a) })).filter(a => a.touches > 0), a => a.touches);
  }
  const half = M.weeks[Math.floor(M.weeks.length / 2)];
  A.lateBloomer = maxBy(agg.filter(a => a.rostered.length >= 6).map(a => {
    const g1 = M.weeks.filter(w => w < half && M.played(a.pid, w)).map(w => M.ptsOf(a.pid, w));
    const g2 = M.weeks.filter(w => w >= half && M.played(a.pid, w)).map(w => M.ptsOf(a.pid, w));
    return { ...a, gain: g1.length >= 2 && g2.length >= 2 ? mean(g2) - mean(g1) : -99, first: mean(g1), second: mean(g2) };
  }).filter(a => a.gain > 4), a => a.gain);
  A.diamond = maxBy(agg.filter(a => { const d = M.draftByPid[a.pid]; return (!d || d.round >= 10) && a.startedPts > 40; }), a => a.startedPts);
  for (const k of Object.keys(A)) if (!A[k] || !ok(A[k])) delete A[k];
  // Spread the love: a player can win at most two awards (MVP aside). Lower-priority duplicates are dropped.
  const order = ['backpack', 'rideOrDie', 'workhorse', 'toxicEx', 'publicEnemy', 'kryptonite', 'hospital', 'clutchGene', 'reliable', 'heartbreaker',
    'lateBloomer', 'silentAssassin', 'diamond', 'situationship', 'redFlag', 'benchWarmer', 'prisoner', 'unappreciated', 'oneHit', 'insurance',
    'rollerCoaster', 'catfish', 'tease'];
  const wins = {};
  for (const k of order) {
    if (!A[k]) continue;
    const p = A[k].pid;
    if ((wins[p] || 0) >= 2) { delete A[k]; continue; }
    wins[p] = (wins[p] || 0) + 1;
  }
  return A;
}

// ---------------------------------------------------------------- age, types, identity, football
export function rosterProfile(M, T) {
  const rid = T.rid;
  const tws = M.weeks.map(w => M.tw[rid][w]).filter(Boolean);
  const out = {};
  // ages
  const rosterAges = []; let wAge = 0, wPts = 0, young = 0, old = 0, rookie = 0, totalStarted = 0;
  for (const t of tws) {
    for (const p of t.players) { const a = M.P(p).age; if (a && M.pos(p) !== 'DEF') rosterAges.push(a); }
    for (const p of t.starters) {
      const v = M.ptsOf(p, t.week); totalStarted += v;
      const a = M.P(p).age; if (a && M.pos(p) !== 'DEF') { wAge += a * v; wPts += v; if (a < 25) young += v; if (a >= 30) old += v; }
      if (M.yexpAt(p) === 0) rookie += v;
    }
  }
  out.avgAge = rosterAges.length ? r1(mean(rosterAges)) : null;
  out.prodAge = wPts ? r1(wAge / wPts) : null;
  out.youngShare = totalStarted ? young / totalStarted : 0;
  out.oldShare = totalStarted ? old / totalStarted : 0;
  out.rookieShare = totalStarted ? rookie / totalStarted : 0;
  out.rookiesDrafted = T.picks.filter(p => M.yexpAt(p.pid) === 0).length;
  out.topRookie = maxBy(Object.values(T.agg).filter(a => M.yexpAt(a.pid) === 0), a => a.startedPts);

  // position shares of started points
  const byPos = {}; const byNfl = {};
  for (const t of tws) for (const p of t.starters) {
    const v = M.ptsOf(p, t.week); const ps = M.pos(p);
    byPos[ps] = (byPos[ps] || 0) + v;
    const nfl = M.teamOfPlayer(p, t.week); if (nfl) byNfl[nfl] = (byNfl[nfl] || 0) + v;
  }
  out.byPos = byPos; out.byNfl = byNfl; out.totalStarted = totalStarted;
  out.nflLoyalty = Object.entries(byNfl).sort((a, b) => b[1] - a[1])[0] || null;

  // star dependency
  const players = Object.values(T.agg).sort((a, b) => b.startedPts - a.startedPts);
  out.stars = players.slice(0, 2).map(a => a.pid);
  out.starShare = totalStarted ? sum(players.slice(0, 2).map(a => a.startedPts)) / totalStarted : 0;
  const wins = tws.filter(t => t.result === 'W');
  const boom = wins.filter(t => t.starters.some(p => M.ptsOf(p, t.week) >= 25 || (M.projOf(p, t.week) > 5 && M.ptsOf(p, t.week) >= 2 * M.projOf(p, t.week))));
  out.boomDependency = wins.length ? boom.length / wins.length : null;
  const avgOf = (pid) => T.ppg[pid] || 0;
  const needStars = wins.filter(t => { const excess = sum(out.stars.filter(s => t.starters.includes(s)).map(s => M.ptsOf(s, t.week) - avgOf(s))); return excess > 0 && excess > t.pts - t.oppPts; });
  out.winDependency = wins.length ? needStars.length / wins.length : null;

  // player types
  if (M.hasStats) {
    const season = {}; const weekly = {};
    for (const a of Object.values(T.agg)) {
      const s = {}; const games = M.weeks.filter(w => M.played(a.pid, w));
      for (const w of games) for (const [k, v] of Object.entries(M.statRow[w][a.pid].stats || {})) if (typeof v === 'number') s[k] = (s[k] || 0) + v;
      season[a.pid] = { s, g: games.length || 1 };
      weekly[a.pid] = games.map(w => M.ptsOf(a.pid, w));
    }
    const typeOf = (pid) => {
      const { s, g } = season[pid] || { s: {}, g: 1 }; const ps = M.pos(pid); const t = [];
      if (ps === 'WR' && s.rec_tgt >= 10) {
        const adot = (s.rec_air_yd || 0) / s.rec_tgt; const catchPct = (s.rec || 0) / s.rec_tgt;
        if (adot >= 13) t.push('Deep threat WR'); else if (adot < 9 && catchPct >= 0.66) t.push('Possession WR'); else t.push('All-purpose WR');
        if ((s.rec_yar || 0) / Math.max(1, s.rec || 0) >= 6) t.push('YAC merchant');
      }
      if (ps === 'RB') {
        if ((s.rec_tgt || 0) / g >= 4.5) t.push('Receiving RB');
        if ((s.rush_rz_att || 0) / Math.max(1, s.rush_att || 0) >= 0.16 || (s.rush_td || 0) / g >= 0.7) t.push('Goal-line RB');
        if (!t.length && (s.rush_att || 0) / g >= 8) t.push('Traditional rusher');
      }
      if (ps === 'QB' && g >= 2) t.push((s.rush_yd || 0) / g >= 25 || (s.rush_att || 0) / g >= 5.5 ? 'Dual-threat QB' : 'Pocket passer');
      if (ps === 'TE' && (s.rec_tgt || 0) / g >= 5) t.push('Receiving TE');
      const wk = weekly[pid] || [];
      if (wk.length >= 4 && pct(wk, 0.2) >= 10) t.push('High floor');
      if (wk.length >= 4 && pct(wk, 0.9) >= 24) t.push('High ceiling');
      return t;
    };
    const typePts = {};
    for (const a of Object.values(T.agg)) for (const ty of typeOf(a.pid)) typePts[ty] = (typePts[ty] || 0) + a.startedPts;
    out.typeShare = Object.fromEntries(Object.entries(typePts).map(([k, v]) => [k, totalStarted ? v / totalStarted : 0]));
    out.playerTypes = Object.fromEntries(Object.values(T.agg).filter(a => a.startedPts > 20).map(a => [a.pid, typeOf(a.pid)]));

    // football analytics: counting stats from started player-weeks
    const keys = ['pass_td', 'rush_td', 'rec_td', 'pass_yd', 'rush_yd', 'rec_yd', 'rec', 'rec_tgt', 'rush_att', 'pass_int', 'fum_lost', 'rec_drop', 'rec_yar', 'rec_air_yd', 'rec_rz_tgt', 'rush_rz_att', 'off_snp', 'rec_20_29', 'rec_30_39', 'rec_40p'];
    const fb = Object.fromEntries(keys.map(k => [k, 0]));
    let skillTouches = 0, recPts = 0, rushPts = 0, snapShare = [], rbRecPts = 0;
    for (const t of tws) for (const p of t.starters) {
      const st = M.statRow[t.week]?.[p]?.stats; if (!st) continue;
      for (const k of keys) fb[k] += st[k] || 0;
      if (['RB', 'WR', 'TE'].includes(M.pos(p))) skillTouches += (st.rush_att || 0) + (st.rec || 0);
      const rp = (st.rec || 0) * (M.ss.rec || 0) + (st.rec_yd || 0) * (M.ss.rec_yd || 0) + (st.rec_td || 0) * (M.ss.rec_td || 0) + Object.keys(st).filter(k => k.startsWith('bonus_rec_') && M.ss[k]).reduce((x, k) => x + st[k] * M.ss[k], 0);
      const ru = (st.rush_yd || 0) * (M.ss.rush_yd || 0) + (st.rush_td || 0) * (M.ss.rush_td || 0);
      recPts += rp; rushPts += ru;
      if (M.pos(p) === 'RB') rbRecPts += rp;
      if (st.tm_off_snp && isSkill(M.pos(p)) && M.pos(p) !== 'QB') snapShare.push(st.off_snp / st.tm_off_snp);
    }
    fb.explosive = fb.rec_20_29 + fb.rec_30_39 + fb.rec_40p; // runs aren't split by length, only each game's longest
    fb.redZone = fb.rec_rz_tgt + fb.rush_rz_att;
    fb.recShare = totalStarted ? recPts / totalStarted : 0;
    fb.rushShare = totalStarted ? rushPts / totalStarted : 0;
    fb.receptionShare = totalStarted ? (fb.rec * (M.ss.rec || 0)) / totalStarted : 0;
    fb.rbRecShare = totalStarted ? rbRecPts / totalStarted : 0;
    fb.snapShare = snapShare.length ? mean(snapShare) : null;
    const skillPts = sum(Object.entries(byPos).filter(([k]) => ['RB', 'WR', 'TE'].includes(k)).map(([, v]) => v));
    fb.ptsPerOpp = skillTouches ? (skillPts / skillTouches) : null;
    fb.tdDependency = T.tdDependency;
    fb.garbage = T.garbage;
    out.football = fb;
  }
  return out;
}

// ---------------------------------------------------------------- league-level
export function leagueMetrics(M, all) {
  const L = {};
  const teamWeeks = M.rids.flatMap(r => M.weeks.map(w => M.tw[r][w]).filter(Boolean));
  const games = teamWeeks.filter(t => t.result && t.rid < t.opp);
  L.highestScore = maxBy(teamWeeks, t => t.pts);
  L.lowestScore = minBy(teamWeeks, t => t.pts);
  L.lowestCombined = minBy(games, t => t.pts + t.oppPts);
  L.highestCombined = maxBy(games, t => t.pts + t.oppPts);
  L.highestLoss = maxBy(teamWeeks.filter(t => t.result === 'L'), t => t.pts);
  L.lowestWin = minBy(teamWeeks.filter(t => t.result === 'W'), t => t.pts);
  L.biggestBlowout = maxBy(teamWeeks.filter(t => t.result === 'W'), t => t.pts - t.oppPts);
  L.closestGame = minBy(teamWeeks.filter(t => t.result === 'W'), t => t.pts - t.oppPts);
  // greatest comeback: needs pre-Monday deficit (or largest underdog projection win)
  const comebacks = M.rids.flatMap(r => (all[r].mnf || []).map(m => ({ rid: r, ...m })));
  L.greatestComeback = maxBy(comebacks, c => c.deficit);
  L.biggestUpset = maxBy(M.rids.flatMap(r => (all[r].underdog || []).map(u => ({ rid: r, ...u }))), u => u.by);
  L.hardestSchedule = maxBy(M.rids, r => all[r].avgOppPts);
  L.easiestSchedule = minBy(M.rids, r => all[r].avgOppPts);
  L.oppBest = maxBy(M.rids, r => all[r].oppCurse);
  L.oppWorst = minBy(M.rids, r => all[r].oppCurse);

  // player journeys: distinct rosters per player
  const journeys = {};
  const startOwner = {};
  for (const p of M.picks) startOwner[p.pid] = p.rid;
  for (const pid of Object.keys(startOwner)) journeys[pid] = [startOwner[pid]];
  // in a keeper or dynasty league most players weren't drafted this year: they start where week 1 found them
  const first = M.rosterAt[M.weeks[0]] || {};
  for (const t of M.done) {
    for (const [pid, r] of Object.entries(t.drops)) if (!journeys[pid]) journeys[pid] = [r];
    for (const [pid, r] of Object.entries(t.adds)) {
      journeys[pid] = journeys[pid] || [];
      if (journeys[pid][journeys[pid].length - 1] !== r) journeys[pid].push(r);
    }
  }
  for (const r of M.rids) for (const pid of first[r] || []) if (!journeys[pid]) journeys[pid] = [r];
  L.journeys = journeys;
  const nomad = maxBy(Object.entries(journeys), ([, j]) => new Set(j).size * 10 + j.length);
  L.nomad = nomad && new Set(nomad[1]).size >= 2 ? { pid: nomad[0], path: nomad[1], teams: new Set(nomad[1]).size } : null;
  // custody battle: same player moved between the same two managers 2+ times
  const pairMoves = {};
  for (const [pid, path] of Object.entries(journeys)) for (let i = 1; i < path.length; i++) {
    const k = `${pid}|${[path[i - 1], path[i]].sort((a, b) => a - b).join('-')}`; pairMoves[k] = (pairMoves[k] || 0) + 1;
  }
  const cb = Object.entries(pairMoves).sort((a, b) => b[1] - a[1])[0];
  L.custody = cb && cb[1] >= 2 ? { pid: cb[0].split('|')[0], pair: cb[0].split('|')[1].split('-').map(Number), moves: cb[1] } : null;

  // trades
  L.tradeCounts = Object.fromEntries(M.rids.map(r => [r, all[r].tradeDetails.length]));
  L.mostTrades = maxBy(M.rids, r => L.tradeCounts[r]);
  L.fewestTrades = minBy(M.rids, r => L.tradeCounts[r]);
  const tradeSides = M.trades.map(t => {
    const sides = t.rids.map(r => ({ rid: r, got: Object.entries(t.adds).filter(([, x]) => x === r).map(([p]) => p) }));
    sides.forEach(s => { s.pts = r1(sum(s.got.map(p => M.seasonPts(p, t.week)))); });
    sides.sort((a, b) => b.pts - a.pts);
    return { t, week: t.week, sides, gap: sides.length >= 2 ? r1(sides[0].pts - sides[sides.length - 1].pts) : 0 };
  });
  L.trades = tradeSides;
  L.robbery = maxBy(tradeSides.filter(s => s.sides.length >= 2), s => s.gap);
  // most-traded player
  const traded = {};
  for (const t of M.trades) for (const pid of Object.keys(t.adds)) traded[pid] = (traded[pid] || 0) + 1;
  const mt = Object.entries(traded).sort((a, b) => b[1] - a[1])[0];
  L.mostTraded = mt ? { pid: mt[0], times: mt[1] } : null;

  // waivers
  L.waiverFiend = maxBy(M.rids, r => all[r].waiverCount);
  const pickups = M.rids.flatMap(r => {
    const firsts = {};
    for (const a of all[r].tx.adds) if (!M.draftByPid[a.pid] && !(a.pid in firsts)) firsts[a.pid] = a;
    return Object.values(firsts).map(a => ({ rid: r, pid: a.pid, week: a.week, bid: a.tx.bid, pts: r1(sum((all[r].agg[a.pid]?.started || []).filter(w => w >= a.week).map(w => M.ptsOf(a.pid, w)))) }));
  });
  L.pickupOfYear = maxBy(pickups, p => p.pts);
  const faab = pickups.filter(p => (p.bid || 0) >= 5);
  L.overpaid = faab.length ? minBy(faab, p => p.pts / p.bid - p.bid / 100) : null;

  // draft value: compare pick slot with season points rank among drafted players
  if (M.picks.length) {
    const byPts = M.picks.map(p => ({ ...p, pts: M.seasonPts(p.pid) })).sort((a, b) => b.pts - a.pts);
    byPts.forEach((p, i) => { p.ptsRank = i + 1; p.value = p.pick - p.ptsRank; });
    L.draftValues = byPts;
    L.draftSteal = maxBy(byPts.filter(p => p.round >= 3), p => p.value);
    L.draftBust = minBy(byPts.filter(p => p.round <= 3), p => p.value);
    if (!faab.length) L.overpaid = L.draftBust;
    for (const r of M.rids) {
      const mine = byPts.filter(p => p.rid === r);
      all[r].bestDraftPick = maxBy(mine, p => p.value + p.pts / 100);
      all[r].worstDraftPick = minBy(mine.filter(p => p.round <= 4), p => p.value);
    }
  }
  // most frequently drafted across seasons
  const draftCount = {};
  const allDrafts = [{ season: M.season, picks: M.raw.draftPicks || [] }, ...(M.history || [])];
  for (const d of allDrafts) for (const p of d.picks || []) if (p.player_id) {
    draftCount[p.player_id] = draftCount[p.player_id] || { pid: p.player_id, n: 0, seasons: [], name: p.metadata ? `${p.metadata.first_name} ${p.metadata.last_name}` : null };
    draftCount[p.player_id].n++; draftCount[p.player_id].seasons.push(d.season);
  }
  L.mostDrafted = allDrafts.length > 1 ? maxBy(Object.values(draftCount), x => x.n) : null;
  L.seasonsOfHistory = allDrafts.length;

  // injuries
  L.graveyard = M.hasStats ? maxBy(M.rids, r => all[r].injuryWeeks) : null;
  // failed waiver claims -> who won them
  const wins = {};
  for (const t of M.done.filter(t => t.type === 'waiver')) for (const pid of Object.keys(t.adds)) wins[`${t.leg}|${pid}`] = t.adds[pid];
  L.waiverBattles = []; const fought = new Set();
  for (const t of M.txs.filter(t => t.type === 'waiver' && t.status === 'failed' && !/too many players|over the budget|already started/i.test(t.notes))) { // those lost to the rules, not to a rival
    for (const pid of Object.keys(t.adds)) {
      const winner = wins[`${t.leg}|${pid}`]; const loser = t.rids[0] ?? t.adds[pid];
      const key = `${t.leg}|${pid}|${loser}|${winner}`; if (fought.has(key)) continue; // the same claim entered twice, with someone else to drop
      if (winner != null && loser != null && winner !== loser && fought.add(key)) L.waiverBattles.push({ pid, week: t.week, winner, loser, bid: t.bid });
    }
  }
  const contested = {};
  for (const b of L.waiverBattles) contested[`${b.week}|${b.pid}`] = (contested[`${b.week}|${b.pid}`] || 0) + 1;
  L.contested = contested;
  return L;
}

// ---------------------------------------------------------------- psychology (league-relative)
export function psychology(M, all, L) {
  const raw = {};
  for (const r of M.rids) {
    const T = all[r]; const x = {};
    const adds = T.tx.adds.filter(a => a.week > 1);
    // recency bias: adds right after a breakout game
    const breakout = adds.filter(a => {
      const prev = M.ptsOf(a.pid, a.week - 1);
      const before = M.weeks.filter(w => w < a.week - 1 && M.played(a.pid, w)).map(w => M.ptsOf(a.pid, w));
      return prev >= 12 && prev >= 1.75 * Math.max(4, mean(before));
    });
    x.recency = { v: adds.length ? breakout.length / adds.length : 0, n: breakout.length, ex: breakout[0]?.pid };
    // sunk cost: starts of early picks while slumping (trailing 3-game avg < 8)
    let sunk = 0; let sunkEx = null;
    for (const p of T.picks.filter(p => p.round <= 3)) for (const w of (T.agg[p.pid]?.started || [])) {
      const prev = M.weeks.filter(x => x < w && M.played(p.pid, x)).slice(-3).map(x => M.ptsOf(p.pid, x));
      if (prev.length === 3 && mean(prev) < 8) { sunk++; sunkEx = p.pid; }
    }
    x.sunk = { v: sunk, ex: sunkEx };
    // activity after wins vs losses
    const movesAfter = (res) => {
      const ws = M.regWeeks.filter(w => M.tw[r][w]?.result === res && M.tw[r][w + 1]);
      const moves = ws.map(w => T.tx.adds.filter(a => a.week === w + 1).length + T.tradeDetails.filter(d => d.week === w + 1).length);
      return ws.length >= 2 ? mean(moves) : null;
    };
    const afterW = movesAfter('W'); const afterL = movesAfter('L');
    x.complacency = { v: afterW == null || afterL == null ? 0 : afterL - afterW, afterW, afterL };
    // loss aversion: following projections more closely after losses
    if (T.adherenceByWeek) {
      const after = (res) => { const a = T.adherenceByWeek.filter(a => M.tw[r][a.w - 1]?.result === res).map(a => a.rate); return a.length >= 2 ? mean(a) : null; };
      const l = after('L'), w = after('W'); x.lossAversion = { v: l == null || w == null ? 0 : l - w };
    } else x.lossAversion = { v: 0 };
    // panic selling: moved on from a player right after a dud
    const exits = [...T.tx.drops, ...T.tx.tradesOut].filter(d => d.week > 1);
    const panic = exits.filter(d => { const prev = M.ptsOf(d.pid, d.week - 1); const avg = T.ppg[d.pid] || 0; return M.played(d.pid, d.week - 1) && avg >= 6 && prev < avg * 0.5; });
    x.panic = { v: panic.length, ex: panic[0]?.pid };
    // overconfidence
    x.overconfidence = T.deviations != null ? { v: T.deviationMiss, dev: T.deviations, hit: T.deviationHit } : { v: 0 };
    // herd mentality: chasing contested waiver targets
    const claims = [...new Map(M.txs.filter(t => t.type === 'waiver' && t.rids.includes(r)).map(t => [`${t.week}|${Object.keys(t.adds)}`, t])).values()];
    const herd = claims.filter(t => Object.keys(t.adds).some(p => L.contested[`${t.week}|${p}`]));
    x.herd = { v: claims.length ? herd.length / claims.length : 0, n: herd.length };
    // emotional attachment: long-held underperformers
    const attached = Object.values(T.agg).filter(a => a.rostered.length >= 6 && !['K', 'DEF'].includes(M.pos(a.pid)) && (T.ppg[a.pid] || 0) < 6);
    const longest = maxBy(attached, a => a.rostered.length);
    x.attachment = { v: sum(attached.map(a => a.rostered.length)), ex: longest?.pid, weeks: longest?.rostered.length };
    raw[r] = x;
  }
  const out = {};
  const keys = Object.keys(raw[M.rids[0]] || {});
  for (const r of M.rids) {
    out[r] = {};
    for (const k of keys) out[r][k] = { ...raw[r][k], score: prank(M.rids.map(o => raw[o][k].v), raw[r][k].v) };
  }
  return out;
}

export { bestSwap, transactionsFor };
