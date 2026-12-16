// Slides drawn in code rather than exported from the design file: the injury report and the roster timeline.
import { pop, fade, rect, textWidth, setPhoto, setTeamPic, ord, pl, f1, f0, up, rec } from './bindkit.js';

const RI = 'Righteous|Regular', SH = 'Shrikhand|Regular';
/** One text layer. x is its left edge, centre or right edge, depending on `h`. */
function tx(n, s, x, y, size, color = '$ink', { font = RI, h = 'L', max = 999, ls = 0, a, e, o } = {}) {
  s = String(s); const run = (z) => [s.length, font, z, color, 'P110', ls, 0]; const w0 = textWidth(s, run(size)); const z = w0 > max ? Math.max(size * 0.5, (size * max) / w0) : size; const g = run(z); const w = textWidth(s, g); const lines = s.split('\n').length;
  return { n, t: 'TEXT', b: [h === 'C' ? x - w / 2 : h === 'R' ? x - w : x, y + ((size - z) * 1.1) / 2, w, z * 1.1 * lines], T: { s, h, v: 'T', z: 'W', g: [g] }, ...(a && { a }), ...(e && { e }), ...(o && { o }) };
}
const box = (n, x, y, w, h, f, k = [], extra = {}) => ({ n, t: 'FRAME', b: [x, y, w, h], f: f ? [f] : [], k, ...extra });
const rise = (t, d = 18) => ({ ...fade(t), TRANSLATION_Y: [[0, d, 0], [t, d, 0], [t + 0.4, 0, 2]] });
const shade = (c, d = 3) => [['D', c, 1, d, d, 0]];
const circle = (n, x, y, d, f, extra = {}) => ({ n, t: 'ELLIPSE', b: [x, y, d, d], f: [f], ...extra });
/** The slide before this one, fading out; the deck fills it in. */
const before = () => ({ n: 'Before (leaving)', t: 'FRAME', b: [0, 0, 390, 844], c: 1, k: [] });
const scene = (f, k, dur) => ({ dur, sw: 1, root: { n: 'Slide', t: 'FRAME', b: [0, 0, 390, 844], c: 1, f: [f], k: [before(), box('Content', 0, 0, 390, 844, null, k)] } });

// ------------------------------------------------------------------ the injury report
const INJURY = { id: '10.6', drawn: true, when: (F) => F.inj.real && F.M.rids.some((r) => F.inj.team[r].weeks > 1), make(F) {
  const { M, inj } = F; const by = [...M.rids].sort((a, b) => inj.team[b].weeks - inj.team[a].weeks || inj.team[b].pts - inj.team[a].pts); const r = by[0], t = inj.team[r]; const mine = inj.team[F.rid]; const me = r === F.rid; const rank = 1 + M.rids.filter((x) => inj.team[x].weeks > mine.weeks).length;
  const pic = circle('Team', 143, 74, 104, '$paper', { s: ['$ink', 4, 'I'], a: pop(1.7) }); setTeamPic(pic, r, F);
  const k = [
    rect('Panel', -2, -2, 394, 254, '$highlight', { a: { TRANSLATION_Y: [[0, -270, 0], [0.45, -270, 0], [1, 0, 2]] } }), rect('Cross up', 144, 24, 102, 204, '$accent', { r: 14, a: pop(1.1) }), rect('Cross side', 93, 75, 204, 102, '$accent', { r: 14, a: pop(1.25) }), pic,
    tx('Label', me ? 'THE MOST BANGED-UP TEAM? YOU.' : 'THE MOST BANGED-UP TEAM', 195, 274, 13, '$ink', { h: 'C', ls: 'P2', a: rise(2.2) }),
    tx('Answer', F.tn(r), 195, 292, 42, '$ink', { font: SH, h: 'C', max: 346, e: shade('$accent'), a: pop(2.7, 1.6, 0.25) }),
    tx('Fact', `${pl(t.players, 'KEY PLAYER')} HURT. ${pl(t.weeks, 'WEEK')} LOST.${t.pts >= 20 ? ` ABOUT ${f0(t.pts)} POINTS.` : ''}`, 195, 346, 13, '$ink', { h: 'C', ls: 'P2', max: 350, a: rise(3.2) }),
  ];
  if (!me) { const s = mine.weeks ? `YOU LOST ${up(pl(mine.weeks, 'WEEK'))}, ${rank === 1 ? 'TIED FOR THE MOST' : `${up(ord(rank))} MOST`}` : 'YOU LOST NONE. SUSPICIOUS.'; const w = textWidth(s, [s.length, RI, 13, '$paper', 'P110', 0, 0]) + 32; k.push(box('You', 195 - w / 2, 372, w, 28, '$accent', [tx('Yours', s, w / 2, 7, 13, '$paper', { h: 'C' })], { r: 14, a: pop(3.8) })); }
  // the worst in the league, but your own player gets a place if you have one
  const top = inj.dragged.slice(0, 3); const own = inj.dragged.find((d) => d.rid === F.rid); if (own && !top.includes(own)) top[top.length - 1] = own;
  if (top.length) {
    k.push(tx('Second title', 'Hurt, and so was the average', 195, 422, 23, '$ink', { font: SH, h: 'C', max: 346, e: shade('$highlight', 2), a: rise(4.6) }));
    top.forEach((d, i) => {
      const face = circle('Photo', 12, 12, 52, '$primary', { s: ['$highlight', 2, 'I'] }); setPhoto(face, d.pid, F); const you = d.rid === F.rid;
      const row = box(`Row ${i + 1}`, 22, 462 + i * 88, 346, 78, '$ink', [face,
        tx('Name', F.pn(d.pid), 76, 12, 17, '$paper', { max: 150 }), tx('What', `Left week ${d.w} early${d.part ? ` (${d.part})` : ''}`, 76, 34, 12, '$highlight', { max: 152 }), tx('Whose', `${f1(d.pts)} points for ${you ? 'you' : F.st(d.rid)}`, 76, 51, 12, '$paper', { max: 152, o: 0.75 }),
        tx('Before', f1(d.ppg), 259, 17, 19, '$accent', { font: SH, h: 'C' }), tx('After', f1(d.healthy), 315, 17, 19, '$highlight', { font: SH, h: 'C' }), tx('Before label', 'PPG', 259, 46, 10, '$paper', { h: 'C', o: 0.75 }), tx('After label', 'WITHOUT', 315, 46, 10, '$paper', { h: 'C', o: 0.75 })], { r: 6, a: rise(5.1 + i * 0.5) }); k.push(row);
    });
  }
  k.push(tx('Note', `${top.length ? 'PPG with and without games they left hurt. ' : ''}Injury reports via nflverse.`, 195, 462 + Math.max(1, top.length) * 88 + 2, 10.5, '$ink', { h: 'C', max: 346, o: 0.65, a: { OPACITY: [[0, 0, 0], [6.8, 0, 0], [7.1, 0.65, 0]] } }));
  return scene('$paper', k, 7.8);
} };

// ------------------------------------------------------------------ the roster timeline
const weeksOf = (F) => (F.chop ? F.tws.map((t) => t.week) : F.M.weeks); // a chopped team's chart ends with it
function history(F) {
  const { M, T, inj, rid } = F; const W = weeksOf(F); const on = (pid, w) => !!M.tw[rid][w]?.players.includes(pid); const last = W[W.length - 1];
  const how = (pid, w, dir) => { const t = M.done.filter((x) => x[dir]?.[pid] === rid && Math.abs(x.week - w) <= 1).sort((a, b) => Math.abs(a.week - w) - Math.abs(b.week - w))[0]; return t ? (t.type === 'trade' ? 'trade' : 'wire') : null; };
  const lost = inj.team[rid].by; const rows = Object.values(T.agg).map((a) => {
    const cells = W.map((w) => (!on(a.pid, w) ? null : inj.out(a.pid, w) ? 'hurt' : M.tw[rid][w].starters.includes(a.pid) ? 'start' : 'bench')); const spells = []; cells.forEach((c, i) => { if (c && !cells[i - 1]) spells.push([i, i]); else if (c) spells[spells.length - 1][1] = i; });
    const moves = spells.flatMap(([x, y]) => [x > 0 || how(a.pid, W[0], 'adds') === 'trade' ? { i: x, k: how(a.pid, W[x], 'adds') === 'trade' ? 'T' : '+' } : null, y < W.length - 1 ? { i: y + 1, k: how(a.pid, W[y + 1], 'drops') === 'trade' ? 'T' : '×', end: 1 } : null]).filter(Boolean);
    return { pid: a.pid, cells, moves, from: spells[0]?.[0] ?? 99, pts: a.startedPts, size: a.startedPts + (lost[a.pid]?.length || 0) * Math.max(8, inj.healthy(a.pid).v) * 0.6 + (moves.some((m) => m.k === 'T') ? M.seasonPts(a.pid) * 0.15 : 0) };
  }).filter((r) => r.from < 99 && r.size > 0);
  const top = rows.sort((a, b) => b.size - a.size).slice(0, 9).sort((a, b) => a.from - b.from || b.pts - a.pts);
  // the moments that changed it
  const say = []; const L = (p) => F.last(p); const there = (pid, w) => W.includes(w - 1) && on(pid, w - 1); const names = (a) => (a.length > 1 ? `${L(a[0])} +${a.length - 1}` : L(a[0]));
  for (const d of T.tradeDetails) if (d.got.length && d.gave.length) { const s = (a) => [...a].sort((x, y) => M.seasonPts(y) - M.seasonPts(x)); say.push({ w: d.week, kind: 'Trade', s: `${names(s(d.gave))} out, ${names(s(d.got))} in`, v: 120 + M.seasonPts(s(d.got)[0]) * 0.4 }); }
  for (const [pid, ws] of Object.entries(lost)) {
    let run = []; const flush = () => { if (run.length >= 2) { const ir = run.some((w) => ['I', 'P'].includes(inj.out(pid, w))); const p = inj.part(pid, run[0]); say.push({ w: run[0], kind: 'Hurt', word: p === 'illness' ? 'Sick' : inj.real ? 'Hurt' : 'Missed', s: `${L(pid)}${ir ? ' to IR' : ''}${p ? ` (${p})` : ''}, ${pl(run.length, 'week')}${inj.real ? ' missed' : ''}`, v: run.length * Math.max(9, inj.healthy(pid).v) }); } run = []; };
    for (const w of W) { if (ws.includes(w)) run.push(w); else if (!M.onBye(pid, w)) flush(); } flush();
  }
  for (const p of F.pickups.slice(0, 4)) if (p.pts > 25 && !there(p.pid, p.week)) say.push({ w: p.week, kind: 'Added', s: `${L(p.pid)}, ${f1(p.pts)} points for you`, v: p.pts });
  const picked = []; for (const x of say.sort((a, b) => b.v - a.v)) if (picked.length < 5 && picked.filter((y) => y.kind === x.kind).length < 2) picked.push(x); for (const x of say) if (picked.length < 5 && !picked.includes(x)) picked.push(x);
  const drafted = M.picks.filter((p) => p.rid === rid); const kept = drafted.filter((p) => on(p.pid, last)).length;
  return { top, says: picked.sort((a, b) => a.w - b.w), drafted: drafted.length, kept, moves: T.moves, lost: inj.team[rid].weeks };
}

const FILL = { start: '$primary', bench: ['$ink', 0.18], hurt: '$accent' };
const TIMELINE = { id: '13.8', drawn: true, when: (F) => weeksOf(F).length >= 3 && history(F).top.length >= 4, make(F) {
  const { M } = F; const H = history(F); const W = weeksOf(F); const X = 130, cw = 242 / W.length, Y = 162, rh = 34; const t0 = 1.9, per = 4.2 / W.length; const at = (i) => t0 + i * per;
  const place = M.place?.[F.rid]; const k = [
    tx('Title', 'How it came together', 195, 58, 31, '$ink', { font: SH, h: 'C', max: 346, e: shade('$accent'), a: pop(1.1) }),
    tx('Team', `${F.tn(F.rid)} · ${F.chop ? (F.chop.out ? `chopped in week ${F.chop.out}` : 'still alive') : F.solo ? `${f0(F.T.PFall)} points` : rec(F.R)}${place ? ` · ${ord(place)} of ${M.n}` : ''}`, 195, 99, 14, '$ink', { h: 'C', max: 346, a: rise(1.4) }),
  ];
  W.forEach((w, i) => { const r = M.tw[F.rid][w]?.result; const c = X + cw * (i + 0.5); k.push(tx(`Week ${w}`, w, c, 128, 10, '$ink', { h: 'C', o: 0.75, a: { OPACITY: [[0, 0, 0], [at(i), 0, 0], [at(i) + 0.15, 0.75, 0]] } })); if (r) k.push(circle(`Result ${w}`, c - 4, 143, 8, r === 'W' ? '$highlight' : r === 'L' ? '$ink' : '$placeholder', { s: ['$ink', 1.5, 'I'], a: pop(at(i) + 0.1) })); });
  if (!F.solo) k.push(box('Record key', 0, 0, 390, 844, null, [circle('Win', 22, 143, 8, '$highlight', { s: ['$ink', 1.5, 'I'] }), tx('Win label', 'Win', 34, 141, 10.5), circle('Loss', 62, 143, 8, '$ink'), tx('Loss label', 'Loss', 74, 141, 10.5)], { a: fade(1.4) }));
  const label = (p) => { // as short as it can be while no two players look alike
    const same = H.top.filter((o) => o.pid !== p && F.last(o.pid) === F.last(p)); if (!same.length) return F.last(p); const n = same.some((o) => M.name(o.pid)[0] === M.name(p)[0]) ? 3 : 1; return `${M.name(p).slice(0, n)}. ${F.last(p)}`;
  };
  H.top.forEach((r, j) => {
    const y = Y + j * rh; const face = circle('Photo', 22, y + 2, 28, '$primary', { s: ['$ink', 1.5, 'I'], a: pop(1.5 + j * 0.05) }); setPhoto(face, r.pid, F); k.push(rect(`Lane ${j}`, 22, y + rh - 1, 350, 1, ['$ink', 0.12], { a: fade(1.5 + j * 0.05) }), face, tx(`Name ${j}`, label(r.pid), 56, y + 10, 12.5, '$ink', { max: 68, a: fade(1.5 + j * 0.05) }));
    for (let i = 0; i < W.length; i++) {
      const c = r.cells[i]; if (!c) continue; let e = i; while (r.cells[e + 1] === c) e++; const w = (e - i + 1) * cw; const a0 = at(i), a1 = at(e + 1);
      k.push(rect(`${c} ${j}`, X + i * cw, y + 8, w, 17, FILL[c], { a: { OPACITY: [[0, 0, 0], [a0, 0, 0], [a0 + 0.01, 1, 0]], SCALE_X: [[0, 0.01, 0], [a0, 0.01, 0], [a1, 1, 0]], TRANSLATION_X: [[0, -w * 0.495, 0], [a0, -w * 0.495, 0], [a1, 0, 0]] } })); i = e;
    }
    W.forEach((w, i) => { if (r.cells[i] && F.inj.left(r.pid, w)) k.push(circle(`Left early ${j}`, X + (i + 0.5) * cw - 3.5, y + 13, 7, '$accent', { s: ['$paper', 1.5, 'O'], a: pop(at(i) + per) })); });
    for (const m of r.moves) { const x = X + m.i * cw; k.push(box(`Move ${j}`, x - 7, y + 9.5, 14, 14, m.k === '×' ? '$ink' : '$highlight', [tx('Sign', m.k, 7, m.k === 'T' ? 2 : 0.5, m.k === 'T' ? 9 : 12, m.k === '×' ? '$paper' : '$ink', { h: 'C' })], { r: 7, s: ['$ink', 1.2, 'I'], a: pop(at(m.i)) })); }
  });
  const yl = Y + H.top.length * rh + 10; let x = 22; const key = []; const leg = (mark, s) => { key.push(mark(x), tx('Key', s, x + 17, yl, 10, '$ink')); x += 17 + textWidth(s, [s.length, RI, 10, '$ink', 'P110', 0, 0]) + 8; };
  for (const [c, s] of [['start', 'Started'], ['bench', 'Bench or bye'], ['hurt', F.inj.real ? 'Hurt' : 'Missed']]) leg((q) => rect('Swatch', q, yl, 12, 12, FILL[c]), s);
  for (const [c, s] of [['+', 'Added'], ['T', 'Traded'], ['×', 'Cut']]) leg((q) => box('Swatch', q - 1, yl - 1, 14, 14, c === '×' ? '$ink' : '$highlight', [tx('Sign', c, 7, c === 'T' ? 2 : 0.5, c === 'T' ? 9 : 12, c === '×' ? '$paper' : '$ink', { h: 'C' })], { r: 7, s: ['$ink', 1.2, 'I'] }), s);
  const span = x - 8 - 22; for (const n of key) n.b[0] += (346 - span) / 2; k.push(box('Legend', 0, 0, 390, 844, null, key, { a: fade(2) }));
  const end = at(W.length) + 0.2; const yb = yl + 26; const facts = [[H.drafted ? `${H.kept}/${H.drafted}` : `${F.T.uniqueStarters}`, H.drafted ? `DRAFT PICKS ${F.live ? 'STILL HERE' : 'AT THE END'}` : 'STARTERS USED'], [f0(H.moves), H.moves === 1 ? 'ROSTER MOVE' : 'ROSTER MOVES'], [f0(H.lost), `${H.lost === 1 ? 'WEEK' : 'WEEKS'} ${F.inj.real ? 'LOST HURT' : 'MISSED'}`]];
  facts.forEach(([a, b], i) => k.push(box(`Stat ${i}`, 22 + i * 118, yb, 110, 54, '$ink', [tx('Number', a, 55, 5, 24, '$highlight', { font: SH, h: 'C', max: 98 }), tx('Label', b, 55, 35, 9.5, '$paper', { h: 'C', max: 100 })], { r: 6, a: pop(end + i * 0.2) })));
  const ym = yb + 66; const step = Math.min(36, (774 - ym) / Math.max(1, H.says.length));
  H.says.forEach((m, i) => k.push(box(`Moment ${i}`, 22, ym + i * step, 346, step - 6, null, [box('When', 0, 0, 62, step - 8, m.kind === 'Hurt' ? '$accent' : m.kind === 'Trade' ? '$highlight' : '$primary', [tx('W', `WEEK ${m.w}`, 31, (step - 8) / 2 - 6.5, 12, m.kind === 'Trade' ? '$ink' : '$paper', { h: 'C' })], { r: 4 }), tx('What', `${m.word || m.kind}: ${m.s}`, 72, (step - 8) / 2 - 8, 14, '$ink', { max: 272 })], { a: rise(end + 0.8 + i * 0.35) })));
  const s = 'Share my timeline'; const bw = textWidth(s, [s.length, RI, 12.22, '$paper', 'X13', 'X1', 0]) + 32;
  k.push(box('Container', 195 - bw / 2, 785, bw, 45, null, [box('Dots', 0, 0, bw, 6, null, [box('Dot', 0, 0, 6, 6, ['$ink', 0.4], [], { r: 3 }), box('Dot', 11, 0, 18, 6, '$ink', [], { r: 3 })]), box('Button', 0, 14, bw, 31, '$ink', [tx('Share', s, bw / 2, 9, 12.22, '$paper', { h: 'C', ls: 'X1' })], { r: 999 })], { a: fade(1.2) }));
  return scene('$paper', k, end + 3.2);
} };
export default { INJURY, TIMELINE };
