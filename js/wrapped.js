// Orchestrates every analytics pass for a league.
import { buildModel } from './model.js';
import { teamMetrics, playerAwards, rosterProfile, leagueMetrics, psychology } from './analytics.js';
import { playoffOdds, oddsStories, alternateUniverse, multiverseFor, championDecider, fantasyDNA, socialNetwork } from './multiverse.js';

export function computeLeague(raw) {
  const M = buildModel(raw);
  const all = {}; const awards = {}; const prof = {};
  for (const r of M.rids) all[r] = teamMetrics(M, r);
  const L = leagueMetrics(M, all);
  for (const r of M.rids) { awards[r] = playerAwards(M, all[r]); prof[r] = rosterProfile(M, all[r]); if (!M.kind.usual) delete awards[r].workhorse; if (M.kind.proj === false) for (const k of ['heartbreaker', 'catfish', 'tease', 'silentAssassin']) delete awards[r][k]; }
  const psych = psychology(M, all, L);
  const odds = M.regWeeks.length >= 1 && M.playoffTeamsN ? playoffOdds(M) : null;
  const oddsInfo = odds ? oddsStories(M, odds) : null;
  const altU = alternateUniverse(M);
  const dna = fantasyDNA(M, all, prof, psych);
  const social = socialNetwork(M, all, L, oddsInfo);
  const champDecider = championDecider(M);
  const cache = {};
  return {
    M, all, L, awards, prof, psych, odds, oddsInfo, altU, dna, social, champDecider,
    multiverse(rid) { return (cache[rid] = cache[rid] || multiverseFor(M, rid, all[rid], L, altU)); },
  };
}
