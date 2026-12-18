// Slide fills, part 2: Personal Stats (streaks, eras, turning point, odds, trade, range).
import { place, clone, setPhoto, setTeamPic, shift, move, barWidth, follow, setRuns, endAt, sunny, pathD, word, ord, pl, f1, f0, rec, up, setText } from './bindkit.js';
import { sum, maxBy, minBy } from './model.js';
import { valueAt } from './scene.js';
import { formBallAt } from './slides-a.js';

const litAt = (n) => n.a?.OPACITY?.filter((q) => q[1] === 0).pop()?.[0] ?? 0;
const pct = (x) => `${Math.round(x)}%`;

// ------------------------------------------------------------------ streaks
const STREAKS = { id: '5.1', bind(S, F) {
  const { T } = F; const weeksIn = (s) => (s.len ? F.tws.filter((t) => t.week >= s.from && t.week <= s.to).map((t) => t.week) : []);
  const candles = (card, s, dt) => S.in(card, (C) => {
    C.text('Number', s.len, { max: 50 }); follow(C.one('Label'), C.one('Number'), 9);
    const kids = C.root.k; const cs = kids.filter((k) => /^Candle · /.test(k.n)), ws = kids.filter((k) => k.n === 'Week'); if (!cs.length) return;
    const show = weeksIn(s).slice(-6); const n = show.length; const gap = Math.min(44, 138 / Math.max(1, n)); const w = cs[0].b[2]; const x0 = 84 - (gap * n) / 2;
    const made = show.flatMap((wk, i) => {
      const j = Math.min(i, cs.length - 1); const c = clone(cs[j]), l = clone(ws[j]); if (i > j) { shift(c, (i - j) * dt); shift(l, (i - j) * dt); }
      const x = x0 + gap * (i + 0.5); c.b[0] = x - w / 2; setText(l, wk, { max: 40 }); l.b[0] = x - l.b[2] / 2; return [c, l];
    });
    C.root.k = kids.filter((k) => !cs.includes(k) && !ws.includes(k)); const i = C.root.k.findIndex((k) => k.n === 'Shelf'); C.root.k.splice(i < 0 ? C.root.k.length : i, 0, ...made);
    if (!n) C.drop('Wind');
  });
  candles('Card · win streak', T.winStreak, 0.37); candles('Card · losing streak', T.loseStreak, 0.17);
  // the ball rolls in from where the form chart left it, easing onto its designed path
  for (const b of [S.one('Football'), S.one('Ball fire')]) {
    const X = b?.a?.TRANSLATION_X, Y = b?.a?.TRANSLATION_Y; if (!X || !Y) continue; const at = formBallAt(F); const x0 = X[0][1];
    const dx = at[0] - (b.b[0] + b.b[2] / 2 + x0), dy = at[1] - (b.b[1] + b.b[3] / 2 + Y[0][1]); const land = X.find((k) => k[0] > 0.5 && k[1] === 0)?.[0] ?? 1.3; const left = (t) => (t >= land ? 0 : valueAt(X, t) / x0);
    b.a.TRANSLATION_Y = Y.map(([t, v, e]) => [t, v + dy * left(t), e]); b.a.TRANSLATION_X = X.map(([t, v, e]) => [t, v + dx * left(t), e]);
  }
  const em = S.one('Embers'); // the sparks that light the candles
  if (em) {
    const n = Math.min(6, weeksIn(T.winStreak).length), gap = Math.min(44, 138 / Math.max(1, n)); const pairs = []; for (let i = 0; i + 1 < em.k.length; i += 2) pairs.push([em.k[i], em.k[i + 1]]);
    const keep = pairs.slice(0, Math.min(n, pairs.length)); keep.forEach(([a, b], i) => { const dx = 84 - (gap * n) / 2 + gap * (i + 0.5) - (40 + 44 * i); move(a, dx); move(b, dx); }); em.k = keep.flat();
  }
  S.in('Card · underdog wins', (C) => {
    // without projections to go by there are no underdogs: count the close ones instead
    const proj = F.M.hasProj && F.kind.proj !== false; const u = proj ? T.underdog || [] : F.reg.filter((t) => t.result === 'W' && t.pts - t.oppPts < 10).map((t) => ({ w: t.week, by: t.pts - t.oppPts }));
    if (!proj) C.text('Label', 'CLOSE\nWINS'); C.text('Number', u.length, { max: 50 }); follow(C.one('Label'), C.one('Number'), 9); if (u.length === 1) C.text('Label', proj ? 'UNDERDOG\nWIN' : 'CLOSE\nWIN');
    const kids = C.root.k; const ms = kids.filter((k) => /^Match · /.test(k.n)), ws = kids.filter((k) => k.n === 'Week'); const show = u.slice(-4); const m = show.length; const g = Math.min(60, 136 / Math.max(1, m));
    const made = show.flatMap((x, i) => { const j = Math.min(i, ms.length - 1); const c = clone(ms[j]), l = clone(ws[j]); if (i > j) shift(c, (i - j) * 0.42); const cx = 84 - (g * m) / 2 + g * (i + 0.5); c.b[0] = cx - 100; setText(l, x.w, { max: 40 }); l.b[0] = cx - l.b[2] / 2; return [c, l]; });
    C.root.k = [...kids.filter((k) => !ms.includes(k) && !ws.includes(k) && (k.n !== 'Spark' || m === 2)), ...made];
    C.text('Detail', !proj ? (m ? `CLOSEST: BY ${f1(minBy(u, (x) => x.by).by)}` : 'NONE BY LESS THAN 10') : m ? `BIGGEST: ${f1(maxBy(u, (x) => x.by).by)}-PT UNDERDOG` : 'NO UPSETS ON YOUR WATCH');
  });
  S.in('Card · top score', (C) => {
    const wk = F.reg.filter((t) => t.rank === 1).map((t) => t.week); C.text('Number', wk.length, { max: 50 }); follow(C.one('Label'), C.one('Number'), 9); if (wk.length === 1) C.text('Label', 'WEEK AS\nTOP SCORER');
    if (wk.length) {
      C.drop('Smoke'); const fl = C.one('Torch flame');
      if (fl) { const S1 = [[0, 0.1, 0], [9.95, 0.1, 0], [10.2, 1.15, 2], [10.5, 0.93, 3], [10.85, 1.06, 3], [11.2, 1, 3]]; fl.o = 1; if (fl.a) fl.a = { OPACITY: [[0, 0, 0], [9.9, 0, 0], [9.95, 1, 0]], SCALE_X: S1, SCALE_Y: S1 }; }
    }
    C.text('Detail', wk.length ? `LIT IN WEEK${wk.length > 1 ? 'S' : ''} ${wk.slice(0, 5).join(', ')}` : 'THE TORCH NEVER LIT');
  });
} };

// ------------------------------------------------------------------ best and worst three weeks
function eras(F) {
  const t = F.tws; const r = []; for (let i = 0; i + 2 < t.length; i++) r.push({ i, ws: t.slice(i, i + 3), pts: sum(t.slice(i, i + 3).map((x) => x.pts)) });
  if (!r.length) return null; const peak = maxBy(r, (x) => x.pts); const dark = minBy(r.filter((x) => Math.abs(x.i - peak.i) >= 3), (x) => x.pts); return dark ? { peak, dark } : null;
}
const ERAS = { id: '5.2', when: (F) => !!eras(F), bind(S, F) {
  const { M } = F; const { peak, dark } = eras(F); const record = (e) => { const c = (r) => e.ws.filter((x) => x.result === r).length; return { W: c('W'), L: c('L'), T: c('T') }; };
  const who = (e) => { const m = {}; for (const t of e.ws) for (const p of t.starters) { const x = (m[p] = m[p] || { pid: p, pts: 0, n: 0, proj: 0 }); x.pts += M.ptsOf(p, t.week); x.proj += M.projOf(p, t.week); x.n++; } return Object.values(m); };
  const side = (name, e, rows, label) => S.in(name, (C) => {
    C.text('Weeks', `WEEKS ${e.ws[0].week}–${e.ws[2].week}`); for (const p of C.all('Points').slice(0, 1)) C.text(p, f1(e.pts)); C.text('Fact', label);
    C.all(/^Player · /).forEach((p, i) => { const r = rows[i]; if (!r) return C.drop(p); return C.in(p, (R) => { R.photo(/^Photo/, r.pid); R.text('Name', F.pn(r.pid), { max: 106 }); R.text('Points', r.note); }); });
  });
  side('Peak era', peak, who(peak).sort((a, b) => b.pts - a.pts).map((x) => ({ ...x, note: `${f1(x.pts)} pts` })), `${Math.floor(Math.min(...peak.ws.map((t) => t.pts)))}+ EVERY WEEK`);
  const miss = who(dark).filter((x) => M.pos(x.pid) !== 'DEF').sort((a, b) => (M.hasProj && M.kind.proj !== false ? b.proj - b.pts - (a.proj - a.pts) : a.pts / a.n - b.pts / b.n));
  side('Dark ages', dark, miss.map((x) => ({ ...x, note: `${f1(x.pts)} pts, ${pl(x.n, 'start')}` })), `NEVER TOPPED ${Math.ceil(Math.max(...dark.ws.map((t) => t.pts)))}`);
  const a = record(peak), b = record(dark); S.text('Statement', F.solo ? `Same manager both times.\n${f0(peak.pts - dark.pts)} points apart.` : `${rec(a) === rec(b) ? `Same ${rec(a)} record both times.` : `${rec(a)} at your best. ${rec(b)} at your worst.`}\n${f0(peak.pts - dark.pts)} points apart.`);
} };

// ------------------------------------------------------------------ turning point
function beats(F) { // two things that led up to it
  const { M, T, turn } = F; const ev = []; const W = turn.w;
  const stop = (s) => (s.endsWith('.') ? s : `${s}.`); // "Jr." already has one
  const add = (w, score, text, pid, extra) => { if (w < W && w >= 1) ev.push({ w, score: score - (W - w) * 4, text, pid, ...extra }); };
  for (const d of T.dropped) if (d.after > 45 && M.pos(d.pid) !== 'DEF') add(d.week, 20 + d.after / 5, stop(`You cut ${M.name(d.pid)}`), d.pid);
  for (const d of F.deals) { const p = maxBy(d.got, (x) => M.seasonPts(x, d.week)); add(d.week, 60, stop(`You traded for ${M.name(p)}`), p); }
  for (const p of F.pickups) if (p.pts > 40) add(p.week, 20 + p.pts / 4, stop(`You picked up ${M.name(p.pid)}`), p.pid);
  for (const t of F.reg.filter((x) => x.result && x.result !== 'T')) {
    const won = t.result === 'W'; const a = Math.abs(t.pts - t.oppPts); const q = T.costliest?.w === t.week && T.costliest.flips;
    if (a < 6) add(t.week, 58 - a * 3, `You ${won ? 'won' : 'lost'} by ${a < 0.75 && a > 0.25 ? 'half a point' : f1(a)}.${q ? '\nRemember this one.' : ''}`, null, { opp: t.opp, q });
    else if (a > 40) add(t.week, 26 + a / 4, `You ${won ? 'won' : 'lost'} by ${f0(a)}.`, null, { opp: t.opp });
    else add(t.week, 8 + a / 10, `${won ? 'You beat' : 'You lost to'} ${F.tn(t.opp)}.`, null, { opp: t.opp });
    if (t.rank === 1) add(t.week, 45, 'Highest score in the league.', maxBy(t.starters, (p) => M.ptsOf(p, t.week)));
    if (t.rank === M.n) add(t.week, 42, 'Lowest score in the league.', null, { opp: t.opp });
  }
  const a = maxBy(ev, (e) => e.score); const b = a && maxBy(ev.filter((e) => e.w !== a.w), (e) => e.score); return [a, b].filter(Boolean).sort((x, y) => x.w - y.w);
}
const TURN = { id: '5.3', when: (F) => !!F.turn, bind(S, F) {
  const { turn: t } = F; const down = t.after < t.before; const anim = !!S.one(/^Odds \d/); const sm = S.one('Sun and moon'); const O = (w) => F.oddsAt(w) ?? F.base;
  if (sm && !anim) sunny(sm, !down);
  else if (sm && !down) for (const c of sm.k) { if (/^Rays/.test(c.n)) { endAt(c, 'OPACITY', 7.55, 1); endAt(c, 'SCALE_X', 7.55, 1); endAt(c, 'SCALE_Y', 7.55, 1); } if (/^Moon/.test(c.n)) endAt(c, 'OPACITY', 7.55, 0); }
  else if (sm) endAt(sm.k.find((c) => c.n === 'Sun'), 'OPACITY', 9, 0, 0.1, 1); // nothing yellow shows between the two halves of the moon
  const prev = [t.w - 3, t.w - 2, t.w - 1];
  S.text('Detail', `${f1(t.t.pts)} POINTS IN A ${t.t.result === 'W' ? 'WIN OVER' : t.t.result === 'L' ? 'LOSS TO' : 'TIE WITH'} ${up(F.tn(t.t.opp))}`);
  S.in('Playoff odds', (P) => {
    const tight = pct(t.before).length + pct(t.after).length > 5 ? 92 : 100; P.text('Before', pct(t.before), { max: tight }); P.text('After', pct(t.after), { max: tight }); const bf = P.one('Before'), ar = P.one('Arrow'), af = P.one('After'); if (bf && ar && af) { place(ar, af.b[0] - ar.b[2] - 6, ar.b[1]); place(bf, Math.min(bf.b[0], ar.b[0] - 6 - bf.b[2]), bf.b[1]); for (const o of P.all(/^Odds \d/)) place(o, bf.b[0], o.b[1]); } P.all(/^Odds \d/).forEach((n, i) => P.text(n, pct(O(prev[i])), { max: 100 }));
    const was = P.one('Was'), now = P.one('Now'); const px = (v) => Math.max(18, (346 * v) / 100);
    if (was) {
      was.b[2] = px(t.before);
      if (was.a) { const s = (v) => px(v) / was.b[2]; const K = [[1.6, 0.05], [1.9, s(O(prev[0]))], [3.4, s(O(prev[0]))], [3.8, s(O(prev[1]))], [5.7, s(O(prev[1]))], [6.1, s(O(prev[2]))]]; was.a = { SCALE_X: [[0, 0.05, 0], ...K.map(([a, v]) => [a, v, 3])], TRANSLATION_X: [[0, (-0.95 * was.b[2]) / 2, 0], ...K.map(([a, v]) => [a, (-(1 - v) * was.b[2]) / 2, 3])] }; }
    }
    if (now) { now.b[2] = px(t.after); if (!down && was) { const k = P.root.k.filter((x) => x !== now); k.splice(k.indexOf(was), 0, now); P.root.k = k; } } // the longer bar sits behind
  });
  const ev = beats(F);
  S.all(/^Beat · /).forEach((b, i) => {
    const e = ev[i]; if (!e) { S.drop(b); return; }
    S.in(b, (B) => {
      const two = e.text.includes('\n'); const wkn = B.one('Week'), tx = B.one('Text'); B.text('Week', `WEEK ${e.w}`); if (wkn) wkn.b[1] = two ? 9 : 17; B.text('Text', e.text); if (tx) tx.b[1] = two ? 26 : 35;
      const ph = B.one(/^Photo/) || B.one('Mystery'); if (!ph || (e.q && ph.n === 'Mystery')) return;
      B.drop('?'); if (e.pid) setPhoto(ph, e.pid, F); else setTeamPic(ph, e.opp, F);
    });
  });
  if (!ev.length) S.drop('Lead-up');
  const heads = S.all('Week').concat(S.all(/^Week \d+$/)).filter((n) => n.T?.g[0][2] > 30); heads.forEach((n) => { if (n.n === 'Week') S.text(n, `Week ${t.w}`); });
  heads.filter((n) => n.n !== 'Week').forEach((n, i) => S.text(n, prev[i] >= 1 ? `Week ${prev[i]}` : 'Preseason'));
} };

// ------------------------------------------------------------------ odds, week by week
const ODDS = { id: '5.4', when: (F) => !!F.turn && F.reg.length >= 5, bind(S, F) {
  const { turn: t } = F; const ws = [0, ...F.reg.map((x) => x.week)].filter((w) => F.oddsAt(w) != null); const N = ws[ws.length - 1]; const V = ws.map((w) => F.oddsAt(w));
  const peak = Math.max(...V), fin = V[V.length - 1], top = peak > 50.5 ? 100 : 50; const made = fin >= 99, out = fin <= 1; const down = t.after < t.before; const anim = !!S.one('Reveal cover');
  const X = (w) => 56 + (299.6 * w) / N, Y = (v) => 636 - (v / top) * 212;
  const alive = ws.filter((w, i) => w > 0 && V[i] >= Math.min(20, peak * 0.6)).length; let lock = N; for (let i = ws.length - 1; i >= 0 && V[i] >= 90; i--) lock = ws[i];
  S.text('Title', made ? (Math.min(...V.slice(1)) > 60 ? 'Never in doubt' : 'The long climb') : out ? (peak > 45 ? 'The long goodbye' : 'It was the hope') : 'Still in play');
  S.in('Joke', (J) => J.text('Text', made ? (lock < N ? `Locked in by week ${Math.max(1, lock)}.` : 'It took until the last week.') : out ? (alive ? `The dream lasted ${word(alive).toLowerCase()} week${alive === 1 ? '' : 's'}.` : 'Over before it started.') : `Right now: ${pct(fin)}.`));
  if (!down && S.one('Moon')) { // it got better: the moon moves off and the sun comes out
    const on = (n, a) => { if (n) n.a = { ...n.a, ...a }; }; on(S.one('Moon'), { TRANSLATION_X: [[0, 0, 0], [1.6, 0, 0], [6.2, 380, 3]] }); on(S.one('Sun rays'), { OPACITY: [[0, 0, 0], [3.2, 0, 0], [5.6, 1, 3]] }); on(S.one('Sun disc'), { OPACITY: [[0, 1, 0]] }); on(S.one('Stars'), { OPACITY: [[0, 1, 0], [3, 1, 0], [6.2, 0.1, 3]] });
  }
  const sc = S.all('Scale'); [top, top / 2, 0].forEach((v, i) => sc[i] && S.text(sc[i], `${v}%`, { max: 34 }));
  const C = S.one('Chart'); if (!C) return;
  const marks = [...new Set([Math.max(1, Math.round(N * 0.14)), t.w, Math.round(N * 0.72), N])].sort((a, b) => a - b).filter((w, i, a) => w === t.w || (Math.abs(w - t.w) >= 2 && (w === N || (N - w >= 2 && (!i || w - a[i - 1] >= 2)))));
  C.k.filter((k) => k.n === 'Week').forEach((n, i) => { if (marks[i] == null) { S.drop(n); return; } const hot = marks[i] === t.w; S.text(n, `WK ${marks[i]}`, { max: 60 }); n.b[0] = X(marks[i]) - n.b[2] / 2; n.T.g[0][3] = hot ? '$accent' : '$paper'; n.o = hot ? 1 : 0.8; });
  const cut = ws.indexOf(t.w); const P = ws.map((w, i) => [X(w), Y(V[i])]);
  const seg = (name, pts) => { const L = S.one(name); if (!L) return; if (pts.length < 2) { S.drop(L); return; } L.b = [0, 0, 390, 844]; delete L.p; delete L.sp; L.tp = pathD(pts); };
  seg('Line before', P.slice(0, cut)); seg('Line after', P.slice(cut - 1));
  const dot = S.one('Week 6 dot'); if (dot) dot.b = [X(t.w) - 9, Y(t.after) - 9, 18, 18];
  const co = S.one('Callout');
  if (co) {
    S.in(co, (c) => { c.text('Text', `WEEK ${t.w}`); c.text('Odds', `${pct(t.before)} → ${pct(t.after)}`, { max: 178 }); }); const w = co.k.find((k) => k.n === 'Odds').b[2]; let best = null;
    for (const side of [1, -1]) for (let y = 414; y <= 586; y += 6) { // the emptiest spot near the dot
      const x = side > 0 ? Math.min(X(t.w) + 18, 378 - w) : Math.max(X(t.w) - 18 - w, 56); let room = 99;
      for (let i = 1; i < P.length; i++) for (let u = 0; u <= 1; u += 0.1) { const a = P[i - 1][0] + (P[i][0] - P[i - 1][0]) * u, b = P[i - 1][1] + (P[i][1] - P[i - 1][1]) * u; const dx = Math.max(x - a, 0, a - x - w), dy = Math.max(y - b, 0, b - y - 46); room = Math.min(room, Math.hypot(dx, dy)); }
      const cost = Math.min(room, 16) * 10 - Math.abs(y + 22 - Y(t.after)) * 0.4; if (!best || cost > best.cost) best = { x, y, cost, side };
    }
    if (best) { co.b[0] = best.x; co.b[1] = best.y; if (best.side < 0) for (const k of co.k) k.b[0] = w - k.b[2]; }
  }
  if (!anim) return; // the marker and the cover run along the line together
  const tm = (w) => (w < t.w ? 2.3 + (w / Math.max(1, t.w - 1)) * 2.1 : w === t.w ? 6.1 : 6.9 + ((w - t.w - 1) / Math.max(1, N - t.w - 1)) * 1.12);
  const kx = [[0, 0, 0], [2.3, 0, 0]], ky = [[0, Y(V[0]) - 424, 0], [2.3, Y(V[0]) - 424, 0]]; const key = (time, i) => { kx.push([time, X(ws[i]) - 56, 0]); ky.push([time, Y(V[i]) - 424, 0]); };
  for (let i = 1; i < ws.length; i++) { if (ws[i] === t.w) { key(5.6, i - 1); key(6.1, i); key(6.6, i); } else key(tm(ws[i]), i); }
  S.one('Reveal cover').a.TRANSLATION_X = kx; const a = S.one('Sun marker'), b = S.one('Moon marker'); for (const m of [a, b]) if (m) { m.a.TRANSLATION_X = kx; m.a.TRANSLATION_Y = ky; delete m.a.SCALE_X; delete m.a.SCALE_Y; }
  if (!down && a && b) { const q = a.a.OPACITY; a.a.OPACITY = b.a.OPACITY; b.a.OPACITY = q; }
} };

// ------------------------------------------------------------------ the trade
const TRADE = { id: '5.5', when: (F) => !!F.deal, bind(S, F) {
  const { deal: d, M } = F; const val = (p) => M.seasonPts(p, d.week); const rows = (ps) => [...ps].sort((a, b) => val(b) - val(a)); const got = rows(d.got), gave = rows(d.gave);
  const back = F.back && F.back.trade && !F.back.wasTrade && d.got.includes(F.back.pid) ? F.back : null; if (back) got.sort((a, b) => (b === back.pid) - (a === back.pid));
  const anim = !!S.one('Dak returns'); if (!anim || (F.turn && F.turn.after > F.turn.before)) sunny(S.one('Sun and moon'), true);
  S.text('Title', back ? `Then you traded for ${M.name(back.pid).split(' ')[0]},\n${pl(back.days, 'day')} after cutting him` : `In week ${d.week}, you sent ${F.last(gave[0])}\nand got ${F.last(got[0])}`);
  const side = (name, ps, tot) => S.in(name, (C) => { C.all(/^Player · /).forEach((n, i) => { const p = ps[i]; if (!p) { C.drop(n); return; } C.in(n, (R) => { R.photo(/^Photo/, p); R.text('Name', F.pn(p), { max: 98 }); R.text('Points', `${f1(val(p))} pts`); }); }); C.text('Total', f1(tot)); });
  side('You sent', gave, d.gavePts); side('You got', got, d.gotPts); const fly = S.one('Dak returns'); if (fly) setPhoto(fly, got[0], F);
  const after = F.reg.filter((t) => t.week >= d.week && t.result); const c = (x) => after.filter((t) => t.result === x).length;
  S.text('Statement', `${Math.abs(d.net) < 5 ? 'Call the trade a draw.' : d.net > 0 ? `You won the trade by ${f0(d.net)} points.` : `You lost the trade by ${f0(-d.net)} points.`}\n${d.picks ? `Not counting ${d.t.picks.length ? 'the draft picks' : 'the waiver money'}.` : after.length ? `You went ${rec({ W: c('W'), L: c('L'), T: c('T') })} from then on.` : F.solo ? `You sit ${ord(F.T.place)} of ${M.n}.` : 'Too late to matter.'}`);
  S.text('Collapse', `AVERAGE WEEKLY RANK: ${f1(F.T.arc.firstHalfRank)} FIRST HALF, ${f1(F.T.arc.secondHalfRank)} SECOND HALF`);
} };

// ------------------------------------------------------------------ scoring range
const RANGE = { id: '5.6', when: (F) => F.tws.length >= 2, bind(S, F) {
  const sun = S.one('Sun to ruler'); if (sun) sun.a = { ...sun.a, OPACITY: [[0, 0, 0], [0.35, 1, 0], [2.15, 0, 4]] }; // takes over from the sun or moon on the slide before
  const { T, M } = F; const k = 346 / Math.max(T.ceiling * 1.14, 1); const two = (re, a, v) => S.all(re).filter((n) => n.T).forEach((n) => setRuns(n, [`${a}\n`, f1(v)])); two(/^Floor [\d.]/, 'Floor', T.floor); two(/^Avg/, 'Avg', T.mean); two(/^Ceiling [\d.]/, 'Ceiling', T.ceiling);
  for (const b of S.all('Text')) { if (b.t !== 'FRAME' || !b.b) continue; if (b.b[3] === 26 && b.b[2] > 40) { b.b[0] = T.floor * k; barWidth(b, (T.ceiling - T.floor) * k); } else if (b.b[3] === 38) b.b[0] = T.mean * k - 2; }
  const score = Math.max(0, Math.round(100 - T.cv * 200)); const cr = F.rank((t) => -t.cv); S.text(/^\d+$/, score, { max: 120 }); S.text(/most consistent$/, cr === 1 ? 'Most consistent' : cr === M.n ? 'Least consistent' : `${ord(cr)} most consistent`);
  const pw = F.tws.filter((t) => t.projected > 0); const over = pw.filter((t) => t.pts > t.projected).length; S.text(/^\d+%$/, pw.length ? pct((100 * over) / pw.length) : '–', { max: 120 }); S.text(/ of \d+ weeks$/, pw.length ? `${over} of ${pw.length} weeks` : 'No projections');
  S.in('Projected vs actual', (B) => {
    const kids = B.root.k; const W = kids.filter((n) => /^Week \d+ · /.test(n.n)), P = kids.filter((n) => /^Projected · /.test(n.n)), L = kids.filter((n) => /^Wk \d/.test(n.n)); if (!W.length) return;
    const n = F.tws.length, gap = 318 / n, wd = Math.min(16, gap * 0.62), s = 84 / Math.max(...F.tws.flatMap((t) => [t.pts, t.projected || 0])); const tb = W.find((x) => /beat/.test(x.n)) || W[0], tm = W.find((x) => /missed/.test(x.n)) || W[0]; const made = [];
    const spread = (a, i) => litAt(a[0]) + ((litAt(a[a.length - 1]) - litAt(a[0])) * i) / Math.max(1, n - 1);
    F.tws.forEach((t, i) => {
      const x = 14 + gap * (i + 0.5); const beat = t.pts > (t.projected || 0); const c = clone(beat ? tb : tm); const h = Math.max(2, t.pts * s); c.n = `Week ${t.week} · ${beat ? 'beat' : 'missed'}`; c.b = [x - wd / 2, 134 - h, wd, h * 2]; c.k[0].b = [0, 0, wd, h]; if (c.a) shift(c, spread(W, i) - litAt(c)); made.push(c);
      if (t.projected > 0) { const p = clone(P[0]); p.b = [x - wd / 2 - 2, 134 - t.projected * s, wd + 4, 3]; if (p.a) shift(p, spread(P, i) - litAt(p)); made.push(p); }
      const l = clone(L[0]); l.n = `Wk ${t.week}`; setText(l, t.week, { max: 20 }); l.b[0] = x - l.b[2] / 2; made.push(l);
    });
    B.root.k = [...kids.filter((q) => !W.includes(q) && !P.includes(q) && !L.includes(q)), ...made];
    if (pw.length) { const a = maxBy(pw, (t) => t.pts - t.projected), b = minBy(pw, (t) => t.pts - t.projected); const ph = (t) => `${f0(Math.abs(t.pts - t.projected))} ${t.pts >= t.projected ? 'over' : 'under'} in week ${t.week}`; B.text('Takeaway', `Best: ${ph(a)}.  Worst: ${ph(b)}.`); } else B.text('Takeaway', 'Projections weren’t available for this season.');
  });
} };

export default [STREAKS, ERAS, TURN, ODDS, TRADE, RANGE];
