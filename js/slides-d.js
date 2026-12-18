// Slide fills, part 4: Your Team, Your League, Luck and The Multiverse.
import { clone, walk, setTeamPic, setPhoto, shift, follow, fade, word, ord, pl, f1, f0, rec, up, list, setText } from './bindkit.js';
import { maxBy, minBy } from './model.js';
import { face, spins, first } from './slides-c.js';

// ------------------------------------------------------------------ the distance
const DISTANCE = { id: '9.1', when: (F) => (F.prof.football?.pass_yd || 0) + (F.prof.football?.rush_yd || 0) + (F.prof.football?.rec_yd || 0) > 500, bind(S, F) {
  const f = F.prof.football; const yd = f.pass_yd + f.rush_yd + f.rec_yd; const mi = yd / 1760; const n = S.all('Number'); const main = n.find((x) => x.o !== 0); S.text(main, f1(mi), { max: 346 });
  n.filter((x) => x !== main).forEach((x) => S.text(x, f1((parseFloat(x.T.s) * mi) / 6.633), { max: 346 })); S.text('Unit', f1(mi) === '1.0' ? 'mile' : 'miles');
  S.text('Fact', `${f0(yd)} YARDS, ALL PLAYERS COMBINED`);
  const race = mi >= 26.2 ? 'Longer than a marathon.' : mi >= 13.1 ? 'Longer than a half marathon.' : mi >= 10 ? 'Longer than a 10-miler.' : mi >= 6.22 ? 'Longer than a 10K.' : mi >= 3.11 ? 'Longer than a 5K.' : 'A nice little walk.';
  S.in('Joke', (J) => J.text('Text', `${race}\nWith ${pl(Math.round(f.rec_drop || 0), 'drop')} on the way.`, { max: 322 }));
} };

// ------------------------------------------------------------------ strongest position
const POS1 = { QB: 'Quarterback', RB: 'Running back', WR: 'Receiver', TE: 'Tight end', K: 'Kicker', DEF: 'Defense' };
const POS2 = { QB: 'quarterbacks', RB: 'running backs', WR: 'receivers', TE: 'tight ends', K: 'kickers', DEF: 'defenses' };
const POSQ = { QB: 'QBs?', RB: 'Running backs?', WR: 'Receivers?', TE: 'Tight ends?', K: 'Kickers?' };
const STRONG = { id: '9.2', when: (F) => F.posVs.length >= 3 && !!F.topAt(F.posVs[0].pos), bind(S, F) {
  const a = F.posVs[0], b = F.posVs[F.posVs.length - 1]; const p = (v) => `${Math.abs(Math.round(v * 100))}%`; face(S, F.topAt(a.pos), F); S.text('Answer', POS1[a.pos], { max: 346 });
  S.text('Fact', a.vs >= 0.005 ? `${p(a.vs)} ABOVE THE LEAGUE AVERAGE` : a.vs > -0.005 ? 'EXACTLY AVERAGE. THAT’S YOUR BEST.' : `STILL ${p(a.vs)} BELOW THE LEAGUE AVERAGE`);
  S.in('Joke', (J) => { J.text('Text', `${b.vs < 0 ? 'Meanwhile, your' : 'Even your'} ${POS2[b.pos]}`); J.text('Number', b.vs < -0.005 ? `${p(b.vs)} below` : b.vs < 0.005 ? 'dead average' : `${p(b.vs)} above`); });
  spins(S, /^Spin \d+$/, Object.entries(POSQ).filter(([k]) => k !== a.pos).map((x) => x[1]), '');
} };

// ------------------------------------------------------------------ secret NFL team
const NFL = { ARI: ['Arizona', 'Cardinals'], ATL: ['Atlanta', 'Falcons'], BAL: ['Baltimore', 'Ravens'], BUF: ['Buffalo', 'Bills'], CAR: ['Carolina', 'Panthers'], CHI: ['Chicago', 'Bears'], CIN: ['Cincinnati', 'Bengals'], CLE: ['Cleveland', 'Browns'], DAL: ['Dallas', 'Cowboys'], DEN: ['Denver', 'Broncos'], DET: ['Detroit', 'Lions'], GB: ['Green Bay', 'Packers'], HOU: ['Houston', 'Texans'], IND: ['Indy', 'Colts'], JAX: ['Jacksonville', 'Jaguars'], KC: ['Kansas City', 'Chiefs'], LAC: ['L.A.', 'Chargers'], LAR: ['L.A.', 'Rams'], LA: ['L.A.', 'Rams'], LV: ['Las Vegas', 'Raiders'], MIA: ['Miami', 'Dolphins'], MIN: ['Minnesota', 'Vikings'], NE: ['New England', 'Patriots'], NO: ['New Orleans', 'Saints'], NYG: ['New York', 'Giants'], NYJ: ['New York', 'Jets'], PHI: ['Philly', 'Eagles'], PIT: ['Pittsburgh', 'Steelers'], SEA: ['Seattle', 'Seahawks'], SF: ['San Francisco', '49ers'], TB: ['Tampa Bay', 'Buccaneers'], TEN: ['Tennessee', 'Titans'], WAS: ['Washington', 'Commanders'] };
export const nflName = (a) => NFL[a] || [a, a];
const FAN = { id: '9.3', when: (F) => F.prof.nflLoyalty?.[1] > 0 && !!NFL[F.prof.nflLoyalty[0]], bind(S, F) {
  const [ab, pts] = F.prof.nflLoyalty; const [city, nick] = nflName(ab); S.text('Answer', city, { max: 346 }); S.text('Fact', `${f0(pts)} POINTS FROM ${up(nick)} PLAYERS`);
  const gave = F.starters.map((a) => [a.pid, a.started.filter((w) => F.M.teamOfPlayer(a.pid, w) === ab).reduce((s, w) => s + F.M.ptsOf(a.pid, w), 0)]); const who = gave.filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  const name = (p) => (F.M.pos(p) === 'DEF' ? `the ${F.last(p)} D` : F.last(p)); const n = who.length;
  S.in('Joke', (J) => J.text('Text', n === 1 ? `Okay, it was just one guy:\n${F.fn(who[0])}.` : n === 2 ? `Okay, just two of them:\n${name(who[0])} and ${name(who[1])}.` : n > 2 ? `${name(who[0])}, ${name(who[1])}\nand ${pl(n - 2, 'other')} made you do it.` : 'You can’t hide it\nforever.', { max: 322 }));
  spins(S, /^Spin \d+$/, ['Philly?', 'Cincinnati?', 'Denver?', 'Jacksonville?', 'Miami?'], `${city}?`);
} };

// ------------------------------------------------------------------ life isn't fair
const UNFAIR = { id: '10.1', when: (F) => !!F.L.highestLoss && !!F.L.lowestWin && F.L.lowestWin.pts < F.L.highestLoss.pts, bind(S, F) {
  const g = [F.L.highestLoss, F.L.lowestWin]; S.all(/^Score · /).forEach((c, i) => S.in(c, (C) => { C.text('Week', `WEEK ${g[i].week}`); setTeamPic(C.one('Team picture'), g[i].rid, F); C.text('Name', F.tn(g[i].rid), { max: 148 }); C.text('Points', f1(g[i].pts), { max: 150 }); }));
  S.text('Joke', `${g[1].pts < g[0].pts / 2 ? 'Less than half the points.' : `${f0(g[0].pts - g[1].pts)} fewer points.`}\nAll of the glory.`);
} };

// ------------------------------------------------------------------ the most passed around player
const NOMAD = { id: '10.2', when: (F) => (F.L.nomad?.path.length || 0) >= 2, bind(S, F) {
  const n = F.L.nomad; face(S, n.pid, F); S.text('Name', F.two(n.pid), { max: 342 });
  S.all(/^Stop \d$/).forEach((s, i) => { const r = n.path[i]; if (r == null) { S.drop(s); return; } S.in(s, (C) => C.text('Team', `${i + 1}. ${F.tn(r)}`, { max: 150 })); });
  S.text('Label', 'MOST PASSED AROUND PLAYER', { max: 342 }); S.text('Prompt', 'Most passed\naround player', { max: 342 }); S.text('Joke', `${n.teams} teams. 0 commitment.`);
} };

// ------------------------------------------------------------------ league insights
const TOP = [
  ['BUTTERFINGERS', 'DROPS', (f) => f.rec_drop, f0], ['BIG-PLAY MACHINE', '20+ YARD CATCHES', (f) => f.explosive, f0], ['TOUCHDOWN OR BUST', 'OF POINTS FROM TDS', (f) => f.tdDependency, 0], ['CATCH COLLECTOR', 'FROM CATCHES ALONE', (f) => f.receptionShare, 0],
  ['RED-ZONE REGULAR', 'LOOKS', (f) => f.redZone, f0], ['GARBAGE-TIME KING', 'POINTS', (f) => f.garbage, f0], ['DUMP-OFF KING', 'FROM RB CATCHES', (f) => f.rbRecShare, 0], ['RUN AFTER CATCH', 'YARDS', (f) => f.rec_yar, f0], ['ALL VOLUME', 'POINTS A TOUCH', (f) => -f.ptsPerOpp, (v) => (-v).toFixed(2)],
];
const LEAGUE = { id: '10.3', when: (F) => !!F.prof.football && F.M.rids.every((r) => F.C.prof[r].football), bind(S, F) {
  const rows = TOP.map(([stat, unit, f, fmt]) => { const r = maxBy(F.M.rids.filter((x) => Number.isFinite(f(F.C.prof[x].football))), (x) => f(F.C.prof[x].football)); const v = r == null ? 0 : f(F.C.prof[r].football); if (!v) return { r: null }; if (f(F.C.prof[F.rid].football) === v) return { stat, unit, r: F.rid, v: fmt ? fmt(v) : `${Math.round(v * 100)}%` }; return { stat, unit, r, v: fmt ? fmt(v) : `${Math.round(v * 100)}%` }; }).filter((x) => x.r != null);
  const nodes = S.all(/^Row \d+$/); const hi = nodes.findIndex((n) => n.f?.[0] === '$highlight'); const mine = rows.findIndex((x) => x.r === F.rid); // your own line is the big reveal
  if (hi >= 0 && mine >= 0) { const [m] = rows.splice(mine, 1); rows.splice(Math.min(hi, rows.length), 0, m); }
  if (hi >= 0 && mine < 0 && S.one('Prompt')) { // you lead nothing: no question, and that line flips in turn with the rest
    S.drop('Prompt', 'Blank flap'); shift(nodes[hi], -3.2); nodes.slice(hi + 1).forEach((n) => shift(n, 0.5));
  }
  nodes.forEach((n, i) => { const x = rows[i]; if (!x) { S.drop(n); return; } if (i === hi && mine < 0) n.f = ['$primary'];
    S.in(n, (R) => { R.text('Stat', x.stat); R.text('Unit', x.unit); R.text('Number', x.v); R.text('Team', `${F.tn(x.r)}${x.r === F.rid ? ' (you!)' : ''}`, { max: 214 }); if (i === hi && mine < 0) for (const [k, c] of [['Stat', '$highlight'], ['Team', '$paper'], ['Number', '$paper'], ['Unit', '$paper']]) for (const t of R.all(k)) for (const g of t.T.g) g[3] = c; }); });
} };

// ------------------------------------------------------------------ trophies
const artAt = (F, art, x, y, s) => { const a = clone(F.art[art] || F.art.cup); const [w, h] = a.b.slice(2); delete a.b; a.x = [s, 0, 0, s, x, y, w, h]; return a; };
const CASE = { id: '10.4', bind(S, F) {
  const own = (t) => t.rid === F.rid; const slots = S.all(/^Trophy \d+$/).length; let list2 = F.trophies; if (list2.length > slots) list2 = [...list2.filter((t) => !own(t)).slice(0, slots - 1), F.mine];
  const mineAt = Math.min(8, list2.length - 1); const rest = list2.filter((t) => !own(t)); rest.splice(mineAt, 0, F.mine); // yours is always revealed in the same place
  for (let i = 0; i < slots; i++) {
    const t = rest[i]; const T = S.one(`Trophy ${i + 1}`), G = S.one(`Tag ${i + 1}`); if (!t) { S.drop(`Trophy ${i + 1}`, `Tag ${i + 1}`); continue; }
    const tr = T.k.findIndex((k) => /^Trophy · /.test(k.n)); if (tr >= 0) T.k[tr] = artAt(F, t.art, 63, 53, 1); if (i !== mineAt && i !== 8) { /* keeps its style */ }
    S.in(G, (C) => { C.text('Award', own(t) ? '???' : t.name, { max: 116 }); C.text('Team', F.tn(t.rid), { max: 116 }); C.text('Why', own(t) ? 'YOU’LL SEE…' : t.why, { max: 118 }); for (const n of C.all('Award')) for (const g of n.T.g) g[3] = own(t) ? '$accent' : '$highlight'; });
  }
  const shelves = S.all('Shelf'); shelves.forEach((s, i) => { if (i * 3 >= rest.length) S.drop(s); });
} };
const putTrophy = (S, F) => { for (const T of S.all('Trophy')) { const i = (T.k || []).findIndex((k) => /^Trophy · /.test(k.n)); if (i >= 0) T.k[i] = artAt(F, F.mine.art, -26, -57, 252 / 74.4); } };
const TROPHY = { id: '10.5', bind(S, F) {
  const m = F.mine; putTrophy(S, F); const w = m.name.split(' '); S.text('Name', w.length === 2 ? w.join('\n') : w.length > 2 ? m.name.replace(/ (?=\S+$)/, '\n') : m.name, { max: 350 });
  S.in('Joke', (J) => { J.text('Text', m.joke[0], { max: 326 }); J.text('Fact', m.joke[1], { max: 326 }); });
}, extra(S, F) { putTrophy(S, F); } };

// ------------------------------------------------------------------ if you played everyone
const EVERYONE = { id: '11.1', bind(S, F) {
  const { T, M } = F; const n = M.n, o = n - 1; const wk = F.reg.map((t) => ({ w: t.week, win: M.rids.filter((r) => r !== F.rid && M.tw[r][t.week] && M.tw[r][t.week].pts < t.pts).length })); const A = T.allPlay;
  const s = `${A.W}–${A.L}`; S.text('Answer', s, { max: 356 }); first(S, 'Fact', F.apRank === 1 ? 'THE BEST RECORD IN THE LEAGUE' : F.apRank === n ? 'THE WORST RECORD IN THE LEAGUE' : `${ord(F.apRank).toUpperCase()} BEST RECORD IN THE LEAGUE`);
  S.in('Games', (G) => {
    const cols = G.root.k.filter((k) => /^Week \d+$/.test(k.n)); if (!cols.length) return; const t = cols[0]; const L = t.k.find((k) => k.n === 'Loss'), W = cols.flatMap((c) => c.k).find((k) => k.n === 'Win'), N = t.k.find((k) => k.n === 'No');
    const pw = Math.min(40, 340 / wk.length), ph = Math.min(26, 242 / o), d = Math.min(18, pw - 5, ph - 4), x0 = 195 - (pw * wk.length) / 2; const step = Math.min(0.17, 2.2 / wk.length);
    const made = wk.map((x, i) => {
      const c = clone(t); c.n = `Week ${x.w}`; c.b = [x0 + pw * i, 0, pw, 270]; if (c.a) shift(c, step * i); const losses = o - x.win; const top = 244 - ph * o;
      c.k = Array.from({ length: o }, (_, j) => ({ ...clone(j < losses ? L : W), b: [(pw - d) / 2, top + ph * j + (ph - d) / 2, d, d] })); const no = clone(N); setText(no, x.w, { max: 30 }); no.b[0] = (pw - no.b[2]) / 2; c.k.push(no); return c;
    });
    G.root.k = [...made, ...G.root.k.filter((k) => !cols.includes(k))];
  });
  const run = (k) => { const z = wk.slice(0, k); const w = z.reduce((a, b) => a + b.win, 0); return `${w}–${z.length * o - w}`; }; S.all(/^Spin \d+$/).forEach((x, i) => S.text(x, run(Math.max(1, Math.round((wk.length * [1, 3, 5, 8, 11][i % 5]) / 14))), { max: 356 }));
  const pct = A.W / Math.max(1, A.W + A.L); const lean = T.seed - F.apRank; // positive: better than the table says
  const zero = wk.filter((x) => x.win === 0), full = wk.filter((x) => x.win === o); const many = (z) => `WEEK${z.length > 1 ? 'S' : ''} ${list(z.slice(0, 3).map((x) => x.w)).toUpperCase()}`;
  S.in('Joke', (J) => {
    J.text('Text', lean >= 2 ? 'The schedule owes you\nan apology.' : lean <= -2 ? 'Send the schedule\na thank-you card.' : pct < 0.45 ? 'The schedule wasn’t the\nproblem.' : pct > 0.55 ? 'Anyone. Any week.\nYou were ready.' : 'Perfectly, painfully\naverage.');
    const b = maxBy(wk, (x) => x.win); J.text('Fact', (pct < 0.5 ? zero : full).length ? `${many(pct < 0.5 ? zero : full)}: ${pct < 0.5 ? 0 : o * Math.min(3, full.length)} FOR ${o * Math.min(3, (pct < 0.5 ? zero : full).length)}` : `BEST WEEK: WEEK ${b.w}, ${b.win} OF ${o}`);
  });
}, extra(S, F) { putTrophy(S, F); } };

// ------------------------------------------------------------------ borrow a schedule
const SCHED = { id: '11.2', when: (F) => !!F.C.altU?.[F.rid], bind(S, F) {
  const U = F.C.altU[F.rid]; const { M } = F; const key = (r) => U[r].W + U[r].T / 2; const recs = [...new Set(M.rids.map(key))].sort((a, b) => a - b);
  const cols = S.all('Column'), rs = S.all('Record'); if (!cols.length) return; const host = S.parent(cols[0]); const teams = S.all(/^Team \d+$/); const me = teams.find((t) => t.k[0].s?.[0] === '$highlight'), other = teams.find((t) => t !== me); const hot = rs[rs.length - 1], plain = rs[0];
  const n = recs.length; const pitch = Math.min(74, 366 / n), w = pitch - 8; const x0 = 195 - (pitch * n - 8) / 2; const most = Math.max(...recs.map((v) => M.rids.filter((r) => key(r) === v).length)); const vp = Math.min(100, 430 / most); const s = Math.min(1, pitch / 74, vp / 92);
  const order = M.rids.filter((r) => r !== F.rid).sort((a, b) => key(a) - key(b)); const when = {}; order.forEach((r, i) => { when[r] = 5.86 + (2.6 * i) / Math.max(1, order.length - 1); }); // best schedules land last
  const out = []; recs.forEach((v, i) => {
    const x = x0 + pitch * i; const c = clone(cols[0]); c.b = [x, c.b[1], w, c.b[3]]; if (c.a) shift(c, 0.08 * i); out.push(c); const r0 = M.rids.find((r) => key(r) === v); const r = clone(i === n - 1 ? hot : plain); setText(r, rec(U[r0]), { max: w - 2 }); r.b[0] = x + w / 2 - r.b[2] / 2; if (r.a) shift(r, 0.08 * (i - (i === n - 1 ? rs.length - 1 : 0))); out.push(r);
    const here = M.rids.filter((q) => key(q) === v).sort((a, b) => (b === F.rid) - (a === F.rid) || (when[a] || 0) - (when[b] || 0));
    here.forEach((q, j) => { const t = clone(q === F.rid ? me : other); t.n = `Team ${q}`; const cy = 525 - vp * j - (1 - s) * -8; delete t.b; t.x = [s, 0, 0, s, x + w / 2 - 100 * s, cy - 92 * s, 200, 200]; if (t.a && q !== F.rid) { const t0 = t.a.OPACITY.filter((k) => k[1] === 0).pop()[0]; shift(t, when[q] - 0.06 - t0); } setTeamPic(t.k[0], q, F); setText(t.k[1], q === F.rid ? 'YOU' : F.st(q), { max: 66 }); out.push(t); });
  });
  const at = host.k.indexOf(cols[0]); const old = new Set([...cols, ...rs, ...teams]); host.k = host.k.filter((k) => !old.has(k)); host.k.splice(at, 0, ...out);
  const b = maxBy(M.rids, key), l = minBy(M.rids, key); S.in('Joke', (J) => { J.text('Text', key(b) === key(F.rid) ? `Best case: ${rec(U[b])}. You had it.` : `Best case: ${rec(U[b])}.`, { max: 326 }); J.text('Fact', U[l].W <= 4 ? 'WORST CASE: LET’S NOT TALK ABOUT IT' : `WORST CASE: ${rec(U[l])}`); });
  S.text('Prompt', F.in ? 'Whose schedule would\nhave wrecked you?' : 'Whose schedule would\nhave saved you?');
} };

// ------------------------------------------------------------------ luck
const mood = (F) => (F.T.luck >= 0.75 ? 'lucky' : F.T.luck <= -0.75 ? 'un' : 'no');
const ball = (S, F) => S.in('Answer', (A) => A.text('Text', { lucky: 'YEP', un: 'OUCH', no: 'NOPE' }[mood(F)], { max: 72 }));
/** The schedule chart turns into a game of pool: the teams roll into a rack with yours in the 8-ball's
 *  place, the cue ball breaks it, and yours grows into the magic 8-ball. */
function poolBreak(S) {
  const old = S.root.k.find((n) => /^11\.2 /.test(n.n)), eight = S.one('8-ball'); if (!old || !eight?.a?.SCALE_X) return;
  const teams = []; let host = null; walk(old, (n) => { const t = (n.k || []).filter((k) => /^Team \d+$/.test(k.n)); if (t.length) { teams.push(...t); host = n; } return true; }); if (!host || teams.length < 3) return;
  const D = 40, HIT = 1, C = [195, 250]; const out = (t0, t1) => [[0, 1, 0], [t0, 1, 0], [t1, 0, 0]];
  for (const n of host.k) { if (teams.includes(n)) delete n.a; else n.a = { OPACITY: out(0.08, 0.34), ...(n.n === 'Joke' ? { TRANSLATION_Y: [[0, 0, 0], [0.05, 0, 0], [0.4, 120, 1]] } : {}) }; }
  const mine = teams.find((t) => t.k.some((k) => k.T?.s === 'YOU')) || teams[0]; const rows = teams.length <= 10 ? 4 : teams.length <= 15 ? 5 : 7;
  const spots = []; for (let r = 0; r < rows; r++) for (let i = 0; i <= r; i++) spots.push([C[0] + (i - r / 2) * (D + 1), C[1] + (2 - r) * (D + 1) * 0.866]);
  const far = ([x, y]) => Math.hypot(x - C[0], y - C[1]); const apex = spots[0]; spots.sort((a, b) => far(a) - far(b)); const others = teams.filter((t) => t !== mine);
  const balls = [mine, ...others].slice(0, spots.length).map((t, i) => {
    const pic = t.k.find((k) => k.n === 'Team picture') || t.k[0]; const m = t.x || [1, 0, 0, 1, t.b[0], t.b[1]]; const from = [m[4] + m[0] * (pic.b[0] + pic.b[2] / 2), m[5] + m[0] * (pic.b[1] + pic.b[3] / 2)]; const [x, y] = spots[i]; const z = (pic.b[2] * m[0]) / D; const t0 = 0.08 + 0.018 * i, t1 = t0 + 0.5;
    const n = { ...clone(pic), n: 'Ball', b: [x - D / 2, y - D / 2, D, D] }; const X = [[0, from[0] - x, 0], [t0, from[0] - x, 0], [t1, 0, 3]], Y = [[0, from[1] - y, 0], [t0, from[1] - y, 0], [t1, 0, 1]], R = [[0, 0, 0], [t0, 0, 0], [t1, from[0] > x ? -360 : 360, 3]]; const Z = [[0, z, 0], [t0, z, 0], [t1, 1, 3]];
    if (i) { const dx = x - apex[0], dy = y - apex[1] - D; const L = Math.hypot(dx, dy) || 1; const v = 620 + ((i * 97) % 5) * 60, t2 = HIT + 0.6 + ((i * 53) % 4) * 0.06; const side = dx === 0 ? (i % 2 ? 0.35 : -0.35) : 0; X.push([HIT, 0, 0], [t2, (dx / L + side) * v * 1.25, 2]); Y.push([HIT, 0, 0], [t2, (dy / L) * v, 2]); R.push([HIT, R[2][1], 0], [t2, R[2][1] + (dx < 0 ? -540 : 540), 2]); }
    n.a = { TRANSLATION_X: X, TRANSLATION_Y: Y, ROTATION: R, SCALE_X: Z, SCALE_Y: Z.map((q) => [...q]), OPACITY: i ? out(HIT + 0.7, HIT + 0.8) : out(HIT + 0.02, HIT + 0.14) };
    t.k = t.k.filter((k) => k !== pic); for (const k of t.k) k.a = { OPACITY: out(0, 0.15) }; return n;
  });
  const stop = apex[1] + D; const cue = { n: 'Cue ball', t: 'ELLIPSE', b: [C[0] - D / 2, stop - D / 2, D, D], f: ['$paper'], a: { TRANSLATION_Y: [[0, 560, 0], [0.7, 560, 0], [HIT, 0, 1], [HIT + 0.45, 560, 1]], OPACITY: out(HIT + 0.45, HIT + 0.5) } };
  const at = S.root.k.findIndex((n) => n.n === 'Yellow') + 1; S.root.k.splice(at, 0, { n: 'Break', t: 'FRAME', b: [0, 0, 390, 844], f: [], k: [cue, ...balls.slice(1), balls[0]] });
  eight.a.OPACITY = [[0, 0, 0], [HIT, 0, 0], [HIT + 0.02, 1, 0]]; for (const k of ['SCALE_X', 'SCALE_Y']) eight.a[k] = [[0, D / 290, 0], [HIT, D / 290, 0], ...eight.a[k].filter((q) => q[0] > 1.3)];
}

const LUCKY = { id: '11.3', bind(S, F) {
  poolBreak(S);
  const { T } = F; const m = mood(F); ball(S, F); S.text('Answer text', { lucky: T.luck >= 1.75 ? 'Very.' : 'A little', un: 'The opposite', no: 'Not really' }[m], { max: 346 });
  S.text('Fact', `YOU WON ${pl(T.h2hW, F.M.medianGames ? 'MATCHUP' : 'GAME').toUpperCase()}. YOU DESERVED ${f1(T.xW)}.`);
  S.in('Joke', (J) => J.text('Text', { lucky: 'Don’t tell the group chat.\nThey already know.', un: 'You have our full permission\nto complain.', no: F.in ? 'You earned every bit of it.\nAnnoying, isn’t it?' : 'So you can’t blame luck.\nSorry.' }[m], { max: 322 }));
} };

// ------------------------------------------------------------------ perfect universe
const mv = (F) => (F._mv = F._mv || F.C.multiverse(F.rid));
const PERFECT = { id: '11.4', when: (F) => !!mv(F).perfect, bind(S, F) {
  const p = mv(F).perfect, r = mv(F).real; S.text('Answer', rec(p), { max: 350 });
  S.in('Joke', (J) => J.text('Text', rec(p) === rec(r) ? 'Same as this one. Huh.' : `In this universe: ${rec(r)}.`)); const g = r.W + r.L; spins(S, /^Spin \d+$/, [6, 3, 7, 11, 5, 8, 12, 10, 9, 4].filter((w) => w < g).map((w) => `${w}–${g - w}`), rec(p));
}, extra(S, F) { for (const b of S.all('8-ball')) S.in(b, (B) => ball(B, F)); } };

// ------------------------------------------------------------------ what if you...
function roads(F) {
  if (F._roads) return F._roads; const { M } = F; const seen = new Set(); const out = [];
  for (const s of [...mv(F).allScenarios].filter((x) => x.winDelta || x.playoffFlip).sort((a, b) => b.playoffFlip - a.playoffFlip || Math.abs(b.winDelta) - Math.abs(a.winDelta) || b.winDelta - a.winDelta)) {
    let pid = s.pid, text; const first2 = (p) => { const f = M.name(p).split(' ')[0], l = F.last(p); return l.length > 11 && f.length < l.length ? f : l; };
    if (s.kind === 'drop') text = `…never cut ${first2(pid)}?`; else if (s.kind === 'waiver') text = s.rival != null ? `…beat ${F.st(s.rival)} to ${first2(pid)}?` : `…won the ${first2(pid)} claim?`;
    else if (s.kind === 'trade') { const d = s.detail; pid = maxBy(d.gave, (p) => M.seasonPts(p, d.week)); text = `…never traded ${first2(pid)}?`; } else { const a = s.changes[0].add[0]; pid = a; text = `…started ${first2(a)} in week ${s.w}?`; }
    if (!pid || seen.has(text)) continue; seen.add(text); out.push({ pid, text, out: s.out, d: s.winDelta, flip: s.playoffFlip, weeks: s.weeks || [] });
  } return (F._roads = out);
}
const WHATIF = { id: '11.5', when: (F) => roads(F).length > 0, bind(S, F) {
  const r = roads(F).slice(0, 4); const n = r.length; S.all(/^Timeline \d$/).forEach((t, i) => { const x = r[i]; if (!x) { S.drop(t); return; } S.in(t, (C) => { C.text('Text', x.text, { max: 222 }); C.text('Record', rec(x.out), { max: 116 }); C.in('Win', (W) => W.text('Text', x.d ? `${x.d > 0 ? '+' : '−'}${pl(Math.abs(x.d), 'WIN')}` : x.out.playoffs ? 'YOU’RE IN' : 'YOU’RE OUT', { max: 84 }));
    const win = C.one('Win'), card = C.parent(win), line = card?.k.find((k) => k.n === 'Text' && k.T);
    if (line && x.weeks.length) { // which week it turns on
      const wk = clone(line); wk.n = 'Week'; wk.T = { ...wk.T, h: 'C', g: wk.T.g.map((g) => g.map((v, q) => (q === 2 ? 11 : v))) }; wk.b = [win.b[0] + 2, 85, win.b[2] - 4, 13]; win.b = [win.b[0], 46, win.b[2], win.b[3]];
      setText(wk, x.weeks.length > 3 ? `${x.weeks.length} WEEKS FLIP` : `WEEK${x.weeks.length > 1 ? 'S' : ''} ${x.weeks.join(', ')}`, { max: win.b[2] }); wk.b[0] = win.b[0] + (win.b[2] - wk.b[2]) / 2; if (win.a?.OPACITY) wk.a = { OPACITY: win.a.OPACITY.map((q) => [...q]) }; card.k.push(wk);
    }
    for (const p of C.all(/^Photo/)) setPhoto(p, x.pid, F); }); });
  const tr = S.one('Track'); if (tr && n < 4) { const h = 124 * n + 10; const q = h / tr.b[3]; tr.b = [...tr.b]; tr.b[3] = h; if (tr.a?.TRANSLATION_Y) tr.a.TRANSLATION_Y = tr.a.TRANSLATION_Y.map(([t, v, e]) => [t, v * q, e]); }
  const j = S.all('Joke').find((x) => x.T); const same = r.every((x) => rec(x.out) === rec(r[0].out)); const top = maxBy(r, (x) => x.out.W); if (j) { S.text(j, n === 1 ? 'One small change. One big if.' : same ? `Every road leads to ${rec(r[0].out)}.` : `Best one gets you to ${rec(top.out)}.`); if (n < 4) j.b[1] = Math.min(j.b[1], 164 + 124 * n + 30); }
} };

// ------------------------------------------------------------------ one move
const ONEMOVE = { id: '11.6', bind(S, F) {
  const r = roads(F); const inn = mv(F).real.playoffs; const flip = r.find((x) => x.flip); const what = (t) => up(t.replace(/^…/, '').replace(/\?$/, '')); const soon = !F.regDone;
  S.text('Title', inn ? 'Could one move have\ncost you the playoffs?' : 'Could one move have\nsaved you?'); S.text('Answer', flip ? 'Yep.' : 'Nope.');
  if (inn) S.text('Fact', flip ? `IF YOU’D ${what(flip.text)},\nYOU WOULD HAVE MISSED THEM.` : soon ? 'YOU’D BE IN A PLAYOFF SPOT\nNO MATTER WHAT.' : 'YOU WERE GETTING IN\nNO MATTER WHAT.', { max: 346 });
  else { const all = r.slice(0, 4); const same = all.length > 1 && all.every((x) => rec(x.out) === rec(all[0].out)); S.text('Fact', flip ? `IF YOU’D ${what(flip.text)},\nYOU’D HAVE MADE THE PLAYOFFS.` : same ? `EVERY ONE OF THOSE ENDS ${rec(all[0].out)}.\nYOU STILL MISS THE PLAYOFFS.` : `NO SINGLE MOVE GETS YOU THERE.\n${soon ? 'YET.' : 'WE CHECKED.'}`, { max: 346 }); }
  S.text('Joke', inn ? (flip ? 'Some moves are best left alone.' : 'Hard to mess that up.') : flip ? 'Sorry. You had to know.' : 'It took a full team effort.');
} };
void follow; void fade; void word;

export default [DISTANCE, STRONG, FAN, UNFAIR, NOMAD, LEAGUE, CASE, TROPHY, EVERYONE, SCHED, LUCKY, PERFECT, WHATIF, ONEMOVE];
