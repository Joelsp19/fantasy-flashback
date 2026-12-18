// Slide fills, part 1: the opening and season form.
import { clone, setTeamPic, shift, move, follow, curve, pathD, offset, along, word, ord, f1, f0, signed, rec, up, setText } from './bindkit.js';
import { valueAt } from './scene.js';
import { mean, maxBy, minBy } from './model.js';

const TITLE = { id: '1.1' };

const HEY = { id: '2.1', bind(S, F) {
  const { T } = F;
  S.text('Greeting', `HEY, ${up(F.M.teams[F.rid].manager)}`); S.text('Team name', F.tn(F.rid), { max: 236 }); setTeamPic(S.one('Team logo'), F.rid, F);
  S.text('Points', f0(T.PFall), { max: 230 }); follow(S.one('Points label'), S.one('Points'));
  S.text('Weeks number', F.tws.length); if (F.tws.length === 1) S.text('Weeks label', 'WEEK'); follow(S.one('Weeks label'), S.one('Weeks number'), 10);
  S.text('Moves number', T.moves, { max: 78 }); follow(S.one('Moves label'), S.one('Moves number'), 10);
  if (T.moves === 1) S.text('Moves label', 'ROSTER\nMOVE');
  S.text('Sign-off', F.champ ? 'AND ONE VERY LOUD GROUP CHAT' : F.chop?.out ? `THEN CAME WEEK ${F.chop.out}` : T.place === F.M.n && !F.live ? 'AND WE HAVE SOME QUESTIONS' : 'AND A LOT OF YELLING AT YOUR PHONE'); const so = S.one('Sign-off'); if (so) so.b[0] = (346 - so.b[2]) / 2;
} };

// ------------------------------------------------------------------ the season as a thrown ball
const runs = (r) => { const o = []; r.forEach((x, i) => { const l = o[o.length - 1]; if (l && l.r === x) l.len++; else o.push({ r: x, i, len: 1 }); }); return o; };
const rotM = (deg, half) => { const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180); return [c, s, -s, c, half - (c - s) * half, half - (s + c) * half]; };

/** Move a resting football to the end of path P and send its keyframes along the new path. */
function rideBall(ball, P, ride, trim, half, tilt) {
  if (!ball) return;
  const old = [ball.b[0] + half, ball.b[1] + half]; const end = P[P.length - 1]; ball.b = [end[0] - half, end[1] - half, half * 2, half * 2];
  const nose = ball.k.find((c) => c.n === 'Nose direction'); const m = nose.x || [1, 0, 0, 1]; const oldDeg = (Math.atan2(m[1], m[0]) * 180) / Math.PI;
  const deg = ride(1).deg + tilt; const size = nose.b ? nose.b.slice(2) : nose.x.slice(6); delete nose.b; nose.x = [...rotM(deg, half), ...size];
  if (!ball.a?.TRANSLATION_X || !trim) return;
  const start = trim.filter((k) => k[1] <= 0.0005).pop()?.[0] ?? trim[0][0]; const stop = trim[trim.length - 1][0];
  const nx = [], ny = [], nr = [];
  for (const [t, v, e] of ball.a.TRANSLATION_X) if (t <= start) nx.push([t, v + old[0] - end[0], e]);
  for (const [t, v, e] of ball.a.TRANSLATION_Y) if (t <= start) ny.push([t, v + old[1] - end[1], e]);
  for (const [t, v, e] of nose.a?.ROTATION || []) if (t <= start) nr.push([t, deg - (oldDeg - v), e]);
  let prev = nr.length ? nr[nr.length - 1][1] : 0;
  for (let i = 0; i <= 90; i++) {
    const t = start + ((stop - start) * i) / 90; const p = ride(valueAt(trim, t)); nx.push([t, p.x - end[0], 0]); ny.push([t, p.y - end[1], 0]);
    let r = deg - (p.deg + tilt); while (r - prev > 180) r -= 360; while (r - prev < -180) r += 360; nr.push([t, r, 0]); prev = r;
  }
  ball.a.TRANSLATION_X = nx; ball.a.TRANSLATION_Y = ny; if (nose.a?.ROTATION) nose.a.ROTATION = nr;
}

const TILT = 38; // the football is drawn this far off the way it flies
function seasonPath(F) {
  if (F.solo) { // no wins or losses: how far above or below the score that mattered, each week
    const e = F.reg.map((t) => t.edge); if (!e.length) e.push(0); const m = Math.max(1, ...e.map(Math.abs)); const y = e.map((x) => Math.sign(x) * Math.sqrt(Math.abs(x) / m)); const f = (v) => 240 - v * (v > 0 ? 50 : 110);
    return curve([[-51, 240], [-10, 240], ...y.map((v, i) => [34 + (289 * (i + 0.5)) / y.length, f(i === y.length - 1 ? v : mean([v, y[i - 1] ?? 0, y[i + 1] ?? v]))])], 10);
  }
  const reg = F.reg.filter((t) => t.result); const n = Math.max(reg.length, 1);
  const pace = F.line ? (F.line.W - F.line.L) / Math.max(1, F.gamesN) : 0; let d = 0;
  const ys = reg.map((t, i) => { d += t.result === 'W' ? 1 : t.result === 'L' ? -1 : 0; return d - pace * (i + 1); }); if (!ys.length) ys.push(0);
  const k = Math.min(26, 178 / Math.max(1, -Math.min(0, ...ys)), 52 / Math.max(0.5, Math.max(0, ...ys)));
  const soft = ys.map((y, i) => (i === ys.length - 1 ? y : mean([y, ys[i - 1] ?? 0, ys[i + 1] ?? y])));
  const P = curve([[-51, 240], [-10, 240], ...soft.map((y, i) => [34 + (289 * (i + 0.5)) / n, 240 - k * y])], 10); return P;
}
/** The next slide throws the ball from wherever this manager's season left it. */
function throwFrom(ball, P, streak) {
  if (!ball) return; const half = ball.b[2] / 2; const end = P[P.length - 1]; if (streak) { move(streak, end[0] - half - ball.b[0], end[1] - half - ball.b[1]); delete streak.c; } ball.b = [end[0] - half, end[1] - half, half * 2, half * 2];
  const nose = ball.k.find((c) => c.n === 'Nose direction'); const m = nose?.x; if (!m) return;
  let turn = (Math.atan2(m[1], m[0]) * 180) / Math.PI - (along(P)(1).deg + TILT); turn -= 360 * Math.round(turn / 360); nose.a = { ...nose.a, ROTATION: [[0, turn, 0], [0.3, 0, 3]] };
}

/** The same slide for leagues without opponents: each chip is that week's rank. */
function soloSeason(S, F) {
  const { T, M, chop: c } = F; const reg = F.reg; const n = Math.max(reg.length, 1);
  S.text('Headline', c ? (F.champ ? 'Last one\nstanding' : !c.out ? 'Still\nstanding' : T.place === M.n ? 'First one\nout' : T.place === 2 ? 'One chop\naway' : `Chopped in\nweek ${c.out}`) : T.place === 1 ? 'Top of\nthe pile' : T.place <= M.n / 2 ? 'In the\ntop half' : T.place === M.n ? 'Dead\nlast' : 'Your\nseason', { max: 340 });
  S.text('Playoff line label', c ? 'THE CHOP LINE' : 'LEAGUE MEDIAN'); S.drop('Wins label');
  const box = S.one('Weeks (W / L)'); if (!box) return; const gap = Math.min(21.5, 301 / n); const tpl = box.k.slice(); const x0 = 34 + (301 - gap * n) / 2; const size = Math.min(19, gap - 1.5);
  const last = (t) => t.edge < 0 && !!c; const good = (t) => (c ? t.edge >= 0 : t.pts > t.median);
  box.k = reg.map((t, i) => {
    const k = clone(tpl[Math.min(i, tpl.length - 1)]); if (i >= tpl.length) shift(k, (i - tpl.length + 1) * 0.1); k.n = `Week ${t.week}`; k.b = [x0 + gap * i + (gap - size) / 2, 508 + (19 - size) / 2, size, size]; k.f = [good(t) ? '$highlight' : last(t) ? '$accent' : '$primary'];
    const x = k.k[0]; x.T.g[0][3] = good(t) ? '$ink' : '$paper'; setText(x, String(t.rank), { max: size - 3 }); x.b[0] = (size - x.b[2]) / 2; x.b[1] = (size - x.b[3]) / 2; return k;
  });
  const lived = reg.filter((t) => t.week !== c?.out); const saved = c && lived.filter((t) => t.edge < 0).pop(); const shave = c && minBy(lived.filter((t) => t.edge > 0), (t) => t.edge); const best = maxBy(reg, (t) => t.pts);
  const [t, str] = saved ? [saved, `LAST IN WEEK ${saved.week}.\nNOT CHOPPED`] : shave ? [shave, `WEEK ${shave.week}: SAFE BY\n${f1(shave.edge)} POINTS`] : c ? [reg[0], 'ONE WEEK.\nTHAT WAS IT'] : [best, `WEEK ${best.week}:\n${f1(best.pts)} POINTS`];
  const a = S.one('Streak label'); if (a) { const x = x0 + gap * (reg.indexOf(t) + 0.5); a.T.h = 'C'; setText(a, str, { max: 200 }); a.b[0] = Math.min(380 - a.b[2], Math.max(10, x - a.b[2] / 2)); }
}

const SEASON = { id: '3.1', bind(S, F) {
  const { T, M, R } = F; const reg = F.reg.filter((t) => t.result); const n = Math.max(reg.length, 1); const short = F.gapWins;
  if (F.solo) soloSeason(S, F); else {
  const w = (x) => `${word(Math.floor(x))}${x % 1 ? ' and a half' : ''} win${x === 1 ? '' : 's'}`;
  S.text('Headline', !F.line ? 'Your\nseason' : F.in ? (F.clear >= 1 ? `${w(F.clear)}\nclear` : F.regDone ? 'Just\nsqueaked in' : 'Just\nhanging on') : short > 0 ? `${w(short)}\nshort` : `${F.regDone ? 'Out' : 'Behind'} on a\n${short < 0 ? 'technicality' : 'tiebreak'}`, { max: 340 });
  S.text('Playoff line label', F.line ? `PLAYOFF LINE: ${rec(F.line)}` : 'BREAK EVEN');
  // one chip per week
  const box = S.one('Weeks (W / L)'); const gap = Math.min(21.5, 301 / n); const streaks = runs(reg.map((t) => t.result));
  const main = maxBy(streaks.filter((s) => s.len >= 2 && s.r !== 'T'), (s) => s.len * 10 + (s.r === 'L' ? 1 : 0)); const end = streaks[streaks.length - 1];
  if (box) {
    const tpl = box.k.slice(); const x0 = 34 + (301 - gap * n) / 2; const size = Math.min(19, gap - 1.5);
    box.k = reg.map((t, i) => {
      const c = clone(tpl[Math.min(i, tpl.length - 1)]); if (i >= tpl.length) shift(c, (i - tpl.length + 1) * 0.1); c.n = `Week ${t.week}`;
      const inMain = main && i >= main.i && i < main.i + main.len; c.b = [x0 + gap * i + (gap - size) / 2, 508 + (19 - size) / 2, size, size];
      c.f = [t.result === 'W' ? '$highlight' : inMain && main.r === 'L' ? '$accent' : '$primary'];
      const x = c.k[0]; x.T.g[0][3] = t.result === 'W' ? '$ink' : '$paper'; setText(x, t.result, { max: 99 }); x.b[0] = (size - x.b[2]) / 2; x.b[1] = (size - x.b[3]) / 2; return c;
    });
    const cx = (s) => x0 + gap * (s.i + s.len / 2);
    const put = (node, str, x) => { if (!node) return; node.T.h = 'C'; setText(node, str, { max: 200 }); node.b[0] = Math.min(380 - node.b[2], Math.max(10, x - node.b[2] / 2)); };
    const a = S.one('Streak label'), b = S.one('Wins label'); const closing = main && end !== main && end.len >= 2 && end.r !== 'T';
    if (main) put(a, `${up(word(main.len))} STRAIGHT\n${main.r === 'L' ? 'LOSSES' : 'WINS'}`, cx(main)); else S.drop('Streak label');
    if (closing) {
      const late = end.r === 'W' && !F.in && F.regDone; put(b, `${up(word(end.len))} ${end.r === 'W' ? 'WINS' : 'LOSSES'}${late ? ',\nTOO LATE' : F.regDone ? '\nTO FINISH' : '\nIN A ROW'}`, cx(end));
      if (a && b) { const over = a.b[0] + a.b[2] + 14 - b.b[0]; if (over > 0) { const push = Math.min(over, 380 - b.b[2] - b.b[0]); b.b[0] += push; a.b[0] -= over - push; if (over - push > 34) { S.drop('Wins label'); put(a, a.T.s, cx(main)); } } }
    } else S.drop('Wins label');
  }
  }
  // the ball's path: wins above or below playoff pace, week by week
  const P = seasonPath(F); const ride = along(P);
  const trim = S.one('Path line 2')?.a?.PATH_TRIM_END;
  for (const [i, nm] of ['Path line 1', 'Path line 2', 'Path line 3'].entries()) {
    const L = S.one('Season path')?.k.find((c) => c.n === nm); if (!L) continue;
    L.b = [0, 0, 390, 844]; delete L.p; delete L.sp; L.tp = pathD(offset(P, (1 - i) * -8));
  }
  rideBall(S.one('Football'), P, ride, trim, 48, TILT);
  // keep the "playoff line" words clear of the path: try each side, above and below the line
  const lab = S.one('Playoff line label');
  if (lab) {
    const spots = [[370 - lab.b[2], 216], [18, 216], [370 - lab.b[2], 248], [18, 248], [370 - lab.b[2], 278], [18, 278]]; const ball = P[P.length - 1];
    const clear = ([x, y]) => Math.min(60, ...P.map(([px, py]) => (px > x - 14 && px < x + lab.b[2] + 14 ? Math.abs(py - y - 8) - 18 : 60)), Math.hypot(Math.max(x - ball[0], 0, ball[0] - x - lab.b[2]), ball[1] - y - 8) - 46);
    const best = spots.find((s) => clear(s) > 0) || maxBy(spots, clear); lab.b[0] = best[0]; lab.b[1] = best[1];
  }
  const mark = F.chop ? String(F.chop.weeks) : F.solo ? f0(T.PFall) : rec(R); const wide = mark.length + ord(T.place).length > 7; S.text('Record', mark, { max: wide ? 126 : 150 }); follow(S.one('Record label'), S.one('Record'), 10); if (F.solo) S.text('Record label', F.chop ? `WEEK${F.chop.weeks === 1 ? '' : 'S'}\nSURVIVED` : 'TOTAL\nPOINTS'); else if (!F.regDone) S.text('Record label', 'RECORD\nSO FAR');
  S.text('Place', ord(T.place), { max: wide ? 80 : 90 }); S.text('Place label', `OF ${M.n}`);
  const rl = S.one('Record label'), p = S.one('Place'), q = S.one('Place label'); if (p && q) { p.b[0] = Math.max(370 - p.b[2] - 8 - q.b[2], rl.b[0] + rl.b[2] + 12); follow(q, p, 8); const over = q.b[0] + q.b[2] - 384; if (over > 0) { S.text(p, ord(T.place), { max: p.b[2] - over }); follow(q, p, 8); } }
  const g = Math.round(F.gap); S.text('Gap', g === 0 ? '±0' : signed(F.gap, f0), { max: 150 }); follow(S.one('Gap label'), S.one('Gap'), 16);
  S.text('Gap label', g === 0 ? 'POINTS A WEEK\nFROM THE\nLEAGUE AVERAGE' : `POINT${Math.abs(g) === 1 ? '' : 'S'} A WEEK\n${g < 0 ? 'BEHIND' : 'AHEAD OF'} THE\nLEAGUE AVERAGE`);
} };

// ------------------------------------------------------------------ weekly form
const timeAt = (K, s) => { for (let i = 1; i < K.length; i++) if (K[i][1] >= s - 1e-4) { const a = K[i - 1], b = K[i]; return b[1] === a[1] ? b[0] : a[0] + ((b[0] - a[0]) * (s - a[1])) / (b[1] - a[1]); } return K[K.length - 1][0]; };

function formScale(F) {
  const n = F.tws.length;
  const all = F.tws.flatMap((t) => [t.pts, t.median]); const span = Math.max(...all) - Math.min(...all); const step = span > 900 ? 200 : span > 400 ? 100 : span > 190 ? 50 : span > 125 ? 40 : 20;
  const lo = Math.floor(Math.min(...all) / step) * step; const hi = Math.ceil(Math.max(...all) / step) * step; const steps = Math.max(1, Math.round((hi - lo) / step));
  const X = (i) => 50 + (n > 1 ? (312 * i) / (n - 1) : 0), Y = (v) => 274 - ((v - lo) / (hi - lo || 1)) * 224;
  return { lo, step, hi, steps, X, Y };
}
/** Where the small ball rests when the form chart is done, on the whole slide (the chart starts at y 192). */
export function formBallAt(F) { const { X, Y } = formScale(F); const i = F.tws.length - 1; return [i > 0 ? X(i) : X(0) + 1, 192 + Y(F.tws[i].pts)]; }

function lineBall(ball, P, trim) { // the small ball that draws the form line
  if (!ball || !P?.length) return; const end = P[P.length - 1]; const c = [Math.min(end[0], 366), end[1]]; ball.b = [c[0] - 22, c[1] - 22, 44, 44];
  if (!trim || !ball.a?.TRANSLATION_X) return; const ride = along(P); const x = [], y = [];
  const t0 = trim.filter((k) => k[1] <= 0.0005).pop()?.[0] ?? trim[0][0], t1 = trim[trim.length - 1][0];
  for (let i = 0; i <= 80; i++) { const t = t0 + ((t1 - t0) * i) / 80; const p = ride(valueAt(trim, t)); x.push([t, p.x - c[0], 0]); y.push([t, p.y - c[1], 0]); }
  ball.a.TRANSLATION_X = x; ball.a.TRANSLATION_Y = y;
}

// The scene was drawn as a throw and a drop. Better seasons hold on to it: 'catch' is clean, 'bobble' takes
// two tries. Both end with a spike, which sets off the blast the drop would have. Everything up to the
// moment the ball reaches his hands stays as designed.
const HANDS = 2.3, HIT = 3.38; const ARM = 49.4, FORE = 54.6; // upper arm, then elbow to glove
function holdOn(S, mode) {
  const man = S.one('Player'); const ball = S.in(S.one('Field scene')).one('Football'); if (!man?.a?.TRANSLATION_Y || !ball?.a?.TRANSLATION_X) return;
  const M = S.in(man); const ease = (u) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v); }; const mix = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  const cut = (K, t) => [...K.filter((k) => k[0] < t), [t, valueAt(K, t), 0]];
  // he lands as before, then stands up instead of slumping
  const LAND = 2.733; const stand = (K) => { const rest = K[0][1]; return [...cut(K, LAND), [LAND + 0.22, rest, 3]]; };
  man.a.TRANSLATION_Y = [...stand(man.a.TRANSLATION_Y), [HIT - 0.12, 6, 0], [HIT, 16, 2], [HIT + 0.2, 6, 3]];
  for (const n of ['Left thigh', 'Left shin', 'Right thigh', 'Right shin']) { const L = M.one(n); if (L?.a?.ROTATION) L.a.ROTATION = stand(L.a.ROTATION); }
  for (const n of ['Torso', 'Head']) { const L = M.one(n); for (const k in L?.a || {}) L.a[k] = [...cut(L.a[k], HANDS), [HANDS + 0.2, 0, 3]]; }
  const ty = (t) => valueAt(man.a.TRANSLATION_Y, t); const home = [ball.b[0] + 48, ball.b[1] + 48]; const ground = [321, 664];
  // where the ball is
  const got = mode === 'catch' ? HANDS : 2.84; const wind = mode === 'catch' ? 2.9 : 2.96, go = 3.2; const chest = (t) => [205, 524 + ty(t)]; const cocked = (t) => [281, 362 + ty(t)];
  const at = (t) => {
    if (t < got) { const u = (t - HANDS) / (got - HANDS); const b = chest(got); return [home[0] + (b[0] - home[0]) * u + 46 * Math.sin(Math.PI * u), home[1] + (b[1] - home[1]) * u - 150 * u * (1 - u)]; } // off his fingers, up, and down again
    if (t < wind) return mode === 'catch' ? mix([home[0], home[1] + 122 + ty(t)], chest(t), ease((t - got - 0.06) / 0.42)) : chest(t);
    if (t < go) return mix(chest(t), cocked(t), ease((t - wind) / (go - wind - 0.04))); if (t < HIT) return mix(cocked(go), ground, ((t - go) / (HIT - go)) ** 1.25);
    const u = Math.min(1, (t - HIT) / 0.3); return [ground[0], ground[1] - 46 * Math.sin(Math.PI * u)];
  };
  // where his gloves are
  const rest = (side, t) => [side < 0 ? 86 : 324, 534 + ty(t)]; const swing = (t) => { const u = ease((t - go) / 0.2); const p = mix([281, 376 + ty(t)], [312, 548 + ty(t)], u); return [p[0] + 46 * Math.sin(Math.PI * u), p[1]]; };
  const hand = (side, t) => {
    const b = at(Math.min(t, go)); const hold = [b[0] + side * 25, b[1] + (t < got + 0.1 ? 21 : 8)];
    if (t < wind) return mode === 'bobble' && t < got ? mix(hold, [b[0] + side * (25 + 34 * Math.sin((Math.PI * (t - HANDS)) / (got - HANDS))), b[1] + 26], 1) : hold;
    if (side < 0) return mix(hold, rest(side, t), ease((t - wind) / 0.2)); if (t < go) return mix(hold, [b[0], b[1] + 14], ease((t - wind) / 0.12)); return mix(swing(t), rest(side, t), ease((t - HIT - 0.02) / 0.2));
  };
  for (const [side, name] of [[-1, 'Left'], [1, 'Right']]) {
    const up = M.one(`${name} arm`), low = M.one(`${name} forearm`); if (!up?.a?.ROTATION || !low?.a?.ROTATION) continue; const A = cut(up.a.ROTATION, HANDS), B = cut(low.a.ROTATION, HANDS); let pa = 0, pb = B[B.length - 1][1];
    const near = (v, p) => v + 360 * Math.round((p - v) / 360); const deg = 180 / Math.PI;
    const pose = [];
    for (let t = HANDS + 1 / 60; t <= 4.35; t += 1 / 60) {
      const h = hand(side, t); const dx = h[0] - 205 - side * 45.5, dy = h[1] - 474.2 - ty(t); const D = Math.min(ARM + FORE - 0.5, Math.max(12, Math.hypot(dx, dy))); const th = Math.atan2(dx, dy);
      const al = Math.acos(Math.min(1, Math.max(-1, (ARM * ARM + D * D - FORE * FORE) / (2 * ARM * D)))); const a = [th - al, th + al].sort((x, y) => side * (Math.sin(y) - Math.sin(x)))[0]; // elbows point outwards
      pose.push({ t, dx, dy, a: near(a * deg, side * 90) });
    }
    // the elbow swings round the outside when the hands pass the shoulders, so it never jumps
    pose.forEach((q, n) => {
      const w = Math.min(6, n, pose.length - 1 - n); pa = mean(pose.slice(n - w, n + w + 1).map((x) => x.a)); const r = pa / deg;
      pb = near(Math.atan2(q.dx - ARM * Math.sin(r), q.dy - ARM * Math.cos(r)) * deg - pa, pb); A.push([q.t, pa, 0]); B.push([q.t, pb, 0]);
    });
    up.a.ROTATION = A; low.a.ROTATION = B;
  }
  const X = cut(ball.a.TRANSLATION_X, HANDS), Y = cut(ball.a.TRANSLATION_Y, HANDS); for (let t = HANDS + 1 / 60; t <= 4.35; t += 1 / 60) { const p = at(t); X.push([t, p[0] - home[0], 0]); Y.push([t, p[1] - home[1], 0]); } ball.a.TRANSLATION_X = X; ball.a.TRANSLATION_Y = Y;
  const nose = ball.k.find((k) => k.n === 'Nose direction'); if (nose?.a?.ROTATION) { const R = cut(nose.a.ROTATION, HANDS); const r = R[R.length - 1][1]; const flip = mode === 'bobble' ? r - 360 : r; nose.a.ROTATION = [...R, [got + 0.01, flip, 0], [go, flip, 0], [HIT, flip + 130, 0], [HIT + 0.3, flip + 300, 0]]; }
  for (const n of ['Seam (far side)', 'Laces (roll)']) { const L = S.in(ball).one(n); for (const k in L?.a || {}) L.a[k] = cut(L.a[k], got); }
}

const FORM = { id: '4.1', bind(S, F) {
  const { T, M } = F; const n = F.tws.length; const beat = F.reg.filter((t) => t.pts > t.median).length; const rank = F.chop ? mean(F.reg.map((t) => (M.n * t.rank) / M.rids.filter((r) => M.tw[r][t.week]).length)) : T.avgRank; // with fewer teams left, every place counts for more
  const top = (rank <= M.n * 0.36 && !(F.chop && T.place > M.n / 2)) || beat >= F.reg.length * 0.7, low = !top && rank >= M.n * 0.6;
  S.text('Headline', top ? 'Great\nhands' : low ? 'Dropped\nthe ball' : 'Caught some,\ndropped some', { max: 342 });
  if (!low) holdOn(S, top ? 'catch' : 'bobble');
  const { lo, step, hi, steps, X, Y } = formScale(F);
  const grid = S.one('Grid'); if (grid) { const g = grid.k[0]; grid.k = Array.from({ length: steps + 1 }, (_, i) => ({ ...clone(g), b: [40, Y(lo + i * step), 332, 0] })); }
  const sc = S.all(/^Scale \d+/); const host = sc[0] && S.parent(sc[0]);
  if (host) { host.k = host.k.filter((c) => !sc.includes(c)); for (let i = 0; i <= steps; i++) { const c = clone(sc[Math.min(i, sc.length - 1)]); setText(c, lo + i * step, { max: 30 }); c.b[1] = Y(lo + i * step) - 6; host.k.push(c); } }
  const wk = S.all(/^Week \d+$/).filter((x) => x.T); const at = wk.map((_, i) => Math.round(((n - 1) * i) / (wk.length - 1)));
  wk.forEach((x, i) => { if (i && at[i] === at[i - 1]) return S.drop(x); S.text(x, `WK ${F.tws[at[i]].week}`); x.b[0] = X(at[i]) - x.b[2] / 2; return 0; });
  const set = (name, f) => { const v = S.in(name).one('Vector'); if (!v) return null; v.b = [0, 0, 390, 310]; delete v.p; delete v.sp; const P = F.tws.map((t, i) => [X(i), Y(f(t))]); if (P.length < 2) P.push([P[0][0] + 1, P[0][1]]); v.tp = pathD(P); return { v, P }; };
  set('League median line', (t) => t.median); const me = set('Your line', (t) => t.pts); const trim = me?.v.a?.PATH_TRIM_END;
  const dots = S.one(/^Weeks \(yellow/);
  if (dots && me) {
    const big = dots.k.find((c) => c.b[2] > 9), small = dots.k.find((c) => c.b[2] < 9); const total = along(me.P).len; let run = 0;
    dots.k = F.tws.map((t, i) => {
      if (i) run += Math.hypot(me.P[i][0] - me.P[i - 1][0], me.P[i][1] - me.P[i - 1][1]);
      const on = t.pts > t.median; const c = clone((on ? big : small) || dots.k[0]); const r = on ? 5.5 : 4; c.b = [X(i) - r, Y(t.pts) - r, r * 2, r * 2];
      if (c.a) shift(c, (trim ? timeAt(trim, run / total) : 5 + i * 0.1) - c.a.OPACITY.filter((q) => q[1] === 0).pop()[0]); return c;
    });
  }
  lineBall(S.one('Football'), me?.P, trim); throwFrom(S.one('Football · leaving'), seasonPath(F), S.one('Exit streak'));
  S.text('Average rank', f1(T.avgRank), { max: 150 }); follow(S.one('Average rank label'), S.one('Average rank'), 18); S.text('Average rank label', F.chop ? 'AVERAGE WEEKLY\nRANK AMONG\nSURVIVORS' : `AVERAGE WEEKLY\nPOWER RANK\nOUT OF ${M.n}`);
  S.text('Statement', top ? 'Your league never\ngot a week off.' : low ? 'Too many weeks slipped\nthrough your fingers.' : 'Some weeks a star.\nSome weeks a warning.');
  S.text('Statement fact', `BEAT THE MEDIAN IN ${beat} OF ${F.reg.length} ${F.solo ? '' : 'REGULAR '}WEEK${F.reg.length === 1 ? '' : 'S'}`);
} };

export default [TITLE, HEY, SEASON, FORM];
