import { sleeper, pool, loadPlayers } from './api.js';

/**
 * Loads everything needed for a league's wrapped. `onProgress(fraction, label)`.
 * Box scores and projections are optional: when none can be had, the
 * analytics that depend on them are skipped, not faked. Anything else that can't be fetched stops the
 * load: a season with a few weeks missing would look fine and be wrong.
 */
export async function loadLeague(leagueId, onProgress = () => {}) {
  const step = (f, label) => onProgress(Math.min(1, f), label);

  step(0.02, 'Finding your league');
  const [league, state] = await Promise.all([sleeper.league(leagueId), sleeper.state().catch(() => null)]);
  if (!league) throw new Error("That league ID wasn't found on Sleeper.");
  if (league.sport && league.sport !== 'nfl') throw new Error('Only NFL leagues are supported.');

  const season = String(league.season);
  const isCurrent = state && String(state.season) === season && league.status !== 'complete';
  const pws = Number(league.settings.playoff_week_start) || 0;
  let lastWeek;
  if (!isCurrent) lastWeek = Math.max(Number(league.settings.last_scored_leg) || 0, pws ? Math.min(18, pws + 2) : 17);
  else lastWeek = state.season_type === 'regular' ? Number(state.week) - 1 : state.season_type === 'pre' ? 0 : 18;
  if (league.status === 'pre_draft' || league.status === 'drafting' || lastWeek < 1) {
    throw new Error("This league hasn't played any games yet — come back after week 1.");
  }
  const finished = !isCurrent;

  step(0.06, 'Meeting the managers');
  const [users, rosters, drafts] = await Promise.all([
    sleeper.users(leagueId), sleeper.rosters(leagueId), sleeper.drafts(leagueId),
  ]);

  const weeks = Array.from({ length: lastWeek }, (_, i) => i + 1);
  let done = 0;
  const total = weeks.length * 2;
  step(0.1, 'Replaying every matchup');
  const matchupsArr = await pool(weeks, 6, async (w) => {
    const r = await sleeper.matchups(leagueId, w, finished);
    step(0.1 + 0.25 * (++done / total), `Replaying week ${w}`);
    return r || [];
  });
  const txArr = await pool([...weeks, lastWeek + 1].filter(w => w <= 18), 6, async (w) => {
    const r = await sleeper.transactions(leagueId, w, finished);
    step(0.1 + 0.25 * (++done / total), 'Digging through the transaction log');
    return r || [];
  });

  // Trim trailing weeks without any scoring (e.g. a league whose playoffs end early).
  const matchups = {};
  weeks.forEach((w, i) => { matchups[w] = matchupsArr[i]; });
  const startWeek = Number(league.settings.start_week) || 1; // a league that began late still has scores from before
  const scoredWeeks = weeks.filter(w => w >= startWeek && (matchups[w] || []).some(m => (m.custom_points ?? m.points ?? 0) > 0));
  if (!scoredWeeks.length) throw new Error("This league hasn't played any games yet — come back after week 1.");
  // who still has to play whom before the playoffs, for the playoff odds
  const upcoming = {};
  if (isCurrent && pws) await pool(Array.from({ length: Math.max(0, pws - 1 - lastWeek) }, (_, i) => lastWeek + 1 + i), 4, async (w) => {
    const by = {}; for (const m of (await sleeper.matchups(leagueId, w, false)) || []) if (m.matchup_id != null) (by[m.matchup_id] = by[m.matchup_id] || []).push(m.roster_id);
    upcoming[w] = Object.values(by).filter(p => p.length === 2);
  });
  const transactions = txArr.flat().filter(Boolean);

  step(0.37, 'Checking the playoff bracket');
  const [winnersBracket, losersBracket] = await Promise.all([
    sleeper.winnersBracket(leagueId),
    sleeper.losersBracket(leagueId),
  ]);

  step(0.4, 'Re-running the draft');
  // a dynasty league can hold two drafts in its first year: the long one built the teams
  const held = (drafts || []).filter(d => String(d.season) === season && d.status === 'complete');
  const draft = held.sort((a, b) => (b.settings?.rounds || 0) - (a.settings?.rounds || 0))[0] || null;
  const draftPicks = draft ? (await sleeper.draftPicks(draft.draft_id, true)) || [] : [];

  // Previous seasons' drafts (for "most frequently drafted player").
  const history = [];
  let prevId = league.previous_league_id;
  for (let i = 0; i < 6 && prevId && prevId !== '0'; i++) {
    try {
      const pl = await sleeper.league(prevId);
      if (!pl) break;
      const pd = (await sleeper.drafts(prevId)) || [];
      const picks = pd[0] ? (await sleeper.draftPicks(pd[0].draft_id, true)) || [] : [];
      const pu = (await sleeper.users(prevId)) || [];
      history.push({ season: String(pl.season), league: pl, picks, users: pu });
      prevId = pl.previous_league_id;
    } catch { break; }
  }

  step(0.45, 'Pulling every NFL box score');
  const nflWeeks = scoredWeeks.filter(w => w <= 18);
  let sDone = 0;
  const statsArr = await pool(nflWeeks, 4, async (w) => {
    const r = await sleeper.weekStats(season, w, finished || w < lastWeek).catch(() => null);
    step(0.45 + 0.3 * (++sDone / (nflWeeks.length * 2)), `Box scores: week ${w}`);
    return r;
  });
  const projArr = await pool(nflWeeks, 4, async (w) => {
    const r = await sleeper.weekProjections(season, w, finished || w < lastWeek).catch(() => null);
    step(0.45 + 0.3 * (++sDone / (nflWeeks.length * 2)), `Projections: week ${w}`);
    return r;
  });

  for (const got of [statsArr, projArr]) if (got.some(Boolean) && !got.every(Boolean)) throw new Error('Sleeper didn’t send every week. Give it a minute and try again.');

  step(0.78, 'Scouting the player pool');
  const playerDict = await loadPlayers().catch(() => ({}));

  const stats = {}; const projections = {};
  nflWeeks.forEach((w, i) => {
    if (statsArr[i]) stats[w] = statsArr[i];
    if (projArr[i]) projections[w] = projArr[i];
  });

  step(0.85, 'Crunching the numbers');
  return {
    leagueId, league, state, season, isCurrent, users: users || [], rosters: rosters || [],
    matchups, scoredWeeks, upcoming, transactions, winnersBracket: winnersBracket || [], losersBracket: losersBracket || [],
    draft, draftPicks, history, stats, projections, playerDict,
  };
}
