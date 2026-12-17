// Normalizes raw Sleeper data into a model every analytics module can share.
import { leagueKind } from './kind.js';

export const SLOT_ELIGIBILITY = {
  QB: ['QB'], RB: ['RB'], WR: ['WR'], TE: ['TE'], K: ['K'], DEF: ['DEF'],
  FLEX: ['RB', 'WR', 'TE'], SUPER_FLEX: ['QB', 'RB', 'WR', 'TE'], REC_FLEX: ['WR', 'TE'],
  WRRB_FLEX: ['RB', 'WR'], DL: ['DL'], LB: ['LB'], DB: ['DB'], IDP_FLEX: ['DL', 'LB', 'DB'],
};
const NON_STARTING = new Set(['BN', 'IR', 'TAXI']);

export const sum = (a) => a.reduce((s, x) => s + (x || 0), 0);
export const mean = (a) => (a.length ? sum(a) / a.length : 0);
export const sd = (a) => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(sum(a.map(x => (x - m) ** 2)) / (a.length - 1)); };
export const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); const i = (s.length - 1) * p; const lo = Math.floor(i); return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo); };
export const r1 = (x) => Math.round(x * 10) / 10;
export const r2 = (x) => Math.round(x * 100) / 100;
export const maxBy = (arr, f) => arr.reduce((b, x) => (b == null || f(x) > f(b) ? x : b), null);
export const minBy = (arr, f) => arr.reduce((b, x) => (b == null || f(x) < f(b) ? x : b), null);
export const groupCount = (arr, f) => { const m = new Map(); for (const x of arr) { const k = f(x); if (k != null) m.set(k, (m.get(k) || 0) + 1); } return m; };

function ageOn(birth, season) {
  if (!birth) return null;
  const b = new Date(birth);
  const ref = new Date(`${season}-10-15`);
  return (ref - b) / (365.25 * 24 * 3600 * 1000);
}

export function buildModel(raw) {
  const { league, season } = raw;
  const ss = league.scoring_settings || {};
  const slots = (league.roster_positions || []).filter(s => !NON_STARTING.has(s));
  const pws = Number(league.settings.playoff_week_start) || 99;
  // a commissioner's correction, or a season imported from another app, sits in custom_points
  const scoreOf = (m) => m.custom_points ?? m.points ?? 0;
  const wb = raw.winnersBracket || [];
  const roundType = Number(league.settings.playoff_round_type) || 0; const lastRound = Math.max(1, ...wb.map(g => g.r));
  const roundAt = (w) => (roundType === 1 ? Math.floor((w - pws) / 2) : w - pws) + 1;
  /** Weeks that are half of a two-week playoff game: nobody wins or loses a single one of them. */
  const twoLeg = (w) => w >= pws && (roundType === 1 || (roundType === 2 && roundAt(w) >= lastRound));
  // Once the playoffs start, a team without an opponent is either on a bye or done for the year. Sleeper
  // keeps scoring the ones that are done, and goes on after the final, but those weeks count for nothing.
  const everPaired = raw.scoredWeeks.some(w => w < pws && (raw.matchups[w] || []).some(m => m.matchup_id != null));
  const bracketGames = [...wb, ...(raw.losersBracket || [])];
  const stillIn = (m, w) => m.matchup_id != null || w < pws || !everPaired || bracketGames.some(g => (g.t1 === m.roster_id || g.t2 === m.roster_id) && g.r > roundAt(w)) && !bracketGames.some(g => (g.t1 === m.roster_id || g.t2 === m.roster_id) && g.r < roundAt(w));
  const weeks = raw.scoredWeeks.filter(w => (raw.matchups[w] || []).some(m => stillIn(m, w)));
  const regWeeks = weeks.filter(w => w < pws);
  const playoffWeeks = weeks.filter(w => w >= pws);
  const playoffTeamsN = Number(league.settings.playoff_teams) || 0;
  const medianGames = Number(league.settings.league_average_match) === 1;

  // ---------- teams ----------
  const userById = Object.fromEntries(raw.users.map(u => [u.user_id, u]));
  const teams = {};
  for (const r of raw.rosters) {
    const u = userById[r.owner_id] || {};
    const manager = u.display_name || `Team ${r.roster_id}`;
    teams[r.roster_id] = {
      rid: r.roster_id, ownerId: r.owner_id, manager,
      name: ((u.metadata && u.metadata.team_name) || manager).trim(),
      avatar: u.metadata?.avatar || (u.avatar ? `https://sleepercdn.com/avatars/thumbs/${u.avatar}` : null),
      finalPlayers: r.players || [], reserve: r.reserve || [], taxi: new Set(r.taxi || []),
      faabUsed: r.settings?.waiver_budget_used || 0,
    };
  }
  const rids = Object.keys(teams).map(Number).sort((a, b) => a - b);
  const n = rids.length;
  // Chopped leagues: a team is out after the last week it had anyone on its roster. Sleeper goes on
  // listing it with zero points, which would drag down every rank, median and average.
  const chopped = Number(league.settings.type) === 3; const outWeek = {};
  if (chopped) for (const r of raw.rosters) {
    const e = Number(r.settings?.eliminated) || 0; if (!e) continue;
    const had = weeks.filter(w => w <= e && (raw.matchups[w] || []).some(m => m.roster_id === r.roster_id && m.players?.length));
    outWeek[r.roster_id] = had.length ? had[had.length - 1] : e;
  }

  // ---------- players ----------
  const players = {};
  const P = (id) => {
    if (!players[id]) {
      const d = raw.playerDict[id];
      players[id] = d
        ? { id, name: d[0], pos: d[1], team: d[2], age: ageOn(d[3], season), yexp: d[4], positions: (d[5] || d[1] || '').split('/') }
        : { id, name: isNaN(id) ? `${id} D/ST` : `Player ${id}`, pos: isNaN(id) ? 'DEF' : '?', team: isNaN(id) ? id : null, age: null, yexp: null, positions: [isNaN(id) ? 'DEF' : '?'] };
    }
    return players[id];
  };
  // Stats rows carry player info too; use them to fill gaps in the dictionary.
  const statRow = {}; const byeTeams = {}; const gameDay = {};
  const nflTeamsAll = new Set();
  for (const w of Object.keys(raw.stats)) {
    const rows = raw.stats[w] || [];
    statRow[w] = {};
    const present = new Set();
    for (const row of rows) {
      if (!row || !row.player_id) continue;
      statRow[w][row.player_id] = row;
      if (row.team) { present.add(row.team); nflTeamsAll.add(row.team); }
      const p = P(row.player_id);
      if (row.player && (p.pos === '?' || p.name.startsWith('Player '))) {
        p.name = row.player.position === 'DEF' ? `${row.player.first_name} ${row.player.last_name}` : `${row.player.first_name} ${row.player.last_name}`;
        p.pos = row.player.position; p.positions = row.player.fantasy_positions || [p.pos];
        if (p.yexp == null && row.player.years_exp != null) p.yexp = row.player.years_exp;
      }
      if (row.team && row.date) { gameDay[w] = gameDay[w] || {}; gameDay[w][row.team] = new Date(`${row.date}T12:00:00`).getDay(); }
    }
    byeTeams[w] = present;
  }
  for (const w of Object.keys(byeTeams)) {
    const present = byeTeams[w];
    byeTeams[w] = new Set([...nflTeamsAll].filter(t => !present.has(t)));
  }
  // Years of experience in the dictionary are "now"; shift them back to the analysed season.
  const nowSeason = Number(raw.state?.season || season);
  const yexpShift = Math.max(0, nowSeason - Number(season));

  const scoreStats = (st) => {
    if (!st) return 0;
    let t = 0;
    for (const k in ss) if (st[k] != null) t += st[k] * ss[k];
    return t;
  };

  // ---------- points / projections ----------
  const pts = {}; const proj = {};
  for (const w of weeks) {
    pts[w] = {}; proj[w] = {};
    for (const [pid, row] of Object.entries(statRow[w] || {})) pts[w][pid] = r2(scoreStats(row.stats));
    for (const [pid, st] of Object.entries(raw.projections[w] || {})) {
      const v = scoreStats(st);
      if (v) proj[w][pid] = r2(v);
    }
    // League-scored points from matchups are authoritative for rostered players.
    for (const m of raw.matchups[w] || []) for (const [pid, v] of Object.entries(m.players_points || {})) pts[w][pid] = v;
  }
  const hasStats = Object.keys(raw.stats).length > 0;
  const hasProj = Object.keys(raw.projections).length > 0;
  const ptsOf = (pid, w) => pts[w]?.[pid] ?? 0;
  const projOf = (pid, w) => proj[w]?.[pid] ?? 0;
  const played = (pid, w) => { const r = statRow[w]?.[pid]; return !!(r && (r.stats?.gp || r.stats?.gms_active || r.stats?.off_snp || r.stats?.st_snp)); };
  // Without a box score that week (a bye, an injury), go by the nearest week that has one: the player list only knows today's team.
  const nflTeam = {};
  const teamOfPlayer = (pid, w) => {
    const now = statRow[w]?.[pid]?.team; if (now || w == null) return now || P(pid).team;
    const k = `${pid}|${w}`; if (k in nflTeam) return nflTeam[k];
    let t = null; for (let d = 1; d < 18 && !t; d++) t = statRow[w - d]?.[pid]?.team || statRow[w + d]?.[pid]?.team || null;
    return (nflTeam[k] = t || P(pid).team);
  };
  const onBye = (pid, w) => { const t = teamOfPlayer(pid, w); return t ? !!byeTeams[w]?.has(t) : false; };

  // ---------- lineup optimizer ----------
  const eligible = (pid, slot) => { const el = SLOT_ELIGIBILITY[slot] || [slot]; return P(pid).positions.some(p => el.includes(p)); };
  /** The best possible lineup. Best players first, each one seated by shuffling the others around if need
   *  be, which is exact for any mix of flex spots and players listed at two positions. */
  function bestLineup(cands, val) {
    const at = new Array(slots.length).fill(null); let total = 0;
    const seat = (pid, seen) => { for (let i = 0; i < slots.length; i++) { if (seen.has(i) || !eligible(pid, slots[i])) continue; seen.add(i); if (at[i] == null || seat(at[i], seen)) { at[i] = pid; return true; } } return false; };
    for (const pid of [...cands].sort((a, b) => val(b) - val(a))) if (seat(pid, new Set())) total += val(pid); // every spot gets filled, even by a defense in the red
    return { total, picks: at.map((pid, i) => ({ slot: slots[i], pid })).filter(x => x.pid != null), ids: at.filter(x => x != null) };
  }

  // ---------- team weeks ----------
  const tw = {}; rids.forEach(r => { tw[r] = {}; });
  const ownership = {}; // week -> pid -> rid
  const rosterAt = {}; // week -> rid -> players, for teams that are out as well
  // Someone on the taxi squad can't be started. The list is only known for today, so it covers those never started here.
  const everStarted = {}; for (const w of raw.scoredWeeks) for (const m of raw.matchups[w] || []) for (const p of m.starters || []) (everStarted[m.roster_id] = everStarted[m.roster_id] || new Set()).add(p);
  const stashed = (rid, pid) => teams[rid].taxi.has(pid) && !everStarted[rid]?.has(pid);
  for (const w of raw.scoredWeeks) { rosterAt[w] = {}; for (const m of raw.matchups[w] || []) rosterAt[w][m.roster_id] = new Set(m.players || []); }
  for (const w of weeks) {
    ownership[w] = {};
    const ms = raw.matchups[w] || [];
    const byMid = {};
    for (const m of ms) {
      if (!teams[m.roster_id] || w > (outWeek[m.roster_id] ?? 99)) continue;
      for (const pid of m.players || []) ownership[w][pid] = m.roster_id;
      if (!stillIn(m, w)) continue;
      // an empty spot is listed as '0': keep every starter next to the spot they actually filled
      const filled = (m.starters || []).map((p, i) => [p, slots[i]]).filter(([p]) => p && p !== '0');
      const starters = filled.map(([p]) => p); const score = scoreOf(m);
      const bench = (m.players || []).filter(p => !starters.includes(p) && !stashed(m.roster_id, p)); // the IR list is only known for today, so it can't be applied to past weeks
      const opt = bestLineup([...starters, ...bench], pid => ptsOf(pid, w));
      const projected = sum(starters.map(p => projOf(p, w)));
      tw[m.roster_id][w] = {
        week: w, rid: m.roster_id, pts: score, mid: m.matchup_id, opp: null, oppPts: null, result: null,
        starters, slots: filled.map(([, q]) => q), empty: (m.starters || []).map((p, i) => (!p || p === '0' ? slots[i] : null)).filter(Boolean), players: m.players || [], bench, optimal: r2(Math.max(opt.total, score)), optimalIds: opt.ids,
        projected, benchPts: sum(bench.map(p => ptsOf(p, w))), isPlayoff: w >= pws,
      };
      if (m.matchup_id != null) (byMid[m.matchup_id] = byMid[m.matchup_id] || []).push(m.roster_id);
    }
    for (const pair of Object.values(byMid)) {
      if (pair.length !== 2 || twoLeg(w)) continue;
      const [a, b] = pair; const A = tw[a][w]; const B = tw[b][w];
      A.opp = b; B.opp = a; A.oppPts = B.pts; B.oppPts = A.pts;
      A.result = A.pts > B.pts ? 'W' : A.pts < B.pts ? 'L' : 'T';
      B.result = B.pts > A.pts ? 'W' : B.pts < A.pts ? 'L' : 'T';
    }
    // weekly rank by points (1 = best)
    const sorted = rids.filter(r => tw[r][w]).sort((a, b) => tw[b][w].pts - tw[a][w].pts);
    sorted.forEach((r, i) => { tw[r][w].rank = i + 1; });
    const med = sorted.length ? (tw[sorted[Math.floor((sorted.length - 1) / 2)]][w].pts + tw[sorted[Math.ceil((sorted.length - 1) / 2)]][w].pts) / 2 : 0;
    for (const r of sorted) tw[r][w].median = med;
  }

  // ---------- standings ----------
  function recordOf(rid, weekList = regWeeks, ptsOverride = null) {
    let W = 0, L = 0, T = 0, PF = 0, PA = 0;
    for (const w of weekList) {
      const t = tw[rid][w]; if (!t) continue;
      const my = ptsOverride ? ptsOverride(rid, w) : t.pts;
      PF += my;
      if (t.opp != null) {
        const op = ptsOverride ? ptsOverride(t.opp, w) : t.oppPts;
        PA += op;
        if (my > op) W++; else if (my < op) L++; else T++;
      }
      if (medianGames && !t.isPlayoff) {
        const all = rids.filter(r => tw[r][w]).map(r => (ptsOverride ? ptsOverride(r, w) : tw[r][w].pts)).sort((a, b) => a - b);
        const med = (all[Math.floor((all.length - 1) / 2)] + all[Math.ceil((all.length - 1) / 2)]) / 2;
        if (my > med) W++; else if (my < med) L++; else T++;
      }
    }
    return { W, L, T, PF: r2(PF), PA: r2(PA), pct: (W + T / 2) / Math.max(1, W + L + T) };
  }
  function standings(ptsOverride = null) {
    const recs = rids.map(r => ({ rid: r, ...recordOf(r, regWeeks, ptsOverride) }));
    recs.sort((a, b) => b.pct - a.pct || b.PF - a.PF);
    recs.forEach((x, i) => { x.seed = i + 1; });
    return recs;
  }
  const stand = standings();
  const seedOf = Object.fromEntries(stand.map(s => [s.rid, s.seed]));
  const records = Object.fromEntries(stand.map(s => [s.rid, s]));

  // ---------- playoffs / placement ----------
  const regOver = weeks.length && weeks[weeks.length - 1] >= pws - 1; // before that the bracket is only a guess
  const bracketTeams = new Set(wb.flatMap(g => [g.t1, g.t2]).filter(x => typeof x === 'number'));
  const playoffTeams = bracketTeams.size && (regOver || !raw.isCurrent) ? bracketTeams : new Set(stand.slice(0, playoffTeamsN).map(s => s.rid));
  const place = {};
  for (const g of wb) {
    if (!g.p || g.w == null) continue;
    place[g.w] = g.p; place[g.l] = g.p + 1;
  }
  const leftover = stand.filter(s => !place[s.rid]).sort((a, b) => (playoffTeams.has(b.rid) - playoffTeams.has(a.rid)) || a.seed - b.seed);
  const taken = new Set(Object.values(place));
  let nextPlace = 1;
  const playoffsDone = Object.keys(place).length > 0;
  for (const s of leftover) {
    while (taken.has(nextPlace)) nextPlace++;
    place[s.rid] = playoffsDone ? nextPlace : s.seed;
    taken.add(nextPlace);
  }
  let champion = wb.find(g => g.p === 1)?.w ?? null;
  if (chopped) { // whoever lasted longest; the ones still alive by points
    const total = (r) => sum(weeks.map(w => tw[r][w]?.pts)); const end = (r) => outWeek[r] ?? 99;
    [...rids].sort((a, b) => end(b) - end(a) || (end(a) === 99 ? total(b) - total(a) : (tw[b][end(b)]?.pts ?? 0) - (tw[a][end(a)]?.pts ?? 0))).forEach((r, i) => { place[r] = i + 1; });
    const alive = rids.filter(r => outWeek[r] == null); champion = alive.length === 1 ? alive[0] : !raw.isCurrent && rids.length ? rids.find(r => place[r] === 1) : null;
  }
  const roundWeek = (r) => pws + (roundType === 1 ? (r - 1) * 2 : r - 1); // the first week, when a round takes two
  const playoffGames = (rid) => wb.filter(g => g.t1 === rid || g.t2 === rid).sort((a, b) => a.r - b.r).map(g => ({
    round: g.r, week: roundWeek(g.r), opp: g.t1 === rid ? g.t2 : g.t1, won: g.w === rid, decided: g.w != null, p: g.p,
    pts: tw[rid][roundWeek(g.r)]?.pts, oppPts: tw[g.t1 === rid ? g.t2 : g.t1]?.[roundWeek(g.r)]?.pts,
  }));

  // ---------- transactions ----------
  const txs = raw.transactions.map(t => ({
    id: t.transaction_id, type: t.type, status: t.status, week: t.leg, leg: t.leg, created: (t.status === 'complete' && t.status_updated) || t.created, // when it went through, not when it was asked for
   
    rids: t.roster_ids || [], adds: t.adds || {}, drops: t.drops || {}, picks: t.draft_picks || [], faab: (t.waiver_budget || []).length > 0,
    bid: t.settings?.waiver_bid ?? null, creator: t.creator, notes: t.metadata?.notes || '',
  })).sort((a, b) => a.created - b.created);
  // Sleeper stamps a move with the week it was made in (`leg`), but a Tuesday move belongs to
  // the next game. `week` becomes the first week the change shows up on an actual roster.
  const onRoster = (rid, pid, w) => !!rosterAt[w]?.[rid]?.has(pid);
  const effective = (t) => {
    for (const [pid, r] of Object.entries(t.adds)) { if (onRoster(r, pid, t.leg) && !onRoster(r, pid, t.leg - 1)) return t.leg; if (!onRoster(r, pid, t.leg) && onRoster(r, pid, t.leg + 1)) return t.leg + 1; }
    for (const [pid, r] of Object.entries(t.drops)) { if (onRoster(r, pid, t.leg - 1) && !onRoster(r, pid, t.leg)) return t.leg; if (onRoster(r, pid, t.leg) && !onRoster(r, pid, t.leg + 1) && rosterAt[t.leg + 1]?.[r]) return t.leg + 1; }
    return null;
  };
  txs.forEach(t => { t.eff = effective(t); });
  for (const t of txs) {
    if (t.eff == null) { // came and went between games, or a claim that failed: go by the moves made around the same time
      const near = minBy(txs.filter(x => x.eff != null && x.leg === t.leg), x => Math.abs(x.created - t.created));
      t.week = near ? near.eff : t.leg;
    } else t.week = t.eff;
  }
  const done = txs.filter(t => t.status === 'complete' && t.type !== 'chopped'); // a chopped team's players being released isn't a move anyone made
  const trades = done.filter(t => t.type === 'trade');

  // draft
  // In an auction the pick number only says who was called out when. What counts there is the price.
  const auction = raw.draft?.type === 'auction'; const price = (p) => Number(p.metadata?.amount) || 0;
  const board = auction ? [...(raw.draftPicks || [])].sort((a, b) => price(b) - price(a) || a.pick_no - b.pick_no) : raw.draftPicks || [];
  const picks = board.map((p, i) => ({ pid: p.player_id, pick: auction ? i + 1 : p.pick_no, round: auction ? Math.floor(i / n) + 1 : p.round, rid: p.roster_id, keeper: !!p.is_keeper, cost: auction ? price(p) : null }));
  const draftByPid = Object.fromEntries(picks.map(p => [p.pid, p]));

  // season fantasy points per player (all weeks, regular season + playoffs)
  const seasonPts = (pid, fromWeek = 1, toWeek = 99) => sum(weeks.filter(w => w >= fromWeek && w <= toWeek).map(w => ptsOf(pid, w)));
  const gamesPlayed = (pid, fromWeek = 1, toWeek = 99) => weeks.filter(w => w >= fromWeek && w <= toWeek && (played(pid, w) || ptsOf(pid, w) !== 0)).length;

  // player-on-team spans: for each roster, weeks a player was rostered / started
  const rosteredWeeks = (rid, pid) => weeks.filter(w => tw[rid][w]?.players.includes(pid));
  const startedWeeks = (rid, pid) => weeks.filter(w => tw[rid][w]?.starters.includes(pid));

  const name = (pid) => P(pid).name;
  const pos = (pid) => P(pid).pos;
  const teamName = (rid) => teams[rid]?.name || `Team ${rid}`;
  const yexpAt = (pid) => { const y = P(pid).yexp; return y == null ? null : Math.max(0, y - yexpShift); };

  const M = {
    raw, league, season, ss, slots, pws, weeks, regWeeks, playoffWeeks, playoffTeamsN, medianGames,
    teams, rids, n, players, P, name, pos, teamName, statRow, byeTeams, gameDay, pts, proj, ptsOf, projOf, played, onBye,
    teamOfPlayer, hasStats, hasProj, scoreStats, bestLineup, eligible, tw, ownership, recordOf, standings, stand, seedOf,
    records, playoffTeams, place, champion, playoffGames, txs, done, trades, picks, draftByPid, seasonPts, gamesPlayed,
    rosteredWeeks, startedWeeks, yexpAt, isCurrent: raw.isCurrent, history: raw.history, chopped, outWeek, twoLeg, auction, rosterAt, upcoming: raw.upcoming || {},
  };
  M.kind = leagueKind(M);
  return M;
}
