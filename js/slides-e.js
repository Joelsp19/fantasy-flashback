// Slide fills, part 5: Play of the Year, Your People, Your Fantasy DNA and the share slides.
import { clone, walk, shift, setTeamPic, barWidth, line, along, word, ord, pl, f1, f0, signed, rec, up, setText } from './bindkit.js';
import { maxBy, minBy } from './model.js';
import { face, spins, first } from './slides-c.js';
import { nflName } from './slides-d.js';
import { planPlay, SNAP } from './play.js';

// ------------------------------------------------------------------ play of the year
const DOWN = ['', '1st', '2nd', '3rd', '4th'];
const situation = (p) => (p.down ? `${DOWN[p.down]} & ${p.togo >= p.yl ? 'goal' : p.togo}` : 'One play');
const VERB = { C: ['CATCH', 'Who caught it?'], P: ['THROW', 'Who threw it?'], R: ['RUN', 'Who ran it?'], K: ['KICK', 'Who kicked it?'] };
const half = (p) => (p.qtr === 2 ? 'left in the half' : p.qtr === 4 ? 'left in the game' : p.qtr > 4 ? 'left in overtime' : `left in the ${ord(p.qtr)}`);
const PLAY = { id: '12.1', when: (F) => !!F.play, bind(S, F) {
  const p = F.play; const opp = nflName(p.opp)[1]; face(S, p.pid, F); S.text('Name', F.two(p.pid), { max: 342 }); S.text('Points', `${f1(p.pts)} POINTS ON ONE ${VERB[p.kind][0]}`);
  const facts = [[`WEEK ${p.w}`, `${p.home ? 'vs.' : 'at'} the ${opp}`], p.kind === 'K' ? [`${p.yds} YARDS`, 'and it’s good'] : [up(situation(p)), p.down === 4 ? 'do or die' : p.down === 3 ? 'money down' : p.down === 2 ? 'nothing special' : 'just getting started'], [p.time, half(p)],
    p.my === p.their ? [`TIED ${p.my}–${p.their}`, 'nobody blinking'] : p.my < p.their ? [`DOWN ${p.their}–${p.my}`, p.their - p.my > 8 ? 'nothing working' : 'needing something'] : [`UP ${p.my}–${p.their}`, p.my - p.their > 8 ? 'just piling on' : 'and wanting more']];
  facts.forEach(([a, b], i) => S.in(`Fact ${i + 1}`, (C) => { C.text('Big', a, { max: 150 }); C.text('Small', b, { max: 150 }); })); S.text('Prompt', `One snap. ${f1(p.pts)} points.\n${VERB[p.kind][1]}`);
}, extra(S, F) { if (F.play) S.photo(/^Photo/, F.play.pid); } };

const ROUTE = { 'GO': 'go route', 'HITCH/CURL': 'hitch', 'QUICK OUT': 'quick out', 'DEEP OUT': 'deep out', 'IN/DIG': 'dig', 'SHALLOW CROSS/DRAG': 'drag route', 'SLANT': 'slant', 'POST': 'post', 'CORNER': 'corner route', 'WHEEL': 'wheel route', 'SCREEN': 'screen', 'SWING': 'swing pass', 'TEXAS/ANGLE': 'angle route' };
const SHOW = { id: '12.2', when: (F) => !!F.play, bind(S, F) {
  const p = F.play; const kick = p.kind === 'K', run = p.kind === 'R', pass = !kick && !run; const last = F.last(p.pid); const deep = pass && p.air >= 20; const sit = situation(p);
  S.text('Title', kick ? `From ${p.yds}? Sure.` : run ? (p.yds >= 40 ? 'One crease. Gone.' : 'Straight to work.') : deep ? `${sit}? Go deep.` : p.yac > p.air + 5 ? 'Short throw. Long run.' : `${sit}? No problem.`, { max: 350 });
  const FN = S.one('Field'); if (!FN) return; const find = (re) => FN.k.find((k) => re.test(k.n)); const star0 = find(/^Off 14$/), off0 = find(/^Off 60$/), def0 = find(/^Def 91$/); const anim = !!(star0?.a?.SCALE_X && off0?.a?.TRANSLATION_Y && def0?.a?.TRANSLATION_Y);
  const s = Math.min(12, 379 / Math.max(p.yl, 1)), G = 73; const Y = (yd) => G + s * yd; const los = Y(p.yl); // yd = yards to the goal line
  // the field
  const yl = find(/^Yard line$/), yn = find(/^Yard no$/), hs = find(/^Hash$/), ezt = find(/^End zone text$/), sc = find(/^Scrimmage$/), fd = find(/^First down$/); const field = [];
  for (let y = 0; Y(y) < 544; y++) {
    if (y > 100) { field.push({ ...clone(yl), n: 'Yard line', b: [0, Y(100), 390, 560 - Y(100)], f: ['$accent'], o: 1 }); break; } // their own end zone
    const py = Y(y); if (y % 5 === 0) field.push({ ...clone(yl), b: [0, py - 1, 390, y % 10 ? 1.5 : 3], o: y % 10 ? 0.22 : 0.45 }); else if (y) for (const x of [165, 219]) field.push({ ...clone(hs), b: [x, py, 6, 1] });
    if (y && y < 100 && y % 10 === 0) for (const x of [26, 364]) { const n = clone(yn); setText(n, y > 50 ? 100 - y : y, { max: 40 }); n.b[0] = x - n.b[2] / 2; n.b[1] = py - n.b[3] / 2; field.push(n); }
  }
  setText(ezt, up(nflName(p.opp)[1]), { max: 330 }); const ez = find(/^End zone$/); if (!p.td) delete ez.a; sc.b[1] = los - 1.5; const keepFd = !kick && p.down && p.togo < p.yl; if (keepFd) fd.b[1] = Y(p.yl - p.togo) - 1.5;
  const endY = p.td ? 38 : Math.max(Y(0) + 8, los - s * p.yds); const plan = planPlay(p, { los, s, endY, pos: F.M.pos(p.pid) }); const { men, T: at, B, D } = plan;
  const isStar = (m) => (p.kind === 'P' ? m === plan.passer : m === plan.hit); const ball0 = [plan.cx, plan.passer.y]; const kickEnd = [195 + (Number(p.no) % 2 ? 10 : -12), 16]; const cx = pass ? B[0] : 0, cy = pass ? B[1] : 0;
  // everything after the play waits until it is over
  const late = at.done - 8.9; const hold = 11.4 + late;
  if (anim) {
    const seen = new Set(); walk(S.root, (n) => { if (S.skip.has(n)) return false; for (const k in n.a || {}) if (!seen.has(n.a[k])) { n.a[k] = n.a[k].map(([t, v, e]) => [t >= 8.85 ? t + late : t, v, e]); seen.add(n.a[k]); } return true; });
    const wait = (re, from, to) => { const n = find(re); if (n) shift(n, to - from); }; wait(/^Catch$/, 6.66, at.catch - 0.04); wait(/^Air tag$/, 6.8, run ? at.catch : at.catch + 0.1); wait(/^Run tag$/, 8.3, (at.go + at.end) / 2); S.root.dur = 13.8 + late;
  }
  const discs = men.map((m, i) => {
    const st = isStar(m); const n = clone(st ? star0 : m.off ? off0 : def0); n.n = `${m.off ? 'Off' : 'Def'} ${m.no}`; n.b = [m.x - 11, m.y - 11, 22, 22]; const t = n.k.find((k) => k.n === 'No'); setText(t, m.no, { max: 20 }); t.b[0] = 11 - t.b[2] / 2;
    if (!anim) return n;
    if (!st) { const d = (i % 11) * 0.04; for (const k of ['OPACITY', 'SCALE_X', 'SCALE_Y']) n.a[k] = n.a[k].map(([a, v, e]) => [a > 1 && a < 4 ? a + d : a, v, e]); }
    const K = plan.keys.get(m) || [[SNAP, m.x, m.y]]; const fin = K[K.length - 1]; const track = (j, c) => [[0, 0, 0], ...K.map((q) => [q[0], q[j] - c, q[3] ?? 0]), [hold, fin[j] - c, 0], [hold + 0.01, 0, 0]]; n.a.TRANSLATION_X = track(1, m.x); n.a.TRANSLATION_Y = track(2, m.y); return n;
  });
  // the photo from the slide before lands on the spot where this player lines up, and becomes the number
  const pic = anim && S.root.k.find((n) => /^Photo · /.test(n.n)), me = men.find(isStar);
  if (pic?.a?.TRANSLATION_X && me) for (const [k, v] of [['TRANSLATION_X', me.x + FN.b[0] - pic.b[0] - pic.b[2] / 2], ['TRANSLATION_Y', me.y + FN.b[1] - pic.b[1] - pic.b[3] / 2]]) pic.a[k] = pic.a[k].map(([t, x, e], i, a) => [t, i === a.length - 1 ? v : x, e]);
  // dotted route, dashed throw
  const R = find(/^Route$/), T = find(/^Throw$/); const dot = R.k[0], dash = T.k[0]; const lit = (n, t) => { if (anim) n.a = { OPACITY: [[0, 0, 0], [t - 0.03, 0, 0], [t, 1, 0]] }; else delete n.a; return n; };
  const trail = (pts, t0, t1) => { const f = along(pts); const c = Math.floor(f.len / 11); return Array.from({ length: c }, (_, i) => { const q = f((i + 0.5) / Math.max(1, c)); return lit({ ...clone(dot), b: [q.x - 2.75, q.y - 2.75, 5.5, 5.5] }, t0 + ((t1 - t0) * i) / Math.max(1, c)); }); };
  R.k = kick ? [] : run ? trail(plan.lane, SNAP, at.end) : [...trail(plan.R, SNAP, at.catch), ...trail(plan.after, at.go, at.end)];
  const q0 = plan.at(plan.passer, at.throw); const from = pass ? [q0[0], q0[1] - 2] : ball0, to = pass ? B : kickEnd; const bend = [(from[0] + to[0]) / 2 + (to[0] < from[0] ? 1 : -1) * Math.min(18, Math.abs(from[0] - to[0]) * 0.2), (from[1] + to[1]) / 2]; const arc = (u) => [(1 - u) ** 2 * from[0] + 2 * u * (1 - u) * bend[0] + u * u * to[0], (1 - u) ** 2 * from[1] + 2 * u * (1 - u) * bend[1] + u * u * to[1]];
  const far = Math.hypot(from[0] - to[0], from[1] - to[1]); const nd = Math.max(3, Math.round(far / 11.5)); T.k = run ? [] : Array.from({ length: nd }, (_, i) => { const u = (i + 0.5) / nd; const [x, y] = arc(u); return lit({ ...clone(dash), b: [x - 2, y - 2, 4, 4] }, at.throw + (at.catch - at.throw) * u); });
  const cat = find(/^Catch$/); if (cat) cat.b = [to[0] - 30, to[1] - 30, 60, 60];
  // the ball
  const fb = find(/^Football$/); if (fb) fb.b = [ball0[0] - 100, ball0[1] - 100, 200, 200];
  if (anim && fb?.a) {
    const K = [[SNAP, plan.cx, los + 8], [SNAP + (p.x.q === 'U' ? 0.12 : 0.28), ball0[0], ball0[1] + (kick ? -4 : 2), 2]]; const sK = [[0, 0.2, 0]]; const carry = (m, a, b, dx) => { for (let t = a; t <= b + 0.001; t += 0.12) { const [x, y] = plan.at(m, t); K.push([t, x + dx, y]); } };
    if (run) { const t0 = plan.hit === plan.passer ? SNAP + 0.4 : SNAP + Math.min(0.75, (at.end - SNAP) * 0.3); if (plan.hit !== plan.passer) carry(plan.passer, SNAP + 0.4, t0 - 0.1, 3); carry(plan.hit, t0, at.end, 9); }
    else {
      if (pass) carry(plan.passer, SNAP + 0.4, at.throw - 0.05, 5); sK.push([at.throw, 0.2, 0]);
      for (let i = 0; i <= 16; i++) { const u = i / 16; const t = at.throw + (at.catch - at.throw) * u; K.push([t, ...arc(u)]); if (i) sK.push([t, 0.2 + 0.22 * Math.sin(Math.PI * u) * Math.min(1, far / 180), 0]); }
      if (pass) { K.push([at.go, B[0] + 3, B[1]]); carry(plan.hit, at.go + 0.1, at.end, 8); }
    }
    if (run) fb.a.ROTATION = [[0, 65, 0]]; else fb.a.ROTATION = [[0, 65, 0], [at.throw, 65, 0], [at.catch, 65 + 360 * Math.max(1, Math.round((at.catch - at.throw) * 1.6)), 0]];
    fb.a.SCALE_X = sK; fb.a.SCALE_Y = sK.map((q) => [...q]); fb.a.TRANSLATION_X = K.map(([t, x, , e]) => [t, x - ball0[0], e ?? 0]); fb.a.TRANSLATION_Y = K.map(([t, , y, e]) => [t, y - ball0[1], e ?? 0]);
    if (fb.a.OPACITY) fb.a.OPACITY = [[0, 0, 0], [SNAP, 0, 0], [SNAP + 0.05, 1, 0], [9.5 + late, 1, 0], [9.6 + late, 0, 0]];
  }
  // labels beside the route
  const air = find(/^Air tag$/), rt = find(/^Run tag$/); const tagX = (x) => (x < 195 ? 244 : 14); const lim = (y) => Math.max(80, Math.min(Math.max(84, los - 66), y)); const showAir = run || (pass && p.air >= 3), showRun = pass && p.yac >= 4;
  const label = (n, a, b) => S.in(n, (C) => { C.text('Big', a, { max: 118 }); C.text('Small', b, { max: 118 }); });
  if (run) { label(air, `${p.yds} YARDS`, p.td ? 'ALL THE WAY' : 'ON THE GROUND'); air.b = [tagX(plan.lane[plan.lane.length >> 1][0]), lim((los + endY) / 2 - 25), 132, 50]; } else { label(air, `${p.air} YARDS`, 'IN THE AIR'); air.b = [tagX(cx), lim(cy + 31), 132, 50]; }
  label(rt, showAir ? `${p.yac} MORE` : `${p.yac} YARDS`, p.td ? 'TO THE HOUSE' : 'AFTER THE CATCH'); rt.b = [tagX(cx), lim((cy + endY) / 2 - 18), 132, 50]; if (showAir && showRun && air.b[1] - rt.b[1] < 58) { rt.b[1] = Math.max(80, air.b[1] - 58); if (air.b[1] - rt.b[1] < 58) air.b[1] = rt.b[1] + 58; }
  // keep the labels off the players
  const ends = discs.filter((n) => /^Def|^Off/.test(n.n)).map((n, i) => [men[i].x, men[i].y]); for (const t of [air, rt]) { const hits = (x, y) => ends.filter(([a, b]) => a > x - 9 && a < x + 141 && b > y - 9 && b < y + 59).length; const other = t === air ? rt : air; let best = null; for (let y = 80; y <= Math.max(84, los - 66); y += 4) { if (showAir && showRun && Math.abs(y - other.b[1]) < 58) continue; const c = hits(t.b[0], y) * 60 + Math.abs(y - t.b[1]); if (!best || c < best[0]) best = [c, y]; } if (best) t.b[1] = best[1]; }
  const td = find(/^Touchdown$/); if (td) { setText(td, kick ? 'IT’S\nGOOD!' : p.td ? 'TOUCH-\nDOWN!' : 'BIG\nPLAY!', { max: 370 }); }
  const gone = new Set([...FN.k.filter((k) => /^(Yard line|Yard no|Hash|Off \d|Def \d)/.test(k.n)), ...(keepFd ? [] : [fd]), ...(pass ? [] : [cat]), ...(showAir ? [] : [air]), ...(showRun ? [] : [rt])]); const rest = FN.k.filter((k) => !gone.has(k)); const mark = rest.indexOf(sc); const starN = discs.filter((_, i) => isStar(men[i])), others = discs.filter((_, i) => !isStar(men[i])); const fi = fb ? rest.indexOf(fb) : rest.length - 1;
  FN.k = [...rest.slice(0, mark), ...field, ...rest.slice(mark, fi), ...others, rest[fi], ...starN, ...rest.slice(fi + 1)];
  // the score, one part at a time
  S.in('Score', (C) => { C.text('Points', `+${f1(p.pts)}`, { max: 180 }); const a = C.all('Part'), b = C.all('Value'); let parts = p.parts; if (parts.length > 4) parts = [...parts.slice(0, 3), ['Bonuses', parts.slice(3).reduce((x, y) => x + y[1], 0)]]; a.forEach((n, i) => { const x = parts[i]; if (!x) { C.drop(n, b[i]); return; } C.text(n, x[0], { max: 112 }); C.text(b[i], f1(x[1])); }); C.text('Note', `${kick ? 'Distance, score and clock are real. Player spots are estimated.' : !p.x.h ? 'Drawn from play-by-play data. Lineups and spots are estimated.' : run ? `Hash, lane and yards are real. ${plan.real ? 'Exact spots' : 'Lineups and spots'} are estimated.` : plan.known ? `Route, ${plan.real ? 'lineups, ' : ''}coverage and time to throw are real. Spots are estimated.` : 'Hash, depth and yards are real. Route and lineups are estimated.'}\n${p.x.h || p.x.rt ? 'FTN Data via nflverse' : 'Data: nflverse'}`); });
  const clock = () => { const [m, sec] = String(p.time).split(':').map(Number); return m === 0 ? `${sec} seconds left.` : `${p.time} left in the ${p.qtr > 4 ? 'extra period' : p.qtr === 2 ? 'half' : p.qtr === 4 ? 'game' : ord(p.qtr)}.`; };
  const score = p.my === p.their ? `Tied at ${p.my}.` : p.my < p.their ? `Down ${p.their}–${p.my}.` : `Up ${p.my}–${p.their}.`; const cv = /COVER_(\d)/.exec(p.cover || ''); const odds = p.cp == null ? '' : p.cp > 0.28 && p.cp < 0.38 ? 'A one-in-three catch.' : p.cp > 0.45 && p.cp < 0.55 ? 'A coin flip.' : `${/^(8|11$|18$)/.test(Math.round(p.cp * 100)) ? 'An' : 'A'} ${Math.round(p.cp * 100)}% catch.`;
  const x = p.x; const qbName = p.kind === 'P' ? last : p.mate; const shell = x.mz ? `${x.mz === 'M' ? 'Man' : 'Zone'} coverage${cv ? `, Cover ${cv[1]}` : ''}.` : cv ? `Cover ${cv[1]}.` : ''; const rush = x.nr >= 6 ? `${word(x.nr)} rushers coming.` : ''; const few = (...a) => a.filter(Boolean).slice(0, 2).join(' ');
  const stop = p.td ? '' : plan.tackler && x.tk?.[0] ? (x.ob ? `${x.tk[0]} pushes the runner out.` : `${x.tk[0]} makes the stop.`) : x.ob ? 'Out of bounds.' : ''; const route = x.rt && ROUTE[x.rt]; const lane = { guard: 'up the gut', tackle: 'off tackle', end: 'around the end' }[x.g] || 'up the middle'; const way = p.side < 0 ? ' left' : p.side > 0 ? ' right' : '';
  const cap = [[kick ? `${p.yds} yards out` : sit, `${clock()} ${score}`],
    run ? [plan.hit === plan.passer ? `${last} keeps it…` : `${last} takes it…`, `${up(lane[0])}${lane.slice(1)}${x.g ? `,${way}` : ''}.`] : kick ? ['The kick is up…', 'Nobody breathes.'] : [x.sc ? 'Setting up the screen…' : x.pa ? 'Play fake…' : x.oop ? `${qbName} on the move…` : `${qbName} drops back…`, few(rush, shell, x.tt ? `${f1(x.tt)} seconds to throw.` : '', x.mo ? 'Motion before the snap.' : '') || 'Everyone holds their breath.'],
    run ? ['Through the line!', p.yds >= 30 ? (p.td ? 'Nobody’s catching that.' : 'Nothing but grass ahead.') : 'Keep the legs moving.'] : kick ? ['It’s good!', 'Right down the middle.'] : [x.ct ? 'Caught in traffic!' : 'Caught!', few(route ? (p.air >= 3 ? `${p.air} yards out on a ${route}.` : `Off a ${route}.`) : p.air >= 3 ? `${p.air} yards downfield.` : 'Now run.', odds)],
    kick ? ['Put it up there.', 'Kickers are people too.'] : run ? [p.td ? 'Gone.' : 'Down at last.', few(`${p.yds} yards on one carry.`, stop)] : p.yac >= 4 ? [p.td ? 'Gone.' : 'Still going…', p.td ? `${p.yac} more to the end zone.` : few(`${p.yac} more after the catch.`, stop)] : p.td ? ['In the end zone.', 'No running required.'] : ['Down at last.', stop || `${p.yds} yards later.`]];
  if (anim) { const mid = at.catch + (at.done - at.catch) * 0.5; [null, [SNAP + 0.1, at.catch - 0.1], [at.catch, mid - 0.06], [mid + 0.06, at.done]].forEach((w, i) => { const c = w && S.all('Caption')[i]; if (c) c.a = { OPACITY: [[0, 0, 0], [w[0], 0, 0], [w[0] + 0.12, 1, 0], [w[1], 1, 0], [w[1] + 0.1, 0, 0]], TRANSLATION_Y: [[0, 24, 0], [w[0], 24, 0], [w[0] + 0.25, 0, 2]] }; }); }
  S.all('Caption').forEach((c, i) => S.in(c, (C) => { C.text('Big', cap[i][0], { max: 350 }); C.text('Small', cap[i][1], { max: 350 }); }));
} };

/** A video search for the real play. */
export function playVideo(F) {
  const p = F.play; const other = p.kind === 'C' ? p.mate : p.kind === 'P' ? `to ${p.mate}` : ''; const what = p.kind === 'K' ? `${p.yds} yard field goal` : `${p.yds} yard ${p.td ? 'touchdown' : p.kind === 'R' ? 'run' : 'catch'}`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent([F.M.name(p.pid), other, what, 'vs', nflName(p.opp)[1], 'week', p.w, F.M.season, 'highlights'].filter(Boolean).join(' '))}`;
}

// ------------------------------------------------------------------ the league as a web
const WEB = { id: '13.1', bind(S, F) {
  const { M, C } = F; const so = C.social; const rest = M.rids.filter((r) => r !== F.rid); const ring = [F.rid, ...rest.slice().sort(() => 0)]; const n = ring.length; const R = 146; const P = {}; ring.forEach((r, i) => { const a = (2 * Math.PI * i) / n; P[r] = [195 + R * Math.sin(a), 300 - R * Math.cos(a)]; });
  const fights = {}; for (const [k, c] of Object.entries(so.waiverEdges)) { const [a, b] = k.split('>').map(Number); const id = a < b ? `${a}-${b}` : `${b}-${a}`; fights[id] = (fights[id] || 0) + c; } const W = S.one('Web'); if (!W) return; const anim = S.all(/^Team \d+$/).some((t) => t.a);
  const pair = (id) => id.split('-').map(Number); const lit = (n2, t, o = 1) => { if (anim) n2.a = { OPACITY: [[0, 0, 0], [t, 0, 0], [t + 0.15, o, 0]] }; return n2; };
  const ol = W.k.find((k) => k.n === 'Other links'), yl = W.k.find((k) => k.n === 'Your links'); const oth = [...new Set([...Object.keys(fights), ...Object.keys(so.tradePairs)])].filter((id) => !pair(id).includes(F.rid));
  ol.k = oth.map((id, i) => { const [a, b] = pair(id); return lit(line('Link', ...P[a], ...P[b], Math.min(5, 1.5 + ((fights[id] || 0) + 2 * (so.tradePairs[id] || 0)) * 0.5), '$ink', { o: 0.2 }), 3.2 + (0.6 * i) / Math.max(1, oth.length), 0.2); });
  const mineF = Object.entries(fights).filter(([id]) => pair(id).includes(F.rid)).sort((a, b) => b[1] - a[1]), mineT = Object.entries(so.tradePairs).filter(([id]) => pair(id).includes(F.rid)); const other = (id) => pair(id).find((x) => x !== F.rid); const tot = mineF.length + mineT.length; const step = Math.min(0.22, 1.5 / Math.max(1, tot));
  yl.k = [...mineF.map(([id, c]) => line('Fight', ...P[F.rid], ...P[other(id)], c > 1 ? 5.2 : 3.6, '$accent')), ...mineT.map(([id]) => { const [x1, y1] = P[F.rid], [x2, y2] = P[other(id)]; const L = Math.hypot(x2 - x1, y2 - y1), ox = (-(y2 - y1) / L) * 5, oy = ((x2 - x1) / L) * 5; return line('Trade', x1 + ox, y1 + oy, x2 + ox, y2 + oy, 6, '$highlight'); })].map((l, i) => lit(l, 5.4 + step * i));
  const T = S.all(/^Team \d+$/); const me = T.find((t) => t.k[0].s?.[0] === '$accent') || T[0], ot = T.find((t) => t !== me); const host = S.parent(T[0]); const down = host === W ? 0 : W.b[1]; const sc = Math.min(1, 12 / n + 0.12);
  const made = ring.map((r, i) => { const t = clone(i ? ot : me); t.n = `Team ${r}`; const [x, y] = P[r]; t.b = [x - 100, y - 100 + down, 200, 200]; if (t.a) { const d = 0.11 * i * Math.min(1, 12 / n); const K = (v) => [[0, v, 0], [1.6 + d, v, 0], [2.05 + d, 0, 2]]; t.a = { ...t.a, OPACITY: [[0, 0, 0], [1.6 + d, 0, 0], [1.68 + d, 1, 0]], TRANSLATION_X: K(195 - x), TRANSLATION_Y: K(300 - y), SCALE_X: [[0, 0.3, 0], [1.6 + d, 0.3, 0], [2.05 + d, 1, 2]], SCALE_Y: [[0, 0.3, 0], [1.6 + d, 0.3, 0], [2.05 + d, 1, 2]] }; } setTeamPic(t.k[0], r, F); if (i && sc < 1) { const q = t.k[0]; const w = 44 * sc; q.b = [100 - w / 2, 100 - w / 2, w, w]; } S.in(t, (Q) => Q.text('Name', i ? F.st(r) : 'YOU', { max: 50 })); return t; });
  const old = new Set(T); const at = host.k.indexOf(T[0]); host.k = host.k.filter((k) => !old.has(k)); host.k.splice(at, 0, ...made);
  const won = so.fightsWon[F.rid], lost = so.fightsLost[F.rid], tr = F.T.tradeDetails.length;
  S.text('You', tot ? `You: ${pl(tr, 'trade')}. Waiver fights: ${won} won, ${lost} lost.` : 'You: no fights, no trades. Suspicious.', { max: 350 });
  const nm = (r) => (r === F.rid ? 'You' : F.tn(r)); const as = so.assassin; const roles = [[so.mainCharacter, 'MAIN CHARACTER', `${nm(so.mainCharacter)} made the most headlines`], so.mostGenerous != null && so.given[so.mostGenerous] > 20 ? [so.mostGenerous, 'SANTA CLAUS', `${nm(so.mostGenerous)} let go of ${f0(so.given[so.mostGenerous])} points`] : null, as && as.drop > 0.15 ? [as.assassin, 'PLAYOFF ASSASSIN', `${nm(as.assassin)} ${as.after <= 0.1 && !M.playoffTeams.has(as.victim) ? 'ended' : 'nearly ended'} ${as.victim === F.rid ? 'your' : `${F.st(as.victim)}${/s$/i.test(F.st(as.victim)) ? '’' : '’s'}`} season`] : null, so.butterfly ? [so.butterfly.rid, 'CHAOS AGENT', `${nm(so.butterfly.rid)} wrecked the most odds`] : null].filter(Boolean);
  S.all(/^Role \d$/).forEach((q, i) => { const x = roles[i]; if (!x) { S.drop(q); return; } S.in(q, (Q) => { setTeamPic(Q.one('Team picture'), x[0], F); Q.text('Award', x[1]); Q.text('Text', x[2], { max: 256 }); }); });
} };

// ------------------------------------------------------------------ frenemies
const FREN = { id: '13.2', when: (F) => !!F.soc.nemesis && !!F.soc.victim && F.soc.nemesis.rid !== F.soc.victim.rid && F.soc.nemesis.L >= F.soc.nemesis.W && F.soc.victim.W >= F.soc.victim.L, bind(S, F) {
  const v = F.soc.victim, n = F.soc.nemesis; [v, n].forEach((x, i) => S.in(`Rival ${i + 1}`, (C) => { setTeamPic(C.one('Team picture'), x.rid, F); const nm = F.tn(x.rid); C.text('Name', nm, { max: 160, lines: 2 }); C.text('Record', `${x.W}–${x.L}`); C.text('Points', `${signed(x.diff)} POINTS`); }));
  S.in('Joke', (J) => J.text('Text', n.L >= 2 && n.W === 0 ? `${F.st(n.rid)} lives in your head.\nRent free.` : 'Do not seat them together\nat the draft.', { max: 322 }));
} };

// ------------------------------------------------------------------ personality
const WHO = {
  'The Gambler': [() => 'SAFE PICKS BORE YOU', 'Boom or bust.\nThere is no third option.'], 'The Quant': [(m) => `FOLLOWED PROJECTIONS ${Math.round(m.quant * 100)}% OF THE TIME`, 'Feelings are for\npeople without data.'],
  'The Day Trader': [(m) => `${pl(m.trades, 'TRADE')} THIS SEASON`, 'Your trade button\nneeds a holiday.'], 'The Loyalist': [(m) => `KEPT ${Math.round(m.loyalty * 100)}% OF YOUR DRAFT PICKS`, 'You drafted them.\nYou’re stuck with them.'],
  'Stars and Scrubs': [(m) => m.star > 1 ? 'TWO PLAYERS OUTSCORED THE REST COMBINED' : `TWO PLAYERS SCORED ${Math.round(m.star * 100)}% OF YOUR POINTS`, 'Two superstars\nand a prayer.'], 'The Treasure Hunter': [(m) => `${f0(m.treasure)} POINTS FROM THE WAIVER WIRE`, 'One league’s trash…\nis your whole lineup.'],
  'The Autopilot': [(m) => `JUST ${pl(m.activity, 'ROSTER MOVE')}`, 'Set it. Forget it.\nForget the password too.'], 'The Streamer': [(m, d, F) => `${m.adapt} DIFFERENT ${F.M.slots.includes('K') ? (F.M.slots.includes('DEF') ? 'KICKERS AND DEFENSES' : 'KICKERS') : 'DEFENSES'}`, (F) => `Nothing is permanent.\nEspecially your ${F.M.slots.includes('K') ? 'kicker' : 'defense'}.`],
  'The RB Purist': [() => 'RUNNING BACKS OVER EVERYTHING', 'Zero RB?\nNever heard of it.'], 'The WR Enthusiast': [() => 'RECEIVERS OVER EVERYTHING', 'Target share is\nyour love language.'],
  'The Prospect Collector': [() => 'YOUR ROSTER CAN BARELY DRIVE', 'You’d draft a toddler\nwith good footwork.'], 'The Panic Seller': [(m) => `${pl(m.panic, 'PLAYER')} DITCHED AFTER A BAD GAME`, 'One bad week and\nthey’re gone.'],
  'The Hoarder': [(m) => `STACKED UP ON ${{ QB: 'QUARTERBACKS', RB: 'RUNNING BACKS', WR: 'RECEIVERS', TE: 'TIGHT ENDS' }[m.hoardPos] || 'DEPTH'}`, 'You might need them.\nYou won’t. But you might.'], 'The Matchup Scientist': [(m) => `${f1(m.cycling)} LINEUP CHANGES A WEEK`, 'Every week is\nan experiment.'], 'The Trade Shark': [(m) => `WON YOUR TRADES BY ${f0(m.tradeROI)} POINTS`, 'Check your pockets\nafter texting you.'],
};
const two = (s) => (s.includes(' and ') ? s.replace(' and ', ' and\n') : s.split(' ').length > 2 ? s.replace(/ (?=\S+$)/, '\n') : s.replace(' ', '\n'));
const PERSON = { id: '13.3', bind(S, F) {
  const a = F.dna.archetype.name; const w = WHO[a] || [() => '', F.dna.archetype.blurb]; S.text('Answer', two(a), { max: 346 }); first(S, 'Fact', up(w[0](F.dna.metric, F.dna, F))); S.in('Joke', (J) => J.text('Text', typeof w[1] === 'function' ? w[1](F) : w[1], { max: 322, lines: 2 }));
  spins(S, /^Spin \d+$/, ['The Gambler?', 'The Hoarder?', 'The Quant?', 'The Autopilot?', 'The Streamer?', 'The Loyalist?'], `${a}?`);
} };
const DNA = { id: '13.4', bind(S, F) {
  const v = Object.values(F.dna.dims).map((x) => Math.round(x)); S.all(/^Trait \d$/).forEach((t, i) => S.in(t, (C) => { C.text('Score', v[i]); const b = C.one('Bar'); barWidth(b, Math.max(9, 1.98 * v[i])); b.f = [v[i] === 0 ? '$accent' : '$highlight']; for (const n of C.all('Score')) for (const g of n.T.g) g[3] = v[i] === 0 ? '$accent' : '$highlight'; }));
  const z = v.filter((x) => x === 0).length, h = v.filter((x) => x === 100).length; const hi = h >= z && h; const j = S.all('Joke').find((x) => x.T);
  if (j) S.text(j, hi ? `${word(h)} perfect score${h > 1 ? 's' : ''}. Scientists are jealous.` : z ? `${word(z)} zero${z > 1 ? 's' : ''}. Scientists are concerned.` : 'Perfectly normal. Scientists are bored.', { max: 350 });
} };

// ------------------------------------------------------------------ share: the card
export const quote = (F) => {
  const q = F.posVs[0]; const b = F.mine;
  return F.champ ? '“Told you so.”' : F.chop ? (F.chop.out ? '“One bad week. ONE.”' : '“Still breathing.”') : F.in && F.over && F.T.place <= 3 ? '“So close I could taste it.”' : q?.pos === 'K' && !F.in ? '“Carried by a kicker.”' : !F.solo && F.T.luck < -0.75 ? '“It was the schedule.”' : F.T.luck > 0.75 ? '“Better lucky than good.”' : b.name === 'The Boomerang' ? '“They always come back.”' : F.in ? '“We take those.”' : F.T.leftBehind > 200 ? '“You should see my bench.”' : '“There’s always next year.”';
};
const bigPos = (F) => `${ord(F.T.place)} of ${F.M.n}`;
const CARD = { id: '13.5', bind(S, F) {
  S.text('Brand', `FANTASY FLASHBACK ${F.M.season}`); const front = S.in('Front'); front.text('Team', F.tn(F.rid), { max: 290 }); S.in('Personality', (C) => C.text('Text', F.dna.archetype.name, { max: 212 }));
  const stat = (n, l, v) => S.in(n, (C) => { if (l) C.text('Label', l); C.text('Value', v, { max: 120 }); }); stat('Stat · finish', F.over ? null : F.regDone && F.in && !F.chop ? 'PLAYOFF SEED' : 'RIGHT NOW', F.champ ? 'Champion' : bigPos(F)); stat('Stat · record', F.chop ? 'SURVIVED' : F.solo ? 'POINTS' : null, F.chop ? pl(F.chop.weeks, 'week') : F.solo ? f0(F.T.PFall) : rec(F.R)); stat('Stat · mvp', null, F.A.mvp ? F.fn(F.A.mvp.pid) : 'Nobody');
  const nm = F.soc.nemesis?.rid; stat('Stat · nemesis', null, F.chop ? 'The chop' : nm == null ? 'Yourself' : F.tn(nm)); S.text('Quote', quote(F), { max: 292 });
} };

// ------------------------------------------------------------------ share: the receipt
const RECEIPT = { id: '13.6', bind(S, F) {
  const { T } = F; const close = minBy(F.tws.filter((t) => t.result === 'L'), (t) => t.oppPts - t.pts); const cw = minBy(F.tws.filter((t) => t.result === 'W'), (t) => t.pts - t.oppPts); const it = [...(F.kind.lineups ? [['Points on bench', f1(T.leftBehind)]] : []), ['Roster moves', T.moves]]; if (F.chop) it.push(['Weeks survived', F.chop.weeks]);
  if (F.pickups.length) it.push(['Pickups never used', F.unused]); if (F.prof.football && F.kind.usual) it.push(['Dropped passes', Math.round(F.prof.football.rec_drop || 0)]);
  if (close && (!F.in || close.oppPts - close.pts < 5)) it.push(['Closest loss', f1(close.oppPts - close.pts)]); else if (cw) it.push(['Closest win', f1(cw.pts - cw.oppPts)]); if (T.loseStreak.len > 1) it.push(['Losses in a row', T.loseStreak.len]); else if (T.winStreak.len > 1) it.push(['Wins in a row', T.winStreak.len]);
  if (F.play) it.push(['Play of the year', `+${f1(F.play.pts)}`, 1]); const spare = [['Best week', f1(Math.max(...F.tws.map((t) => t.pts)))], ['Worst week', f1(Math.min(...F.tws.map((t) => t.pts)))], ['Trades', T.tradeDetails.length], ['Average week', f1(T.mean)], ['Players started', T.uniqueStarters], ['Weeks played', F.tws.length]]; while (it.length < 7) it.push(spare.shift()); it.push(F.dna.archetype.name === 'The Panic Seller' ? ['Panic', 'FREE', 1] : ['Stress', 'FREE', 1]);
  S.text('Store', F.tn(F.rid), { max: 282 }); S.text('Sub', `SEASON RECEIPT · ${F.M.season}`); S.all(/^Item \d$/).forEach((n, i) => { const x = it[i]; S.in(n, (C) => { C.text('Text', x[0], { max: 200 }); C.text('Value', x[1]); for (const t of C.all('Value')) for (const g of t.T.g) g[3] = x[2] ? '$accent' : '$ink'; }); });
  S.in('Total', (C) => C.text('Value', F.chop ? ord(T.place) : F.solo ? f0(T.PFall) : rec(F.R), { max: 170 })); S.text('Policy', F.chop?.out ? 'NO REFUNDS.\nNO SECOND CHANCES.' : F.regDone && !F.live ? `NO REFUNDS.\n${F.champ ? 'NONE NEEDED.' : 'SEE YOU NEXT SEASON.'}` : 'NO REFUNDS.\nSEASON STILL OPEN.');
} };

// ------------------------------------------------------------------ share: the festival
const FEST = { id: '13.7', when: (F) => F.starters.some((a) => a.startedPts > 0), bind(S, F) {
  const { T, M } = F; const acts = F.starters.filter((a) => a.startedPts > 0).map((a) => a.pid); const nm = (p) => (M.pos(p) === 'DEF' ? `${F.last(p)} D` : F.fn(p)); const take = (n) => acts.splice(0, n); const total = F.starters.length;
  S.text('Presents', `${up(F.tn(F.rid))} PRESENTS`, { max: 300 }); const bench = F.rank((t) => t.leftBehind); S.text('Title', F.champ ? 'Trophy Fest' : F.chop && !F.chop.out ? 'Survivorpalooza' : F.chop && T.place < M.n ? 'Chopchella' : T.place === M.n && F.regDone ? 'Last Place Live' : bench <= M.n / 2 ? 'Bench Fest' : F.in ? 'Playoffpalooza' : 'Flopchella', { max: 346 });
  S.text('Headliner', nm(take(1)[0] || ''), { max: 346 }); [2, 2, 3, 3, 3, 3].forEach((n, i) => { const a = take(n); const node = S.one(`Act ${i + 2}`); if (!node) return; if (!a.length) S.drop(node); else S.text(node, a.map((p) => (n === 3 && nm(p).length > 17 ? F.last(p) : nm(p))).join(' · '), { max: 350 }); });
  const side = maxBy(Object.values(T.agg).filter((a) => !a.started.length), (a) => a.rostered.length) || maxBy(Object.values(T.agg), (a) => a.benched.length); if (side) S.in('Side stage', (C) => C.text('Act', nm(side.pid), { max: 226 }));
  S.text('Dates', `${pl(F.tws.length, 'WEEK')} · ${pl(total, 'ACT')}`); const g = T.playoffGames.length; S.text('Punchline', F.champ ? 'One encore. One trophy.' : F.chop ? (F.chop.out ? `Cancelled in week ${F.chop.out}.` : 'Still on tour.') : g ? `${pl(g, 'playoff date')}.` : F.regDone && !F.in ? '0 playoff dates.' : 'More dates to come.');
} };

export default [PLAY, SHOW, WEB, FREN, PERSON, DNA, CARD, RECEIPT, FEST];
