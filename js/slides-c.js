// Slide fills, part 3: The Manager, Your Draft and Your Players.
import { clone, photoUrl, broken, shift, barWidth, follow, word, ord, pl, f1, f0, up, setText, rect } from './bindkit.js';
import { maxBy } from './model.js';

/** Show one player everywhere inside a scope: the photo and, where there's a guess, the silhouette. */
export function face(S, pid, F) {
  S.photo(/^Photo/, pid);
  for (const m of S.all('Mask')) if ((m.f || []).some((f) => f && typeof f === 'object' && !Array.isArray(f))) {
    const url = photoUrl(F.M, pid); m.f = broken.has(url) ? [] : [{ url, size: F.M.pos(pid) === 'DEF' ? '78%' : 'cover' }];
  }
  return S;
}
/** The flickering guesses before an answer: never shows the answer itself. */
export function spins(S, re, values, answer) {
  const v = values.filter((x) => String(x).replace(/\W/g, '') !== String(answer).replace(/\W/g, '')); if (!v.length) return;
  S.all(re).forEach((n, i) => S.text(n, v[i % v.length], { max: 350 }));
}
export const first = (S, name, str, o) => { const n = S.one(name); if (n) S.text(n, str, o); };

const TITLE = { id: '6.1' };

// ------------------------------------------------------------------ the lineup test
const LINEUP = { id: '6.2', when: (F) => !!F.T.costliest, bind(S, F) {
  const { T, M } = F; const acc = T.efficiency * 100; const r = F.rank((t) => t.efficiency); const c = T.costliest;
  S.text('Accuracy', `${f1(acc)}%`, { max: 346 }); S.in('Stamp', (B) => B.text('Text', r === 1 ? 'BEST IN THE LEAGUE' : r === M.n ? 'LAST IN THE LEAGUE' : `${ord(r).toUpperCase()} OF ${M.n} MANAGERS`, { max: 262 }));
  if (c) {
    S.text('Call label', `THE BIGGEST CALL · WEEK ${c.w}`);
    const card = (name, pid) => S.in(name, (C) => { face(C, pid, F); C.text('Name', F.two(pid), { max: 152 }); C.text('Points', f1(M.ptsOf(pid, c.w)), { max: 146 }); });
    card('Card · you started', c.sit); card('Card · you benched', c.start); // stored as the swap you should have made
    S.text('Verdict', F.solo ? (c.saves ? 'That swap would have\nkept you alive.' : F.chop && c.w !== F.chop.out ? 'You survived it.\nIt still stings.' : 'It still stings.') : c.flips ? `Right call, right there on\nyour bench. You lost by ${f1(c.deficit)}.` : T.avoidableLosses.length ? 'That one still stings.' : 'It didn’t change the result.\nIt still stings.', { max: 346 });
  } else S.drop('Call label', 'Card · you started', 'Card · you benched', 'Verdict');
  S.text('Bench', `${f0(T.leftBehind)} POINTS SAT ON YOUR BENCH THIS SEASON`);
} };

// ------------------------------------------------------------------ best pickup
const POSN = { QB: 'A QUARTERBACK', RB: 'A RUNNING BACK', WR: 'A RECEIVER', TE: 'A TIGHT END', K: 'A KICKER', DEF: 'A DEFENSE' };
const best = (F) => F.pickups.find((p) => p.pts > 0) || null;
const PICKUP = { id: '6.3', when: (F) => !!best(F), bind(S, F) {
  const p = best(F); face(S, p.pid, F); S.text('Name', F.two(p.pid), { max: 342 }); S.text('Points', `${f1(p.pts)} POINTS IN ${pl(p.starts, 'START').toUpperCase().replace('STARTS', 'STARTS')}`);
  S.in('Twist', (C) => {
    if (p.bench > p.pts) { C.text('Bench points', f1(p.bench)); C.text('Text', 'MORE POINTS ON YOUR BENCH'); } else if (p.bench > 12) { C.text('Bench points', f1(p.bench)); C.text('Text', 'ALSO SCORED ON YOUR BENCH'); } else { C.text('Bench points', f1(p.pts / p.starts)); C.text('Text', 'POINTS A START, ON AVERAGE', { max: 316 }); }
  });
  const n = F.pickups.length, u = F.unused; S.text('Footer', u === 0 ? `YOU STARTED ALL ${n} OF YOUR PICKUPS` : u * 2 === n ? `HALF OF YOUR ${n} PICKUPS NEVER STARTED A GAME` : `${u} OF YOUR ${n} PICKUPS NEVER STARTED A GAME`);
  const clue = [POSN[F.M.pos(p.pid)] || 'A PLAYER', `YOU ADDED IN WEEK ${p.week}`, `YOU STARTED ${p.starts === 1 ? 'ONCE' : p.starts === 2 ? 'TWICE' : `${p.starts} TIMES`}`];
  clue.forEach((t, i) => S.in(`Clue ${i + 1}`, (C) => C.text('Text', t)));
} };

// ------------------------------------------------------------------ every pickup, ranked
const HIT = 30, MISS = 10;
const RANKED = { id: '6.4', when: (F) => F.pickups.length >= 3 && !!best(F), bind(S, F) {
  const P = F.pickups; const all = S.all(/^Pick \d+$/);
  if (all.length === 9) { // the design has nine rows; a top ten needs one more, and all of them a little closer together
    const ten = shift(clone(all[8]), 0.36); ten.n = 'Pick 10'; const host = S.parent(all[8]); host.k.splice(host.k.indexOf(all[8]) + 1, 0, ten); all.push(ten);
    all.forEach((r, i) => { r.b = [r.b[0], 130 + 52 * i, r.b[2], 50]; for (const c of r.k) c.b = [c.b[0], c.b[1] - 2, c.b[2], c.b[3]]; });
  }
  const show = P.slice(0, all.length); S.text('Title', `Your top ${show.length} pickups`, { max: 346 }); const top = Math.max(P[0].pts, 1);
  S.text('Label', 'BY POINTS THEY SCORED IN YOUR LINEUP');
  all.forEach((row, i) => {
    const p = show[i]; if (!p) { S.drop(row); return; } const kind = p.pts >= HIT ? 'HIT' : p.pts < MISS ? 'MISS' : 'MEH'; const ink = kind === 'MISS' ? '$paper' : '$ink'; row.f = [{ HIT: '$highlight', MEH: '$paper', MISS: '$ink' }[kind]];
    S.in(row, (R) => {
      const col = (name, c) => R.all(name).forEach((n) => { for (const g of n.T.g) g[3] = c; });
      R.text('Rank', i + 1, { max: 26 }); col('Rank', kind === 'MISS' ? '$accent' : '$ink'); R.photo(/^Photo/, p.pid);
      R.text('Name', F.pn(p.pid), { max: 124 }); R.text('Added', `WEEK ${p.week}`); R.text('Points', f1(p.pts)); for (const n of ['Name', 'Added', 'Points']) col(n, ink);
      const bar = R.one('Bar'); if (bar) { barWidth(bar, Math.max(3, (66 * p.pts) / top)); bar.f = [kind === 'MEH' ? '$primary' : '$accent']; follow(R.one('Added'), bar, 6); }
      R.in('Stamp', (T) => { T.text('Text', kind); T.one('Box').f = [{ HIT: '$accent', MEH: '$ink', MISS: '$paper' }[kind]]; for (const n of T.all('Text')) for (const g of n.T.g) g[3] = kind === 'MISS' ? '$ink' : '$paper'; });
    });
  });
  const rest = P.slice(show.length); const cnt = { HIT: P.filter((p) => p.pts >= HIT).length, MISS: P.filter((p) => p.pts < MISS).length }; const meh = P.length - cnt.HIT - cnt.MISS;
  S.in('Joke', (J) => {
    J.text('Text', rest.length && rest.every((p) => !p.starts) ? (rest.length === 1 ? 'The other one never left your bench.' : `The other ${rest.length} never left your bench.`) : rest.length ? `The other ${rest.length} did ${Math.max(...rest.map((p) => p.pts)) < Math.min(...show.map((p) => p.pts)) ? 'even less' : 'no better'}.` : cnt.HIT > cnt.MISS ? 'You should do this for a living.' : 'At least you were busy.', { max: 326 });
    J.text('Fact', `${pl(cnt.HIT, 'HIT')} · ${meh} MEH · ${pl(cnt.MISS, 'MISS', 'MISSES')}`);
  });
  S.text('Prompt', P.length === 2 ? 'And the other one?' : `And the other ${P.length - 1}?`);
} };

// ------------------------------------------------------------------ blind spots
const times = (n) => (n === 1 ? 'ONCE' : n === 2 ? 'TWICE' : `${n} TIMES`);
const BLIND = {
  recency: ['Recency\nbias', (x) => (x.n ? `${times(x.n)} YOU ADDED A PLAYER\nRIGHT AFTER THEIR BREAKOUT GAME` : null), 'You keep buying last week’s points.'],
  sunk: ['Sunk\ncost', (x) => (x.v ? `${pl(x.v, 'START')} FOR EARLY PICKS\nWHO WERE ICE COLD`.toUpperCase() : null), 'You kept starting cold early picks.'],
  complacency: ['Complacency', (x) => (x.v > 0 ? 'YOU MADE FEWER MOVES\nAFTER A WIN' : null), 'You made fewer moves after a win.'],
  lossAversion: ['Loss\naversion', (x) => (x.v > 0.01 ? 'YOUR LINEUP STUCK CLOSER TO\nPROJECTIONS AFTER A LOSS' : null), 'You trusted projections more after a loss.'],
  panic: ['Panic\nmoves', (x) => (x.v ? `${pl(x.v, 'PLAYER')} DITCHED\nAFTER A BAD GAME` : null), 'One bad game and they were gone.'],
  overconfidence: ['Over-\nconfidence', (x) => (x.v ? `${times(x.v)} YOU OVERRULED THE\nPROJECTIONS AND GOT IT WRONG` : null), 'You overruled projections and paid for it.'],
  herd: ['Herd\nmentality', (x) => (x.n ? `${pl(x.n, 'CLAIM')} ON PLAYERS\nSOMEONE ELSE WANTED TOO` : null), 'You chased the players everyone wanted.'],
  attachment: ['Player\nattachment', (x, F) => (x.ex && x.weeks ? `${x.weeks} WEEKS WITH\n${up(F.fn(x.ex))}` : null), 'Letting go isn’t your thing.'],
};
// two of the tests are read indirectly from lineups, so a clear count wins when it's close
const tested = (k, F) => !((F.kind.proj === false && /^(lossAversion|overconfidence)$/.test(k)) || (F.solo && /^(lossAversion|complacency)$/.test(k)));
const blind = (F) => Object.entries(BLIND).filter(([k]) => tested(k, F)).map(([k, d]) => ({ k, d, x: F.psych[k], why: F.psych[k] ? d[1](F.psych[k], F) : null })).filter((b) => b.why && b.x.score != null).map((b) => ({ ...b, s: b.x.score * (b.k === 'lossAversion' || b.k === 'complacency' ? 0.9 : 1) })).sort((a, b) => b.s - a.s);
const HEAD = { id: '6.5', when: (F) => blind(F).length >= 2, bind(S, F) {
  const [a, b] = blind(F); S.text('Answer', a.d[0], { max: 342 }); S.text('Why', a.why, { max: 346 });
  S.in('Runner-up', (C) => { C.text('Text', `${a.s - b.s < 3 ? 'TIED WITH' : 'CLOSE SECOND:'} ${up(b.d[0].replace('-\n', '').replace('\n', ' '))}`); C.text('Text 2', b.d[2], { max: 320 }); });
  spins(S, /^Spin \d+$/, ['sunk', 'panic', 'overconfidence', 'herd', 'complacency', 'attachment', 'recency'].map((k) => BLIND[k][0]), a.d[0]);
} };

// ------------------------------------------------------------------ the draft
export const draft = (F) => (F.L.draftValues || []).filter((p) => p.rid === F.rid).sort((a, b) => a.pick - b.pick);
const spot = (p, F) => (p.cost != null ? `$${p.cost}` : `${p.round}.${String(((p.pick - 1) % F.M.n) + 1).padStart(2, '0')}`);
const ROOM = 20; // how many picks the draft slide can hold; seven rows is its normal size, more rows get smaller cards
const grid = (n) => { const rows = Math.max(7, Math.ceil(n / 2)), gap = Math.min(74, 526 / rows); return { gap, size: gap / 74 }; };
const cardAt = (i, n) => { const { gap, size } = grid(n); return [i % 2 ? 184 - 84 * (1 - size) : 6 + 84 * (1 - size), 116 + gap * (i >> 1) + 33 * size - 100]; }; // corner of its 200 px box
const shown = (F, n = ROOM) => { const all = draft(F); return all.length > n ? [...all].sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, n).sort((a, b) => a.pick - b.pick) : all; }; // the boldest ones
/** The middle of one player's photo on the draft slide, so it can fly on to the next one. */
export const cardSpot = (F, pid) => { const all = shown(F), i = all.findIndex((p) => p.pid === pid); if (i < 0) return null; const [x, y] = cardAt(i, all.length); return [x + 100 - 51 * grid(all.length).size, y + 100]; };
const verdict = (p) => (p.value >= 20 ? 'boom' : p.value <= -20 ? 'bust' : 'fair');
const SHOW_AT = (i) => 0.11 * i, TELL_AT = [4.75, 4.99, 5.23, 5.47, 5.71, 5.95, 6.19, 6.68, 6.92, 7.16, 7.4, 7.64, 7.88, 8.12]; const tellAt = (i, n) => (n <= 14 ? TELL_AT[i] : 4.75 + (3.37 * i) / (n - 1));
const DRAFT = { id: '7.1', when: (F) => draft(F).length >= 5, bind(S, F) {
  const all = draft(F); const cards = S.all(/^Pick \d+ · .* · /); if (!cards.length) return; const host = S.parent(cards[0]);
  const tpl = { bust: [cards.findIndex((c) => /· bust$/.test(c.n))], boom: [cards.findIndex((c) => /· boom$/.test(c.n))], fair: [cards.findIndex((c) => /· as expected$/.test(c.n))] };
  const show = shown(F), n = show.length, { size } = grid(n);
  const made = show.map((p, i) => {
    const k = verdict(p); const j = tpl[k][0]; const c = clone(cards[j]); c.n = `Pick ${p.pick} · ${k}`; c.b = [...cardAt(i, n), 200, 200];
    const dA = SHOW_AT(i) - SHOW_AT(j), dV = tellAt(i, n) - TELL_AT[j]; // arriving and being judged are two separate moments
    const go = (n) => { for (const t in n.a || {}) n.a[t] = n.a[t].map(([at, v, e]) => [at > 4 ? at + dV : at > 0 ? at + dA : 0, v, e]); (n.k || []).forEach(go); }; go(c);
    if (size < 1) { c.a = { ...c.a }; for (const t of ['SCALE_X', 'SCALE_Y']) c.a[t] = (c.a[t] || [[0, 1, 0]]).map(([at, v, e]) => [at, v * size, e]); }
    S.in(c, (C) => { C.photo(/^Photo/, p.pid); C.text('Name', F.pn(p.pid), { max: 98 }); C.all(/^Pick → /).forEach((n) => C.text(n, /\?$/.test(n.T.s) ? 'Finished ?' : `Finished ${ord(p.ptsRank)}`, { max: 98 })); C.all('Draft position').forEach((q) => { const t = q.k[0]; C.text(t, spot(p, F), { max: 60 }); q.b = [q.b[0], q.b[1], Math.max(30, t.b[2] + 14), q.b[3]]; t.b[0] = (q.b[2] - t.b[2]) / 2; }); }); return c;
  });
  const at = host.k.indexOf(cards[0]); host.k = host.k.filter((x) => !cards.includes(x)); host.k.splice(at, 0, ...made);
  const boom = all.filter((p) => verdict(p) === 'boom'), bust = all.filter((p) => verdict(p) === 'bust'); const fair = all.length - boom.length - bust.length;
  const lastBust = Math.max(0, ...bust.map((p) => p.round)), firstBoom = Math.min(99, ...boom.map((p) => p.round));
  S.text('Sub', all[0].cost != null ? 'WHAT YOU PAID FOR THEM, AND WHERE THEY FINISHED' : 'WHERE YOU DRAFTED THEM, AND WHERE THEY FINISHED');
  S.text('Statement', boom.length >= 2 && bust.length >= 2 && lastBust < firstBoom && all[0].cost == null ? `Every bust went in the first ${lastBust} rounds.\nEvery boom came after.` : boom.length > bust.length + 2 ? 'Your league should have\npaid attention.' : bust.length > boom.length + 2 ? 'The draft guide would like\na word with you.' : bust.length || boom.length ? `Best pick: ${F.pn(maxBy(all, (p) => p.value).pid)}.\nWorst: ${F.pn(maxBy(all, (p) => -p.value).pid)}.` : 'Nobody soared.\nNobody crashed.', { max: 322 });
  S.text('Count', `${pl(boom.length, 'BOOM')} · ${pl(bust.length, 'BUST')} · ${fair} AS EXPECTED`);
  S.text('Footnote', `Finish = season points rank among all ${F.L.draftValues.length} drafted players.\nBoom or bust = 20+ spots off the ${all[0].cost != null ? 'price' : 'pick'}.`);
  S.text('Prompt', boom.length ? 'Which ones boomed?' : 'How did they do?');
} };

// ------------------------------------------------------------------ MVP
const MVP = { id: '8.1', when: (F) => F.A.mvp?.startedPts > 0, bind(S, F) {
  const m = F.A.mvp; face(S, m.pid, F); S.text('Name', F.fn(m.pid), { max: 346 }); S.text('Points', f1(m.startedPts), { max: 350 });
  S.text('Fact', `POINTS IN YOUR LINEUP.\n${m.startedPts > F.T.PFall ? 'MORE THAN EVERYONE ELSE COMBINED.' : `${Math.round((100 * m.startedPts) / F.T.PFall)}% OF EVERYTHING YOU SCORED.`}`);
  S.all(/^Spin /).forEach((n, i) => S.text(n, f1(([84.2, 141.7, 97.3, 186.3, 120.8, 170, 203.5, 146.1, 183.8, 211.6][i % 10] * m.startedPts) / 220.1), { max: 350 }));
} };

// ------------------------------------------------------------------ the cast
function cast(F) {
  const { A, M } = F; const used = new Set(F.A.mvp && F.starters.length > 8 ? [F.A.mvp.pid] : []); const out = [];
  const range = (a) => `${f1(Math.min(...a.startList)).replace('-', '−')} TO ${f1(Math.max(...a.startList))} POINTS`;
  const roles = [
    ['The ride\nor die', A.rideOrDie, (a) => pl(a.startList.length, 'START').toUpperCase()], ['The roller\ncoaster', A.rollerCoaster, range],
    ['The silent\nassassin', A.silentAssassin, (a) => `+${f1(-a.short)} VS PROJECTIONS`], ['The\nheartbreaker', A.heartbreaker, (a) => `LET YOU DOWN ${a.under} OF ${a.startList.length}`],
    ['The old\nreliable', A.reliable, (a) => `NEVER UNDER ${Math.floor(Math.min(...a.startList))}`], ['The one-hit\nwonder', A.oneHit, (a) => `ONE ${f1(a.best)}-POINT GAME`],
    ['The\nworkhorse', A.workhorse, (a) => `${f0(a.touches)} TOUCHES`], ['The\nregular', F.starters[1], (a) => `${f1(a.startedPts)} POINTS`], ['The\nunderstudy', F.starters[5], (a) => `${f1(a.startedPts)} POINTS`],
    ['The bit\npart', F.starters[8], (a) => `${f1(a.startedPts)} POINTS`],
  ];
  for (const [role, a, f] of roles) { if (out.length === 4) break; if (!a?.pid || !a.startList?.length || used.has(a.pid) || M.pos(a.pid) === 'DEF') continue; if (/silent/.test(role) && !(a.short < -1)) continue; used.add(a.pid); out.push({ role, pid: a.pid, fact: f(a) }); }
  return out;
}
const CAST = { id: '8.2', when: (F) => cast(F).length === 4, bind(S, F) {
  const c = cast(F); S.all(/^Cast · /).forEach((card, i) => S.in(card, (C) => { face(C, c[i].pid, F); C.text('Role', c[i].role); C.text('Name', F.fn(c[i].pid), { max: 150 }); C.text('Fact', c[i].fact, { max: 150 }); }));
} };

// ------------------------------------------------------------------ the situationship
const days = (a, b) => Math.max(0, Math.round((b - a) / 864e5));
const since = (d) => (d < 1 ? 'same day' : d === 1 ? 'a day later' : d < 7 ? `${d} days later` : d < 11 ? 'a week later' : d < 18 ? '2 weeks later' : `${Math.round(d / 7)} weeks later`);
const date = (t) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const fling = (F) => { const s = F.A.situationship; if (!s) return null; const ev = (F.moves[s.pid] || []).map((m) => ({ k: m.k, at: m.t.created, trade: m.t.type === 'trade' })); if (ev[0]?.k === 'out') ev.unshift({ k: 'in', drafted: true }); return ev.filter((e) => e.k === 'in').length >= 2 ? { pid: s.pid, ev } : null; };
const FLING = { id: '8.3', when: (F) => !!fling(F), bind(S, F) {
  const { pid, ev } = fling(F); const { T } = F; S.in('Contact bar'); face(S, pid, F); S.text('Name', F.fn(pid), { max: 240 });
  const msgs = S.all(/^Message \d$/); const add = ['you up?', 'i miss you', 'one more time?'], cut = ['it’s not you, it’s my bench', 'nvm', 'this is the last time']; const seen = { in: 0, out: 0 };
  msgs.forEach((m, i) => {
    const e = ev[i]; if (!e) { S.drop(m); return; } const again = seen[e.k] ? ' again' : ''; const said = (e.k === 'in' ? add : cut)[Math.min(2, seen[e.k]++)]; const prev = ev[i - 1];
    S.in(m, (C) => {
      C.text('When', e.drafted ? 'Drafted' : `${e.trade ? (e.k === 'in' ? 'Traded for' : 'Traded away') : e.k === 'in' ? 'Added' : 'Cut'}${again} · ${prev?.at && e.k === 'out' ? since(days(prev.at, e.at)) : date(e.at)}`);
      const b = C.one('Bubble'), t = C.one('Text'); if (!t) return; C.text(t, said, { max: 210 }); const w = t.b[2] + 28; b.b = [256 - w, b.b[1], w, b.b[3]]; t.b[0] = 14;
    });
  });
  const adds = ev.filter((e) => e.k === 'in' && !e.drafted).length; const st = T.agg[pid]?.started.length || 0; S.text('Answer', `${pl(adds, 'pickup')}, ${pl(st, 'start')}`);
  let long = 0; ev.forEach((e, i) => { if (e.k === 'out' && ev[i - 1]?.at) long = Math.max(long, days(ev[i - 1].at, e.at)); }); const still = ev[ev.length - 1].k === 'in';
  S.text('Fact', still ? 'AND THEY’RE STILL ON YOUR ROSTER' : long ? `LONGEST STAY ON YOUR ROSTER: ${long > 5 && long < 10 ? 'ABOUT A WEEK' : long >= 14 ? `ABOUT ${Math.round(long / 7)} WEEKS` : pl(long, 'DAY').toUpperCase()}` : 'NOBODY KNOWS WHAT YOU TWO ARE');
} };

// ------------------------------------------------------------------ the prisoner
const PRISONER = { id: '8.4', when: (F) => (F.A.prisoner?.benched.length || 0) >= 4, bind(S, F) {
  const p = F.A.prisoner; const n = p.benched.length; face(S, p.pid, F); S.text('Name', F.two(p.pid), { max: 342 }); S.text('Stat', n === p.rostered.length ? `BENCHED ALL ${n} WEEKS` : `BENCHED ${n} OF ${p.rostered.length} WEEKS`);
  const box = S.one('Tally');
  if (box) { // five-bar gates: four strokes, then one across
    const up1 = box.k.find((k) => k.n === 'Mark 1'), across = box.k.find((k) => k.n === 'Mark 5'); const gates = Math.ceil(n / 5); const width = 112; const s = Math.min(1, 340 / (gates * width)); const total = (gates - (n % 5 ? 1 - ((n % 5) * 20) / width : 0)) * width * s; const x0 = 110 - total / 2;
    box.k = Array.from({ length: n }, (_, i) => { const g = Math.floor(i / 5), j = i % 5; const c = clone(j === 4 ? across : up1); if (j === 4) { c.x = [...c.x]; c.x[4] = x0 + (g * width + 3.8) * s; c.x[6] *= s; } else c.b = [x0 + (g * width + 14 + 20 * j) * s, 4, 6 * Math.max(0.7, s), 46]; if (c.a) { const t = 3.3 + (1.4 * i) / Math.max(1, n - 1); c.a = { OPACITY: [[0, 0, 0], [t - 0.05, 0, 0], [t, 1, 0]] }; } return c; });
  }
  const sat = p.benched.map((w) => ({ w, v: F.M.ptsOf(p.pid, w) })); const top = maxBy(sat, (x) => x.v);
  S.text('Fact', top.v < 6 ? 'HONESTLY? PROBABLY\nFOR THE BEST.' : `SCORED ${f1(top.v)} IN ${top.w === F.M.weeks[0] ? 'THE FIRST WEEK' : `WEEK ${top.w}`}.\nON YOUR BENCH.`);
} };

// ------------------------------------------------------------------ public enemy
const ENEMY = { id: '8.5', when: (F) => !!F.A.publicEnemy, bind(S, F) {
  const e = F.A.publicEnemy; face(S, e.pid, F); S.text('Name', F.two(e.pid), { max: 346 }); S.text('Points', `${f1(e.pts)} POINTS`); S.text('Fact', `AGAINST YOU IN WEEK ${e.w}, FOR ${up(F.tn(e.by))}`);
} };

// ------------------------------------------------------------------ your type
const TYPE = { 'Pocket passer': 'QBS WHO STAY HOME AND THROW', 'Dual-threat QB': 'QBS WHO WOULD RATHER RUN', 'High floor': 'PLAYERS WHO RARELY LET YOU DOWN', 'High ceiling': 'PLAYERS WITH 24+ POINT GAMES IN THEM', 'Possession WR': 'RECEIVERS WHO CATCH EVERYTHING SHORT', 'All-purpose WR': 'RECEIVERS WHO DO A BIT OF EVERYTHING', 'Receiving RB': 'RUNNING BACKS WHO CATCH', 'Goal-line RB': 'RUNNING BACKS WHO LIVE NEAR THE END ZONE', 'Traditional rusher': 'RUNNING BACKS WHO JUST RUN', 'Receiving TE': 'TIGHT ENDS WHO CATCH', 'Deep threat WR': 'RECEIVERS WHO JUST RUN FAR', 'YAC merchant': 'RECEIVERS WHO KEEP RUNNING AFTER THE CATCH' };
// Good players of any kind have big games, so going by share alone makes nearly everyone "High ceiling".
// The answer is the type this team leans on most compared with the rest of the league; it goes first.
const usual = (F, k) => F.M.rids.reduce((a, r) => a + (F.C.prof[r].typeShare?.[k] || 0), 0) / F.M.rids.length;
const types = (F) => {
  const t = Object.entries(F.prof.typeShare || {}).filter(([, v]) => v > 0.005).map(([k, v]) => [k, v, usual(F, k)]).sort((a, b) => b[1] - a[1]);
  const lead = [...t].sort((a, b) => b[1] - b[2] - (a[1] - a[2]))[0]; return lead ? [lead, ...t.filter((x) => x !== lead)] : t;
};
const KIND = { id: '8.6', when: (F) => types(F).length >= 3, bind(S, F) {
  const t = types(F); const shown = t.slice(0, 5); const k = 170 / Math.max(...shown.flatMap((x) => [x[1], x[2]])); S.text('Answer', t[0][0], { max: 346 }); S.text('Fact', TYPE[t[0][0]] || 'YOU KEEP COMING BACK TO THEM');
  S.all(/^Type · /).forEach((r, i) => { const x = t[i]; if (!x) { S.drop(r); return; } S.in(r, (R) => { R.text('Name', x[0], { max: 118 }); barWidth(R.one('Bar'), k * x[1]); R.text('Share', `${Math.round(x[1] * 100)}%`); }); r.k.push(rect('League average', 124 + k * x[2] - 1.5, 1, 3, 28, '$ink')); });
  S.text('Note', 'Share of your starting points. Line: league average.');
  spins(S, /^Spin \d+$/, ['Pocket passer', 'High floor', 'Receiving RB', 'All-purpose WR', 'Goal-line RB', 'Receiving TE'], t[0][0]);
} };

// ------------------------------------------------------------------ roster age
const AGE = { id: '8.7', when: (F) => !!F.prof.avgAge, bind(S, F) {
  const n = F.M.n; const r = F.rank((_, x) => F.C.prof[x].avgAge || 0); const a = f1(F.prof.avgAge);
  S.text('Label', r > n / 3 && r <= (2 * n) / 3 ? 'YOUR ROSTER IS HAVING A' : 'YOUR ROSTER IS A'); S.text('Answer', r <= n / 3 ? 'Retirement\nhome' : r > (2 * n) / 3 ? 'Daycare\ncenter' : 'Midlife\ncrisis');
  S.text('Age', a); const old = r <= n / 2; const k = old ? r : n + 1 - r; S.text('Fact', `AVERAGE AGE,\n${k === 1 ? (old ? 'THE OLDEST' : 'THE YOUNGEST') : `${ord(k).toUpperCase()} ${old ? 'OLDEST' : 'YOUNGEST'}`}\nIN THE LEAGUE`);
  spins(S, /^Spin /, ['24.1', '29.8', '26.2', '28.7', '25.2', '27.9', '26.6', '28.3', '27.1'], a);
} };
void shift; void setText;

export default [TITLE, LINEUP, PICKUP, RANKED, HEAD, DRAFT, MVP, CAST, FLING, PRISONER, ENEMY, KIND, AGE];
