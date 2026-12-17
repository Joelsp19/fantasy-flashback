// The story's facts: everything the slides say about one manager, worked out once.
import { sum, mean, maxBy, minBy } from './model.js';
import { rankOf } from './analytics.js';
import { buildInjuries } from './injuries.js';
import { rec, ord, f1, f0 } from './bindkit.js';

const PLAIN = /[^\p{L}\p{N}\p{P}\p{Zs}+$]/gu; // emoji don't exist in the display fonts
const STOP = new Set(['the', 'team', 'my', 'your', 'our', 'with', 'in', 'of', 'and', 'a', 'an', 'is', 'to', 'for', 'fc']);

export function buildFacts(C, rid, plays = null) {
  const { M } = C; const T = C.all[rid]; const F = { C, M, T, rid, L: C.L, A: C.awards[rid], prof: C.prof[rid], psych: C.psych[rid], dna: C.dna[rid], soc: C.social.perTeam[rid], live: !!M.isCurrent };
  // ----- names
  F.tn = (r) => (M.teamName(r).replace(PLAIN, '').replace(/\s+/g, ' ').trim() || M.teams[r]?.manager || `Team ${r}`);
  const shortOf = (r) => { const w = F.tn(r).replace(/^.* with (?=\S)/i, '').replace(/([a-z])([A-Z])/g, '$1 $2').split(/[\s_\-.]+/).filter(Boolean); return (w.find((x) => x.length > 3 && !STOP.has(x.toLowerCase())) || w[0] || 'Team').replace(/[^\p{L}\p{N}]/gu, '').slice(0, 11); };
  const shorts = {}; for (const r of M.rids) shorts[r] = shortOf(r);
  for (const r of M.rids) if (M.rids.some((o) => o !== r && shorts[o] === shorts[r])) shorts[r] = F.tn(r).slice(0, 12);
  F.st = (r) => shorts[r];
  F.last = (p) => { if (M.pos(p) === 'DEF') return `${M.name(p).split(' ').slice(-1)[0]}`; return M.name(p).replace(/\s+(Jr|Sr|II|III|IV|V)\.?$/, '').split(' ').slice(1).join(' ') || M.name(p); };
  F.pn = (p) => { if (M.pos(p) === 'DEF') return F.last(p); const s = `${M.name(p)[0]}. ${F.last(p)}`; return s.length > 15 ? F.last(p) : s; };
  F.fn = (p) => M.name(p);
  F.two = (p) => M.name(p).replace(/^(\S+) /, '$1\n');
  // ----- shared numbers
  F.tws = M.weeks.map((w) => M.tw[rid][w]).filter(Boolean); F.reg = F.tws.filter((t) => !t.isPlayoff);
  F.kind = M.kind; F.solo = !F.kind.h2h;
  const low = (w) => Math.min(...M.rids.filter((r) => r !== rid && M.tw[r][w]).map((r) => M.tw[r][w].pts)); // the score to stay above
  if (F.solo) F.reg.forEach((t) => { t.edge = t.pts - (M.chopped ? low(t.week) : t.median); if (!Number.isFinite(t.edge)) t.edge = 0; });
  if (M.chopped) F.chop = { out: M.outWeek[rid] ?? null, weeks: F.tws.length - (M.outWeek[rid] ? 1 : 0), left: M.rids.filter((r) => M.outWeek[r] == null).length };
  F.N = M.playoffTeamsN; F.R = M.records[rid]; F.lastReg = M.pws < 99 ? M.pws - 1 : Math.max(...M.regWeeks);
  F.in = M.playoffTeams.has(rid); F.champ = M.champion === rid;
  F.regDone = !F.live || Math.max(...M.weeks) >= F.lastReg;
  F.over = !F.live || M.champion != null; // the places are final
  F.rank = (f, asc = false) => rankOf(M.rids.map((r) => f(C.all[r], r)), f(T, rid), asc);
  const games = (x) => x.W + x.L + x.T;
  if (F.chop) F.regDone = !F.live || F.chop.left <= 1 || F.chop.out != null;
  const bubble = F.solo ? null : M.stand[F.N - 1]; F.line = bubble ? { ...bubble } : null;
  F.gapWins = F.line ? (F.line.W + F.line.T / 2) - (F.R.W + F.R.T / 2) : 0; // >0: wins short of the last team in
  const firstOut = M.stand[F.N]; F.clear = firstOut ? (F.R.W + F.R.T / 2) - (firstOut.W + firstOut.T / 2) : 0;
  const lgAvg = mean(M.rids.flatMap((r) => M.regWeeks.filter((w) => M.tw[r][w]).map((w) => M.tw[r][w].pts)));
  F.gap = T.mean - lgAvg; F.gamesN = games(F.R);

  F.inj = C.inj || (C.inj = buildInjuries(M, C.injuries));

  // ----- pickups, by points they started for you after you added them
  const firsts = {}; for (const a of T.tx.adds) if (!(a.pid in firsts)) firsts[a.pid] = a;
  F.pickups = Object.values(firsts).map((a) => {
    const own = M.weeks.filter((w) => w >= a.week && M.tw[rid][w]?.players.includes(a.pid)); const st = own.filter((w) => M.tw[rid][w].starters.includes(a.pid));
    return { pid: a.pid, week: a.week, bid: a.tx.bid, pts: sum(st.map((w) => M.ptsOf(a.pid, w))), starts: st.length, weeks: own.length, bench: sum(own.filter((w) => !st.includes(w)).map((w) => M.ptsOf(a.pid, w))) };
  }).sort((a, b) => b.pts - a.pts || b.bench - a.bench);
  F.unused = F.pickups.filter((p) => !p.starts).length;
  F.deals = [...T.tradeDetails].filter((d) => d.got.length && d.gave.length).sort((a, b) => b.gotPts + b.gavePts - a.gotPts - a.gavePts);
  F.deal = F.deals[0] || null;

  // ----- comebacks: cut (or traded away), then brought back
  const moves = {}; for (const t of M.done) {
    for (const [p, r] of Object.entries(t.drops)) if (r === rid) (moves[p] = moves[p] || []).push({ k: 'out', t });
    for (const [p, r] of Object.entries(t.adds)) if (r === rid) (moves[p] = moves[p] || []).push({ k: 'in', t });
  }
  F.moves = moves;
  F.boomer = (r) => {
    const out = {}; let b = null;
    for (const t of M.done) {
      for (const [p, x] of Object.entries(t.adds)) if (x === r && out[p] && t.created - out[p].created > 864e5) {
        const trade = t.type === 'trade'; const size = M.seasonPts(p) * (trade ? 1.5 : 1);
        if (!b || size > b.size) b = { pid: p, size, days: Math.round((t.created - out[p].created) / 864e5), trade, wasTrade: out[p].type === 'trade', outWeek: out[p].week, inWeek: t.week };
      }
      for (const [p, x] of Object.entries(t.drops)) if (x === r) out[p] = t;
    }
    return b;
  };
  F.back = F.boomer(rid);

  // ----- position strength against the league
  const posAvg = {}; for (const p of ['QB', 'RB', 'WR', 'TE', 'K', 'DEF']) { const v = M.rids.map((r) => C.prof[r].byPos[p] || 0); if (mean(v) > 20) posAvg[p] = mean(v); }
  F.posVs = Object.entries(posAvg).map(([p, a]) => ({ pos: p, vs: (F.prof.byPos[p] || 0) / a - 1 })).sort((a, b) => b.vs - a.vs);
  F.starters = Object.values(T.agg).filter((a) => a.started.length).sort((a, b) => b.startedPts - a.startedPts);
  F.topAt = (pos) => F.starters.find((a) => M.pos(a.pid) === pos)?.pid;

  // playoff odds run 0–100 here; "week 0" is the even split before kickoff
  F.base = F.N ? (100 * F.N) / M.n : 50;
  F.oddsAt = (w) => (w < 1 ? F.base : C.odds?.[w] ? 100 * C.odds[w][rid] : null);
  F.odds = C.odds; F.turn = turningPoint(F);
  F.apRank = rankOf(M.rids.map((r) => C.all[r].allPlay.pct), T.allPlay.pct);
  F.play = plays ? playOfYear(F, plays) : null;
  F.trophies = trophies(F); F.mine = F.trophies.find((t) => t.rid === rid);
  return F;
}

/** The week that moved the playoff odds most. Early weeks swing on almost nothing, so they only
 *  count when nothing bigger happened later. */
function turningPoint(F) {
  if (!F.odds) return null;
  const all = Object.keys(F.odds).map(Number).filter((w) => w >= 1 && F.M.tw[F.rid][w]?.result).map((w) => ({ w, before: F.oddsAt(w - 1), after: F.oddsAt(w), t: F.M.tw[F.rid][w] })).filter((x) => x.before != null);
  const big = (a) => maxBy(a, (x) => Math.abs(x.after - x.before)); const late = big(all.filter((x) => x.w >= 4)); const any = big(all);
  const best = late && Math.abs(late.after - late.before) >= 8 ? late : any;
  return best && Math.abs(best.after - best.before) >= 3 ? best : null;
}

// ------------------------------------------------------------------ play of the year
const PK = ['kind', 'yds', 'td', 'air', 'yac', 'down', 'togo', 'yl', 'qtr', 'time', 'my', 'their', 'opp', 'home', 'side', 'no', 'mate', 'mateNo', 'team', 'cp', 'cover', 'off', 'def', 'x'];
export function scorePlay(M, pid, p) {
  const s = M.ss; const out = []; const add = (label, v) => { if (v) out.push([label, v]); };
  if (p.kind === 'C') {
    add('Catch', (s.rec || 0) + (M.pos(pid) === 'TE' ? s.bonus_rec_te || 0 : M.pos(pid) === 'RB' ? s.bonus_rec_rb || 0 : M.pos(pid) === 'WR' ? s.bonus_rec_wr || 0 : 0)); add(`${p.yds} yards`, p.yds * (s.rec_yd || 0)); if (p.td) add('Touchdown', s.rec_td || 0);
    add('Length', p.yds >= 40 ? 0 : s[p.yds >= 30 ? 'rec_30_39' : p.yds >= 20 ? 'rec_20_29' : p.yds >= 10 ? 'rec_10_19' : p.yds >= 5 ? 'rec_5_9' : 'rec_0_4'] || 0);
    add('40+ bonus', (p.yds >= 40 ? (s.rec_40p || 0) + (p.td ? s.rec_td_40p || 0 : 0) : 0)); add('50+ bonus', p.td && p.yds >= 50 ? s.rec_td_50p || 0 : 0); add('First down', p.yds >= p.togo ? s.rec_fd || 0 : 0);
  } else if (p.kind === 'P') {
    add('Completion', s.pass_cmp || 0); add(`${p.yds} yards`, p.yds * (s.pass_yd || 0)); if (p.td) add('Touchdown', s.pass_td || 0);
    add('40+ bonus', (p.yds >= 40 ? (s.pass_cmp_40p || 0) + (p.td ? s.pass_td_40p || 0 : 0) : 0)); add('50+ bonus', p.td && p.yds >= 50 ? s.pass_td_50p || 0 : 0); add('First down', p.yds >= p.togo ? s.pass_fd || 0 : 0);
  } else if (p.kind === 'R') {
    add('Carry', s.rush_att || 0); add(`${p.yds} yards`, p.yds * (s.rush_yd || 0)); if (p.td) add('Touchdown', s.rush_td || 0);
    add('40+ bonus', (p.yds >= 40 ? (s.rush_40p || 0) + (p.td ? s.rush_td_40p || 0 : 0) : 0)); add('50+ bonus', p.td && p.yds >= 50 ? s.rush_td_50p || 0 : 0); add('First down', p.yds >= p.togo ? s.rush_fd || 0 : 0);
  } else if (p.kind === 'K') {
    const y = p.yds; const b = y >= 50 ? ['fgm_50p', y >= 60 ? 'fgm_60p' : 'fgm_50_59'] : [y >= 40 ? 'fgm_40_49' : y >= 30 ? 'fgm_30_39' : y >= 20 ? 'fgm_20_29' : 'fgm_0_19'];
    add(`${y}-yard field goal`, sum(b.map((k) => s[k])) + (s.fgm || 0)); add('Distance', y * (s.fgm_yds || 0) + Math.max(0, y - 30) * (s.fgm_yds_over_30 || 0));
  }
  return { parts: out, pts: sum(out.map((x) => x[1])) };
}
function playOfYear(F, data) {
  let best = null;
  for (const t of F.tws) for (const pid of t.starters) for (const row of data.plays[t.week]?.[pid] || []) {
    const p = Object.fromEntries(PK.map((k, i) => [k, row[i]])); p.x = p.x || {}; const s = scorePlay(F.M, pid, p); if (String(p.time)[0] === ':') p.time = `0${p.time}`;
    if (!best || s.pts > best.pts) best = { ...p, ...s, pid, w: t.week, game: t };
  }
  return best && best.pts >= 3 ? best : null;
}

// ------------------------------------------------------------------ a different trophy for everyone
function trophies(F) {
  const { C, M } = F; const A = C.all; const n = M.n;
  // a trophy that compares needs the better half of the league, and a real difference
  const upper = (f) => { const v = Object.fromEntries(M.rids.map((r) => [r, f(r) ?? null])); const all = Object.values(v).filter((x) => x != null && !Number.isNaN(x)).sort((a, b) => b - a); const cut = all[Math.ceil(all.length / 2) - 1]; return (r) => (v[r] != null && v[r] >= cut && (all.length === 1 || v[r] > all[all.length - 1]) ? v[r] : null); };
  const best = (r) => maxBy(M.weeks.map((w) => M.tw[r][w]).filter(Boolean), (t) => t.pts);
  const lowWin = (r) => minBy(M.weeks.map((w) => M.tw[r][w]).filter((t) => t?.result === 'W'), (t) => t.pts);
  const steal = (r) => maxBy((C.L.draftValues || []).filter((p) => p.rid === r && p.round >= 3 && p.value >= 12), (p) => p.value);
  const top = (r, x) => (x ? 'TOP' : 'A');
  const K = M.kind; const out = (r) => M.outWeek[r]; const lasted = (r) => M.weeks.filter((w) => M.tw[r][w]).length - (out(r) ? 1 : 0);
  const edges = (r) => M.weeks.filter((w) => M.tw[r][w] && w !== out(r)).map((w) => M.tw[r][w].pts - Math.min(...M.rids.filter((o) => o !== r && M.tw[o][w]).map((o) => M.tw[o][w].pts))).filter(Number.isFinite);
  const shave = (r) => { const e = edges(r).filter((x) => x > 0); return e.length ? Math.min(...e) : null; }; const lives = (r) => edges(r).filter((x) => x < 0).length;
  const CHOP = [
    { art: 'razor', name: 'Close Shave', v: (r) => (shave(r) != null ? -shave(r) : null), why: (r) => `SURVIVED BY ${f1(shave(r))}`, joke: (r) => [`${f1(shave(r))} points from the chop.\nYou felt the breeze.`, 'STILL COUNTS'] },
    { art: 'door', name: 'Early Exit', v: (r) => (out(r) ? -out(r) : null), why: (r) => `OUT IN WEEK ${out(r)}`, joke: (r) => [`Gone in week ${out(r)}.\nThink of the free Sundays.`, 'SOMEBODY HAD TO'] },
    { art: 'cat', name: 'Nine Lives', v: (r) => lives(r) || null, why: (r) => `LOWEST SCORE ${lives(r)}×, NOT CHOPPED`, joke: (r) => [`Lowest score ${lives(r) === 1 ? 'once' : `${lives(r)} times`}.\nNobody came for you.`, 'EIGHT TO GO'] },
    { art: 'kettlebell', name: 'Heavyweight', v: (r) => A[r].weeklyWins || null, why: (r) => `TOP SCORE ${A[r].weeklyWins}×`, joke: (r) => [`Top score in ${A[r].weeklyWins === 1 ? 'a week' : `${A[r].weeklyWins} weeks`}.\nNever in danger.`, 'THE ONE THEY FEARED'] },
  ];
  const AW = [
    { art: 'cup', name: M.champion != null ? 'The Champ' : 'Front-Runner', v: (r) => (M.champion != null ? (r === M.champion ? 99 : null) : (K.h2h ? M.stand[0].rid === r : M.place[r] === 1) ? 99 : null), why: (r) => K.chopped ? (M.champion != null ? 'LAST ONE STANDING' : `${lasted(r)} WEEKS, STILL ALIVE`) : !K.h2h ? `${f0(A[r].PFall)} POINTS` : `${rec(M.records[r])}, ${M.champion != null ? 'WON IT ALL' : 'IN FIRST'}`, joke: M.champion != null ? ['The whole thing.\nAll of it. Yours.', 'BRING THIS UP FOREVER'] : ['First place.\nDon’t look down.', 'NOTHING IS WON YET'] },
    { art: 'rocket', name: 'Liftoff', v: (r) => best(r)?.pts, why: (r, t) => `${f1(best(r).pts)}, ${t ? 'BEST WEEK' : `WEEK ${best(r).week}`}`, joke: (r) => [`${f1(best(r).pts)} points in week ${best(r).week}.\nHouston, no problem.`, 'PEAKED AND KNOWS IT'] },
    { art: 'gem', name: 'Draft Heist', v: (r) => steal(r)?.value, why: (r) => `${steal(r).cost != null ? `$${steal(r).cost}` : `PICK ${steal(r).pick}`}, ${ord(steal(r).ptsRank).toUpperCase()} IN POINTS`, joke: (r) => [`${M.name(steal(r).pid)} ${steal(r).cost != null ? `for $${steal(r).cost}` : `at pick ${steal(r).pick}`}.\nShould be illegal.`, 'THE DRAFT WAS NEVER THE PROBLEM'] },
    { art: 'cart', name: 'Shopaholic', v: upper((r) => (A[r].waiverCount > 2 ? A[r].waiverCount : null)), why: (r) => `${A[r].waiverCount} TRIPS TO THE WIRE`, joke: (r) => [`${A[r].waiverCount} trips to the store.\nThe waiver wire knows your name.`, 'ADD TO CART. EVERY WEEK.'] },
    { art: 'star', name: 'Overachiever', v: (r) => (A[r].projBeat > 0.5 && K.proj !== false ? A[r].projBeat : null), why: (r) => `BEAT PROJECTIONS ${Math.round(A[r].projBeat * M.weeks.filter((w) => M.tw[r][w]?.projected > 0).length)}×`, joke: ['The projections\nkept doubting you.', 'PROVE THEM WRONG. REPEAT.'] },
    { art: 'stopwatch', name: 'Nail-Biter', v: upper((r) => (A[r].clutch.games > 1 ? A[r].clutch.games : null)), why: (r) => `${A[r].clutch.games} GAMES WITHIN 10`, joke: (r) => [`${A[r].clutch.games} games decided\nby less than 10.`, 'PLEASE SEE A DOCTOR'] },
    { art: 'clover', name: 'Pure Luck', v: (r) => (K.h2h && A[r].luck > 0.2 ? A[r].luck : null), why: (r) => `+${f1(A[r].luck)} WINS FROM LUCK`, joke: (r) => [`${f1(A[r].luck)} wins you\ndidn’t really earn.`, 'A WIN IS A WIN'] },
    { art: 'bottle', name: 'The Daycare', v: upper((r) => (C.prof[r].avgAge ? -C.prof[r].avgAge : null)), why: (r) => `AVERAGE AGE ${f1(C.prof[r].avgAge)}`, joke: (r) => [`Average age ${f1(C.prof[r].avgAge)}.\nSnack time is at three.`, 'THEY GROW UP SO FAST'] },
    { art: 'boomerang', name: 'The Boomerang', v: (r) => F.boomer(r)?.size, why: (r) => `${F.last(F.boomer(r).pid)}, TWICE`.toUpperCase(), joke: (r) => { const b = F.boomer(r); return [b.trade ? `${b.wasTrade ? 'Traded' : 'Cut'} ${M.name(b.pid)}.\nTraded for him ${b.days} days later.` : `Cut ${M.name(b.pid)}.\nPicked him up ${b.days} days later.`, 'HE ALWAYS COMES BACK']; } },
    { art: 'glove', name: 'Hardest Road', v: upper((r) => A[r].avgOppPts || null), why: (r, t) => (t ? 'TOUGHEST OPPONENTS' : `FACED ${f1(A[r].avgOppPts)} A WEEK`), joke: (r, t) => [t ? 'Everyone saved their\nbest week for you.' : 'Nobody took a\nweek off against you.', `${f1(A[r].avgOppPts)} POINTS AGAINST, EVERY WEEK`] },
    { art: 'chute', name: 'Soft Landing', v: upper((r) => (lowWin(r) && lowWin(r).pts < lowWin(r).median ? -lowWin(r).pts : null)), why: (r) => `WON WITH ${f1(lowWin(r).pts)}`, joke: (r) => [`${f1(lowWin(r).pts)} points.\nAnd you still won.`, 'NOT HOW. HOW MANY.'] },
    { art: 'moon', name: 'Monday Miracle', v: (r) => maxBy(A[r].mnf || [], (m) => m.deficit)?.deficit, why: (r) => `DOWN ${f1(maxBy(A[r].mnf, (m) => m.deficit).deficit)}, STILL WON`, joke: (r) => [`Down ${f1(maxBy(A[r].mnf, (m) => m.deficit).deficit)} on Monday.\nNever in doubt.`, 'NEVER TURN OFF THE GAME'] },
    // spares for bigger leagues, or when nobody qualifies for one of the above
    { art: 'heart', name: 'Heartbreaker', spare: 1, v: upper((r) => A[r].clutch.L || null), why: (r) => `${A[r].clutch.L} LOSSES WITHIN 10`, joke: (r) => [`${A[r].clutch.L} losses by less than 10.\nWe’re so sorry.`, 'SO CLOSE. SO OFTEN.'] },
    { art: 'bandit', name: 'Robbed', spare: 1, v: (r) => (K.h2h && A[r].luck < -0.2 ? -A[r].luck : null), why: (r) => `−${f1(-A[r].luck)} WINS FROM LUCK`, joke: (r) => [`You were owed\n${f1(-A[r].luck)} more wins.`, 'THE SCHEDULE HAS A GRUDGE'] },
    { art: 'bench', name: 'Bench Hoarder', spare: 1, v: upper((r) => (K.lineups ? A[r].leftBehind : null)), why: (r) => `${f0(A[r].leftBehind)} LEFT ON THE BENCH`, joke: (r) => [`${f0(A[r].leftBehind)} points,\nsafe on your bench.`, 'JUST IN CASE'] },
    { art: 'metronome', name: 'Old Reliable', spare: 1, v: upper((r) => -A[r].cv), why: (r) => `${f1(A[r].mean)} A WEEK, STEADY`, joke: ['No surprises, week after week.\nOddly soothing.', 'YOU COULD SET A WATCH'] },
    { art: 'medkit', name: 'Field Hospital', spare: 1, v: upper((r) => F.inj.team[r].weeks || null), why: (r) => `${F.inj.team[r].weeks} WEEKS LOST HURT`, joke: (r) => [`${F.inj.team[r].weeks} weeks lost\nto injuries.`, 'GET WELL SOON, EVERYONE'] },
    { art: 'swap', name: 'Deal Maker', spare: 1, v: upper((r) => A[r].tradeDetails.length || null), why: (r) => `${A[r].tradeDetails.length} TRADE${A[r].tradeDetails.length === 1 ? '' : 'S'}`, joke: ['Always one text away\nfrom a deal.', 'WHO’S AVAILABLE?'] },
    { art: 'vault', name: 'Safe Hands', spare: 1, v: upper((r) => (C.prof[r].football && K.usual ? -C.prof[r].football.rec_drop : null)), why: (r) => `JUST ${f0(C.prof[r].football.rec_drop)} DROPS`, joke: ['Your receivers\nactually catch it.', 'RARE. CHERISH IT.'] },
    { art: 'clipboard', name: 'Deep Roster', spare: 1, v: upper((r) => A[r].uniqueStarters), why: (r) => `${A[r].uniqueStarters} DIFFERENT STARTERS`, joke: (r) => [`${A[r].uniqueStarters} different starters.\nEveryone gets a turn.`, 'NEXT MAN UP'] },
    ...(K.chopped ? CHOP : []),
  ];
  const value = AW.map((a) => Object.fromEntries(M.rids.map((r) => { let v = null; try { v = a.v(r) ?? null; } catch { v = null; } return [r, Number.isNaN(v) ? null : v]; })));
  const score = (ai, r) => { const v = value[ai][r]; if (v == null) return -50; const rank = 1 + M.rids.filter((o) => value[ai][o] != null && value[ai][o] > v).length; return (ai === 0 ? 200 : AW[ai].art === 'boomerang' ? 5 : 0) + (rank === 1 ? 14 : 0) + 12 * (1 - (rank - 1) / n) - (AW[ai].spare ? 10 : 0); };
  // best overall assignment: teams one by one, keeping the best total for each set of awards used
  let states = new Map([[0, { s: 0, pick: [] }]]);
  for (const r of M.rids) { const next = new Map(); for (const [mask, st] of states) for (let i = 0; i < AW.length; i++) { if (mask & (1 << i)) continue; const s = st.s + score(i, r); const k = mask | (1 << i); const q = next.get(k); if (!q || s > q.s) next.set(k, { s, pick: [...st.pick, i] }); } states = new Map([...next].sort((a, b) => b[1].s - a[1].s).slice(0, 6000)); }
  const bestPick = [...states.values()].sort((a, b) => b.s - a.s)[0].pick;
  return M.rids.map((r, i) => { const a = AW[bestPick[i]]; const ok = value[bestPick[i]][r] != null; const t = M.rids.every((o) => (value[bestPick[i]][o] ?? -Infinity) <= (value[bestPick[i]][r] ?? -Infinity));
    const j = ok ? (typeof a.joke === 'function' ? a.joke(r, t) : a.joke) : K.chopped ? ['You played.\nBriefly, maybe. But you played.', 'THAT COUNTS FOR SOMETHING'] : ['Showed up.\nEvery single week.', 'THAT COUNTS FOR SOMETHING']; return { rid: r, art: a.art, name: ok ? a.name : 'Good Sport', why: ok ? a.why(r, t) : K.chopped ? 'HAPPY TO BE INVITED' : 'SHOWED UP EVERY WEEK', joke: j, order: bestPick[i] }; }).sort((a, b) => a.order - b.order);
}
