// Slides drawn in code: the ones that are mostly one manager's numbers, plus the openings with something to fill in.
import { pop, fade, rect, textWidth, setPhoto, setTeamPic, clone, word, ord, pl, f1, f0, signed, up, rec } from './bindkit.js';
import { sum, maxBy, minBy } from './model.js';
import { draft, cardSpot } from './slides-c.js';

const RI = 'Righteous|Regular', SH = 'Shrikhand|Regular';
const INK = '$ink', PAPER = '$paper', YEL = '$highlight', RED = '$accent', RUST = '$accent-deep', GREEN = '$primary', BLACK = '#090b0b', SAND = '#e8d9b8';
const LH = { [RI]: 1.24, [SH]: 1.46 };
const run = (s, f, z, c, lh = 0) => [s.length, f, z, c, lh, 0, 0];
const widest = (s, f, z) => Math.max(...s.split('\n').map((l) => textWidth(l, run(l, f, z, INK))));
/** One text layer. x is its left edge, centre or right edge, depending on `h`; y is the top of the line. */
function tx(s, x, y, z0, color = INK, { f = RI, h = 'C', max = 999, a, e, lh, name } = {}) {
  s = String(s); const w0 = widest(s, f, z0); const z = w0 > max ? Math.max(z0 * 0.4, (z0 * max) / w0) : z0; const w = widest(s, f, z); const n = s.split('\n').length; const k = lh || LH[f];
  return { n: name || s.replace(/\n/g, ' ').slice(0, 40), t: 'TEXT', b: [h === 'C' ? x - w / 2 : h === 'R' ? x - w : x, y + ((z0 - z) * k * n) / 2, w, z * k * n], T: { s, h, v: 'T', z: 'W', g: [run(s, f, z, color, lh ? `P${lh * 100}` : 0)] }, ...(a && { a }), ...(e && { e }) };
}
/** Text in a column: wrapped to its width, smaller if it would take too many lines. */
function para(s, x, y, w, z, color, { f = RI, lines = 2, lh = 1.24, h = 'L', ...o } = {}) {
  const wide = (t, q) => textWidth(t, run(t, f, q, color));
  const wrap = (q) => { const out = []; for (const part of s.split('\n')) { let cur = ''; for (const wd of part.split(' ')) { const t = cur ? `${cur} ${wd}` : wd; if (cur && wide(t, q) > w) { out.push(cur); cur = wd; } else cur = t; } out.push(cur); } return out; };
  let q = z, L = wrap(q); while ((L.length > lines || L.some((l) => wide(l, q) > w)) && q > z * 0.6) { q -= 0.5; L = wrap(q); }
  return tx(L.join('\n'), x, y, q, color, { f, h, lh, ...o });
}
const box = (n, x, y, w, h, f, k = [], extra = {}) => ({ n, t: 'FRAME', b: [x, y, w, h], f: f ? [f] : [], k, ...extra });
const disc = (n, x, y, d, f, extra = {}) => ({ n, t: 'ELLIPSE', b: [x, y, d, d], f: [f], ...extra });
const rise = (t, d = 18) => ({ ...fade(t), TRANSLATION_Y: [[0, d, 0], [t, d, 0], [t + 0.4, 0, 2]] });
const slam = (t) => ({ OPACITY: [[0, 0, 0], [t, 0, 0], [t + 0.06, 1, 0]], SCALE_X: [[0, 1.7, 0], [t, 1.7, 0], [t + 0.3, 1, 2]], SCALE_Y: [[0, 1.7, 0], [t, 1.7, 0], [t + 0.3, 1, 2]] });
const slide = (t, dx, d = 0.45) => ({ ...fade(t, 0.12), TRANSLATION_X: [[0, dx, 0], [t, dx, 0], [t + d, 0, 2]] });
const on = (t) => [[0, 0, 0], [t, 0, 0], [t + 0.01, 1, 4]];
/** Bars grow from one end: scaling is about the middle, so they move along as they grow. */
const growX = (t, w, d = 0.5, right = false) => { const m = (right ? 1 : -1) * w * 0.495; return { OPACITY: on(t), SCALE_X: [[0, 0.01, 0], [t, 0.01, 0], [t + d, 1, 2]], TRANSLATION_X: [[0, m, 0], [t, m, 0], [t + d, 0, 2]] }; };
const growY = (t, h, d = 0.45) => ({ OPACITY: on(t), SCALE_Y: [[0, 0.01, 0], [t, 0.01, 0], [t + d, 1, 2]], TRANSLATION_Y: [[0, h * 0.495, 0], [t, h * 0.495, 0], [t + d, 0, 2]] });
const shade = (c, d = 3) => [['D', c, 1, d, d, 0]];
const edge = (c, w) => [c, w, 'I'];
const face = (n, x, y, d, pid, F, base, ring, a) => { const c = disc(n, x, y, d, base, { s: ring, ...(a && { a }) }); setPhoto(c, pid, F); return c; };
const crest = (n, x, y, d, rid, F, ring, a) => { const c = disc(n, x, y, d, PAPER, { s: ring, ...(a && { a }) }); setTeamPic(c, rid, F); return c; };
const art = (F, name) => clone(F.parts[name]);

// ------------------------------------------------------------------ ways in
/** The slide before this one; the deck fills it in. It stays put until it is covered, unless it moves away itself. */
const before = (a) => ({ n: 'Before (leaving)', t: 'FRAME', b: [0, 0, 390, 844], c: 1, k: [], a: a || { OPACITY: [[0, 1, 0], [1.8, 1, 0], [1.81, 0, 4]] } });
const CUT = { OPACITY: [[0, 0, 0], [1.05, 0, 0], [1.06, 1, 4]] };
const scene = (f, k, dur, { over = [], enter = CUT, gone, after = [], under = false } = {}) => {
  const main = box('Slide content', 0, 0, 390, 844, f, k, enter ? { a: enter } : {}); const old = before(gone);
  return { dur, sw: 1.06, root: { n: 'Slide', t: 'FRAME', b: [0, 0, 390, 844], c: 1, f: [f || BLACK], k: under ? [...over, main, old, ...after] : [old, ...over, main, ...after] } };
};
const iris = (n, c, f, t, R = 1180, d = 0.55) => disc(n, c[0] - R / 2, c[1] - R / 2, R, f, { a: { OPACITY: on(t), SCALE_X: [[0, 0.001, 0], [t, 0.001, 0], [t + d, 1, 3]], SCALE_Y: [[0, 0.001, 0], [t, 0.001, 0], [t + d, 1, 3]] } });
const wipes = (F, ...cs) => cs.map((c, i) => ({ n: `Wipe ${i + 1}`, t: 'FRAME', b: [-355, 0, 1100, 844], f: [], k: [{ ...art(F, 'wipe'), b: [0, 0, 1100, 844], f: [c] }], a: { TRANSLATION_X: [[0, -1100, 0], [0.3 + 0.09 * i, -1100, 0], [0.85 + 0.09 * i, 0, 3]] } }));
const sheet = (n, f, t, from = -844) => rect(n, 0, 0, 390, 844, f, { a: { TRANSLATION_Y: [[0, from, 0], [t, from, 0], [t + 0.55, 0, 3]] } });
/** The old slide is knocked loose and drops off the bottom, with the new one already behind it. */
const FALL = (deg) => ({ TRANSLATION_Y: [[0, 0, 0], [0.3, 0, 0], [0.45, -24, 2], [1.05, 960, 1]], ROTATION: [[0, 0, 0], [0.45, 0, 0], [1.05, deg, 1]] });
/** A number that races up to its answer. */
function count(to, x, y, z, color, t, { fmt = f1, from = 0, n = 11, d = 0.07, max = 999, e } = {}) {
  const last = fmt(to); const k = []; let prev = null; const end = t + d * n;
  for (let i = 0; i < n; i++) {
    const s = fmt(from + (to - from) * (1 - (1 - i / n) ** 2)); if (s === prev) continue; prev = s; const a = t + d * i;
    k.push(tx(s, x, y, z, color, { f: SH, max, e, name: `Count ${i}`, a: { OPACITY: [[0, 0, 0], [a, 0, 0], [a + 0.001, 1, 4], [a + d, 1, 0], [a + d + 0.001, 0, 4]] } }));
  }
  k.push(tx(last, x, y, z, color, { f: SH, max, e, name: 'Answer', a: { OPACITY: [[0, 0, 0], [end, 0, 0], [end + 0.001, 1, 4]], SCALE_X: [[0, 1.2, 0], [end, 1.2, 0], [end + 0.25, 1, 2]], SCALE_Y: [[0, 1.2, 0], [end, 1.2, 0], [end + 0.25, 1, 2]] } })); return k;
}
/** The button under a picture made for sharing, with its row of dots. */
function shareRow(s, light, t) {
  const c = light ? PAPER : INK, ink = light ? INK : PAPER; const w = textWidth(s, run(s, RI, 12.2, ink)) + 32;
  return box('Container', 195 - w / 2, 785, w, 45, null, [box('Dots', 0, 0, w, 6, null, [box('Dot', 0, 0, 6, 6, [c, 0.4], [], { r: 3 }), box('Dot', 11, 0, 18, 6, c, [], { r: 3 })]), box('Button', 0, 14, w, 31, c, [tx(s, w / 2, 8, 12.2, ink)], { r: 999 })], { a: fade(t) });
}
const poss = (s) => `${s}${/s$/i.test(s) ? '’' : '’s'}`;
const far = (x) => (Math.round(x) ? f0(x) : f1(x));

// ------------------------------------------------------------------ scoring range
const RANGE = { id: 'range', when: (F) => F.tws.length >= 2, make(F, prev) {
  const pts = F.tws.map((t) => t.pts); const lo = Math.min(...pts), hi = Math.max(...pts), avg = sum(pts) / pts.length; const at = hi > lo ? (avg - lo) / (hi - lo) : 0.5; const ax = 22 + 346 * at; const half = (v) => widest(f1(v), SH, 26); const lx = Math.min(356 - half(hi) - half(avg) / 2, Math.max(34 + half(lo) + half(avg) / 2, ax));
  const proj = F.tws.filter((t) => t.projected > 0); const has = proj.length >= F.tws.length / 2; const line = (t) => (has ? t.projected || 0 : t.median || 0); const beat = (t) => t.pts > line(t); const pool = has ? proj : F.tws; const over = pool.filter(beat).length, of = pool.length; const share = over / of;
  const ruler = art(F, 'ruler'); ruler.b = [0, -52, ruler.b[2], ruler.b[3]];
  const k = [ruler, rect('Seam', 0, 239, 390, 4, RUST), tx('Your scoring range', 195, 240, 33.4, PAPER, { f: SH, max: 346, e: shade(INK), a: slam(1.6) }),
    rect('Track', 22, 308, 346, 22, INK, { r: 11, a: fade(1.9, 0.15) }), rect('Range', 22, 308, 346, 22, YEL, { r: 11, a: growX(2, 346, 0.7) }), rect('Average', ax - 3, 300, 6, 38, PAPER, { r: 3, a: pop(2.45) }),
    tx(f1(lo), 22, 344, 26, PAPER, { f: SH, h: 'L', a: rise(2) }), tx('WORST WEEK', 22, 378, 11, PAPER, { h: 'L', a: rise(2.1) }), tx(f1(avg), lx, 344, 26, PAPER, { f: SH, a: rise(2.4) }), tx('AVERAGE', lx, 378, 11, PAPER, { a: rise(2.5) }), tx(f1(hi), 368, 344, 26, PAPER, { f: SH, h: 'R', a: rise(2.75) }), tx('BEST WEEK', 368, 378, 11, PAPER, { h: 'R', a: rise(2.85) }),
    rect('Chart', 14, 402, 362, 262, INK, { r: 12, a: rise(3.1) }), tx(has ? 'PROJECTED VS. WHAT YOU GOT' : 'YOU VS. A TYPICAL TEAM', 30, 418, 14, PAPER, { h: 'L', max: 330, a: fade(3.35) })];
  [[10, YEL, 'Beat it'], [10, RED, 'Missed'], [14, PAPER, has ? 'Projected' : 'Typical team']].forEach(([w, c, s], i) => { const x = 30 + 76 * i; k.push(rect('Key', x, i < 2 ? 445 : 448, w, i < 2 ? 10 : 3, c, { r: i < 2 ? 2 : 1, a: fade(3.35) }), tx(s, x + w + 5, 442, 12, PAPER, { h: 'L', a: fade(3.35) })); });
  const n = F.tws.length, gap = Math.min(40, 334 / n), w = Math.min(22, gap * 0.71), x0 = 195 - (gap * n) / 2, step = Math.min(0.08, 1.3 / n); const s = 166 / Math.max(1, ...F.tws.flatMap((t) => [t.pts, line(t)]));
  F.tws.forEach((t, i) => {
    const cx = x0 + gap * (i + 0.5), h = Math.max(2, t.pts * s); k.push(rect(`Week ${t.week}`, cx - w / 2, 636 - h, w, h, beat(t) ? YEL : RED, { r: Math.min(3, h / 2), a: growY(4.1 + step * i, h) }));
    if (line(t) > 0) k.push(rect('Line', cx - w / 2 - 2, 634.5 - line(t) * s, w + 4, 3, PAPER, { r: 1, a: fade(3.5 + 0.03 * i, 0.15) })); k.push(tx(t.week, cx, 641, 10, PAPER, { a: fade(3.4, 0.15) }));
  });
  // the verdict types itself
  const say = share >= 0.7 ? 'You kept overdelivering.' : share >= 0.55 ? 'You usually delivered.' : share > 0.45 ? 'You were a coin flip.' : share > 0.25 ? 'You kept underperforming.' : 'You rarely showed up.'; const z = Math.min(21.8, (21.8 * 322) / widest(say, SH, 21.8)); const T0 = 6, per = 0.055, end = T0 + per * say.length; const wide = (j) => widest(say.slice(0, j), SH, z);
  k.push(rect('Card', 14, 680, 362, 92, PAPER, { r: 12, a: rise(5.7) }));
  for (let j = 1; j < say.length; j++) { const a = T0 + per * (j - 1); k.push(tx(say.slice(0, j), 30, 692, z, INK, { f: SH, h: 'L', name: `Typed ${j}`, a: { OPACITY: [[0, 0, 0], [a, 0, 0], [a + 0.001, 1, 4], [a + per, 1, 0], [a + per + 0.001, 0, 4]] } })); }
  k.push(tx(say, 30, 692, z, INK, { f: SH, h: 'L', a: { OPACITY: [[0, 0, 0], [end - per, 0, 0], [end - per + 0.001, 1, 4]] } }), rect('Cursor', 34, 695, 3, 28, RED, { a: { OPACITY: [[0, 0, 0], [5.9, 0, 0], [5.901, 1, 4], [end + 0.4, 1, 0], [end + 0.401, 0, 4], [end + 0.8, 0, 0], [end + 0.801, 1, 4], [end + 1.2, 1, 0], [end + 1.201, 0, 4]], TRANSLATION_X: [[0, 0, 4], [T0 - 0.001, 0, 4], ...Array.from({ length: say.length }, (_, j) => [T0 + per * j, wide(j + 1), 4])] } }));
  k.push(tx(`BEAT ${has ? 'YOUR PROJECTION' : 'THE TYPICAL TEAM'} IN ${over} OF ${of} WEEKS`, 30, 737, 13, RUST, { h: 'L', max: 330, a: rise(end + 0.3) }));
  // the sun spins and stretches into the ruler while the whole view moves up
  const PAN = [0.6, 0, 0.2, 1]; const sun = art(F, 'sunRuler'); sun.a.TRANSLATION_Y = sun.a.TRANSLATION_Y.map((q, i, a) => (i === a.length - 1 ? [q[0], -52, q[2]] : q)); sun.a.OPACITY = [[0, 0, 0], [0.35, 1, 0], ...sun.a.OPACITY.filter((q) => q[0] > 0.35)];
  const bar = ruler.k.find((n) => n.a); bar.a = { OPACITY: [[0, 0, 0], [2.149, 0, 0], [2.15, 1, 4]] }; const tip = bar.k[0].k[bar.k[0].k.length - 1]; tip.a = { OPACITY: on(2.15), TRANSLATION_Y: [[0, -70, 0], [2.15, -70, 0], [2.45, 0, 1], [2.56, -9, 2], [2.68, 0, 1]] };
  return scene(RUST, k, end + 1.9, { enter: { TRANSLATION_Y: [[0, -846, 0], [0.45, -846, 0], [1.25, 0, PAN]] }, gone: { TRANSLATION_Y: [[0, 0, 0], [0.45, 0, 0], [1.25, 846, PAN]] }, after: [sun] });
} };

// ------------------------------------------------------------------ best week, worst week
const played = (F) => F.tws.filter((t) => t.pts > 0 && t.starters.length);
const WEEKS = { id: 'weeks', when: (F) => played(F).length >= 2, make(F) {
  const { M } = F; const best = maxBy(played(F), (t) => t.pts), worst = minBy(played(F), (t) => t.pts);
  const half = (t, left) => {
    const c = left ? 97.5 : 292.5, x = left ? 0 : 195; const ink = left ? INK : PAPER, hot = left ? INK : RED; const how = t.result === 'W' ? `WON BY ${far(t.pts - t.oppPts)}` : t.result === 'L' ? `LOST BY ${far(t.oppPts - t.pts)}` : t.result === 'T' ? 'TIED' : `${up(ord(t.rank))} THAT WEEK`;
    const team = t.starters.filter((p) => p && p !== '0').slice(0, 14); const n = team.length, P = Math.min(65, 585 / n), d = Math.min(46, P - 8); const top = maxBy(team, (p) => M.ptsOf(p, t.week)); const q = 7 * (d / 46);
    const k = [rect('Half', x, 0, 195, 844, left ? YEL : BLACK), tx(left ? 'Best week' : 'Worst week', c, 60, 27, ink, { f: SH, max: 176 }), ...count(t.pts, c, 92, 52, hot, 1.1, { max: 172, e: left ? shade(RED, 2) : undefined }), tx(`WEEK ${t.week} · ${how}`, c, 164, 12, ink, { max: 180, a: rise(2.1) })];
    team.forEach((p, i) => {
      const y = 203 + P * i, t0 = 2.4 + Math.min(0.14, 1.26 / n) * i; const a = () => slide(t0, left ? -40 : 40, 0.4); if (p === top) k.push(rect('Top scorer', x + 8, y - q, 179, d + 2 * q, left ? PAPER : GREEN, { r: 10, a: pop(left ? 4 : 4.15) }));
      k.push(face('Photo', x + 15, y, d, p, F, left ? GREEN : INK, edge(p === top ? RED : left ? INK : PAPER, 2), a()), tx(F.pn(p), x + 22 + d, y + d * 0.04, P < 50 ? 12 : 14, ink, { h: 'L', max: 160 - d, a: a() }), tx(f1(M.ptsOf(p, t.week)), x + 22 + d, y + d * 0.4, (21 * d) / 46, ink, { f: SH, h: 'L', a: a() }));
    });
    const from = left ? -844 : 844; return box(left ? 'Best half' : 'Worst half', 0, 0, 390, 844, null, k, { a: { TRANSLATION_Y: [[0, from, 0], [0.3, from, 0], [0.9, 0, 3]] } });
  };
  return scene(null, [half(best, true), half(worst, false)], 6, { enter: null });
} };

// ------------------------------------------------------------------ best and worst pick
const WINDOW = 14;
const auction = (F) => draft(F)[0]?.cost != null;
const bestPick = (F) => maxBy(draft(F), (p) => p.value + p.pts / 1e4), worstPick = (F) => minBy(draft(F), (p) => p.value + p.pts / 1e4);
function pickSlide(F, good) {
  const p = good ? bestPick(F) : worstPick(F); const $ = auction(F); const dist = (q) => ($ ? p.cost - q.cost || 0 : q.pick - p.pick); const all = F.L.draftValues.filter((q) => q.rid !== F.rid && q.pid !== p.pid);
  const near = good ? all.filter((q) => ($ ? dist(q) <= 0 && dist(q) >= -WINDOW : dist(q) < 0 && dist(q) >= -WINDOW) && q.pts < p.pts).sort((a, b) => a.pts - b.pts) : all.filter((q) => ($ ? dist(q) >= 0 && dist(q) <= WINDOW : dist(q) > 0 && dist(q) <= WINDOW) && q.pts > p.pts).sort((a, b) => b.pts - a.pts); const alt = near.slice(0, 3);
  const plate = good ? YEL : PAPER; const at = (q) => ($ ? `$${q.cost}` : `PICK ${q.pick}`);
  const stat = (x, v, label, t) => [rect('Plate', x, 350, 166, 88, plate, { r: 8, s: edge(INK, 3), a: pop(t) }), tx(v, x + 83, 354, 42, INK, { f: SH, max: 146, a: pop(t) }), tx(label, x + 83, 412, 13, INK, { a: pop(t) })];
  const roll = good ? null : { TRANSLATION_Y: [[0, -300, 0], [1.1, -300, 0], [1.45, 0, 1], [1.57, -18, 2], [1.69, 0, 1]], ROTATION: [[0, -30, 0], [1.1, -30, 0], [1.69, 0, 2]] };
  const k = [art(F, good ? 'raysBest' : 'raysWorst'), tx(good ? 'YOUR BEST PICK' : 'YOUR WORST PICK', 195, 62, 18, good ? YEL : RED, { a: rise(1.3) }), face('Photo', 115, 100, 160, p.pid, F, good ? YEL : RUST, edge(good ? YEL : RED, 6), roll), tx(F.fn(p.pid), 195, 270, 46, PAPER, { f: SH, max: 350, e: shade(RED), a: slam(1.6) }), ...stat(24, $ ? `$${p.cost}` : p.pick, $ ? 'PRICE' : 'PICK', 2.1), ...stat(200, f1(p.pts), 'SEASON POINTS', 2.35)];
  if (alt.length) {
    k.push(tx(good ? 'Traps you didn’t fall for' : 'You could have had', 195, 462, 26, PAPER, { f: SH, max: 346, a: slam(3.1) }), tx(good ? ($ ? 'OTHER TEAMS PAID THE SAME OR MORE' : 'SOMEBODY ELSE TOOK THEM RIGHT BEFORE') : $ ? 'THEY WENT FOR THE SAME OR LESS' : `STILL ON THE BOARD, GONE WITHIN ${WINDOW} PICKS`, 195, 504, 13, good ? YEL : RED, { max: 346, a: rise(3.4) }));
    alt.forEach((q, i) => k.push(box('Alternative', 139 + (i - (alt.length - 1) / 2) * 121, 534, 112, 196, good ? PAPER : YEL, [tx(at(q), 56, 12, 13, INK), face('Photo', 22, 34, 68, q.pid, F, GREEN, edge(INK, 2)), tx(F.pn(q.pid), 56, 110, 15, INK, { max: 98 }), tx(f1(q.pts), 56, 128, 28, good ? RED : INK, { f: SH, max: 98 }), tx('POINTS', 56, 171, 11, INK)], { r: 10, s: edge(INK, 3), a: rise(3.7 + 0.25 * i, 60) })));
  } else k.push(para(good ? `${ord(p.ptsRank)} in points among everyone drafted.` : 'Nobody nearby did better. A small mercy.', 195, 540, 310, 28, PAPER, { f: SH, h: 'C', lines: 3, lh: 1.25, a: rise(3.1) }));
  return { k, p };
}
const picks = (F) => draft(F).length >= 5;
const BEST = { id: 'best-pick', when: picks, make(F, prev) {
  const { k, p } = pickSlide(F, true); const from = prev === '7.1' ? cardSpot(F, p.pid) : null; const c = from || [195, 420]; let after = [];
  if (from) { const z = 44 / 160; const T = (a, b) => [[0, a, 0], [0.3, a, 0], [1.02, b, 3]]; after = [face('Flying photo', 115, 100, 160, p.pid, F, YEL, edge(YEL, 6), { OPACITY: [[0, 0, 0], [0.29, 0, 0], [0.3, 1, 4], [1.07, 1, 0], [1.08, 0, 4]], TRANSLATION_X: T(c[0] - 195, 0), TRANSLATION_Y: T(c[1] - 180, 0), SCALE_X: T(z, 1), SCALE_Y: T(z, 1) })]; }
  return scene(GREEN, k, 5.8, { over: [iris('Iris', c, GREEN, 0.35, 1900)], after });
} };
const WORST = { id: 'worst-pick', when: (F) => picks(F) && worstPick(F).value < 0 && worstPick(F).pid !== bestPick(F).pid, make: (F) => scene(BLACK, pickSlide(F, false).k, 5.8, { enter: null, gone: FALL(-14), under: true }) };

// ------------------------------------------------------------------ your trades, biggest gap first
const deals = (F) => (F.L._deals = F.L._deals || (F.L.trades || []).filter((d) => d.sides.length === 2 && d.sides.every((s) => s.got.length) && !d.t.picks.length && !d.t.faab).map((d) => ({ week: d.week, sides: d.sides, gap: Math.abs(d.sides[0].pts - d.sides[1].pts) })).sort((a, b) => b.gap - a.gap));
const mineIn = (F, d) => d.sides.some((s) => s.rid === F.rid);
const myDeals = (F) => deals(F).filter((d) => mineIn(F, d));
const TRADES = { id: 'trades', when: (F) => myDeals(F).length > 0, make(F) {
  const { M } = F; const D = myDeals(F).slice(0, 5), [lead, ...rest] = D; const val = (d, p) => M.seasonPts(p, d.week); const sorted = (d, s) => [...s.got].sort((x, y) => val(d, y) - val(d, x));
  const you = (d) => d.sides.find((s) => s.rid === F.rid), them = (d) => d.sides.find((s) => s.rid !== F.rid); // you are always on the left
  const share = (a, b) => { const A = Math.max(a, 0), B = Math.max(b, 0); return A + B ? Math.min(0.94, Math.max(0.06, A / (A + B))) : 0.5; };
  const L = you(lead), R = them(lead), tie = L.pts === R.pts, win = L.pts >= R.pts ? L : R, right = win === R; const won = (s) => s === win && !tie; const wl = 330 * share(L.pts, R.pts), wr = 330 - wl;
  const most = Math.min(4, Math.max(L.got.length, R.got.length)); const tall = (h) => 176 + h * most; const rich = tall(48) + rest.length * 96 <= 636, step = rich ? 48 : 22, H = rich ? tall(48) : tall(22) - 4; const y0 = 136 + Math.max(0, (622 - H - rest.length * 96) / 3);
  const list = (s, r) => { const a = sorted(lead, s), over = a.length > most, show = over ? a.slice(0, most - 1) : a; const side = { h: r ? 'R' : 'L' };
    return [...show.flatMap((p, i) => { const y = 134 + step * i, t = 3 + 0.08 * i; return rich ? [face('Player', r ? 310 : 14, y, 38, p, F, GREEN, edge(won(s) ? YEL : PAPER, 2), pop(t)), tx(F.pn(p), r ? 302 : 60, y, 15, PAPER, { ...side, max: 112, a: rise(t) }), tx(`${f1(val(lead, p))} PTS`, r ? 302 : 60, y + 20, 12, YEL, { ...side, a: rise(t + 0.05) })] : [tx(F.pn(p), r ? 348 : 14, y - 4, 15, PAPER, { ...side, max: 158, a: rise(t) })]; }),
      ...(over ? [tx(`+${a.length - show.length} more`, r ? 348 : 14, 130 + step * show.length + (rich ? 12 : 0), 15, PAPER, { ...side, a: rise(3.3) })] : [])]; };
  const side = (s, r) => [crest('Team', r ? 305 : 15, 37, 42, s.rid, F, edge(won(s) ? YEL : PAPER, 3), pop(2.05)), tx(r ? `${F.st(s.rid)} got` : 'You got', r ? 296 : 66, 36, 13, PAPER, { h: r ? 'R' : 'L', max: 108 }), tx(f1(s.pts), r ? 296 : 66, 49, 32, won(s) ? YEL : PAPER, { f: SH, h: r ? 'R' : 'L', max: 110, a: slam(r ? 2.5 : 2.3) }), ...list(s, r)];
  const c = [tx(`${rest.length ? 'THE BIG ONE · ' : ''}WEEK ${lead.week}`, right ? 14 : 348, 12, 13, YEL, { h: right ? 'L' : 'R' }), ...side(L, false), ...side(R, true), rect('Bar', 14, 102, wl, 16, won(L) ? YEL : RED, { r: 4, a: growX(2.5, wl, 0.6) }), rect('Bar', 18 + wl, 102, wr, 16, won(R) ? YEL : RED, { r: 4, a: growX(2.5, wr, 0.6, true) })];
  if (!tie) c.push(tx('WINNER', right ? 348 : 14, 12, 13, YEL, { h: right ? 'R' : 'L', a: pop(3.3) }));
  const g = lead.gap, w = right ? F.st(R.rid) : 'You'; c.push(tx(g < 5 ? 'Call it a draw.' : g < 50 ? `Close, but ${right ? w : 'you'} won it by ${f1(g)}.` : g < 120 ? `${w} won it by ${f1(g)}.` : `Robbery. ${w} won it by ${f1(g)}.`, 181, H - 37, 16, PAPER, { f: SH, max: 330, a: rise(3.6) }));
  const k = [tx('Who got scammed?', 195, 50, 33.4, PAPER, { f: SH, max: 349, e: shade(RED), a: slam(1.15) }), tx('POINTS SINCE THE TRADE, BOTH SIDES', 195, 106, 13, YEL, { a: rise(1.5) }), box('Trade 1', 14, y0, 362, H, GREEN, c, { r: 12, s: edge(YEL, 3), a: rise(1.8) })];
  rest.forEach((d, i) => {
    const a = you(d), b = them(d), up1 = a.pts >= b.pts, q = 330 * share(a.pts, b.pts); const who = (s) => { const p = sorted(d, s); return p.length > 1 ? `${F.last(p[0])} +${p.length - 1}` : F.last(p[0]); }; const at = slide(4 + 0.18 * i, i % 2 ? 390 : -390);
    k.push(box(`Trade ${i + 2}`, 14, y0 + H + 12 + 96 * i, 362, 84, GREEN, [tx(`WEEK ${d.week}`, 181, 8, 11, YEL), tx('You', 14, 10, 14, PAPER, { h: 'L', max: 94 }), tx(who(a), 14, 30, 12, YEL, { h: 'L', max: 94 }), tx(F.st(b.rid), 348, 10, 14, PAPER, { h: 'R', max: 94 }), tx(who(b), 348, 30, 12, YEL, { h: 'R', max: 94 }), tx(f0(a.pts), 172, 19, 24, up1 ? YEL : PAPER, { f: SH, h: 'R', max: 60 }), tx(f0(b.pts), 190, 19, 24, up1 ? PAPER : YEL, { f: SH, h: 'L', max: 60 }), rect('Bar', 14, 58, q, 14, up1 ? YEL : RED, { r: 4 }), rect('Bar', 18 + q, 58, 330 - q, 14, up1 ? RED : YEL, { r: 4 })], { r: 12, a: at }));
  });
  return scene(INK, k, 5.6 + 0.18 * rest.length, { over: wipes(F, YEL, RED, INK) });
} };

// ------------------------------------------------------------------ roster age
const HOME = { id: 'home', when: (F) => !!F.prof.avgAge, make(F) {
  const n = F.M.n; const r = F.rank((_, x) => F.C.prof[x].avgAge || 0); const old = r <= n / 2, q = old ? r : n + 1 - r; const mid = r > n / 3 && r <= (2 * n) / 3; const grow = [[0, 0.4, 0], [1.1, 0.4, 0], [1.5, 1, 2]];
  const k = [rect('Panel', 0, 0, 390, 290, GREEN), disc('Glow', 100, 85, 190, INK, { a: { ...fade(1.1, 0.1), SCALE_X: grow, SCALE_Y: grow } }), art(F, 'hourglass'),
    tx(mid ? 'YOUR ROSTER IS HAVING A' : 'YOUR ROSTER IS A', 195, 306, 18, INK, { a: rise(1.9) }), tx(mid ? 'Midlife\ncrisis' : r <= n / 3 ? 'Retirement\nhome' : 'Daycare\ncenter', 195, 336, 58.1, INK, { f: SH, lh: 1, max: 350, e: shade(RED), a: slam(2.9) }), ...count(F.prof.avgAge, 195, 462, 100, RED, 3.4, { from: 21, d: 0.09, max: 350, e: shade(INK, 4) }), tx('AVERAGE AGE', 195, 606, 20, INK, { a: rise(4.49) })];
  const gap = 294 / Math.max(1, n - 1), d = Math.min(16, gap - 4); for (let i = 0; i < n; i++) if (i + 1 !== r) k.push(disc('Team', 48 + gap * i - d / 2, 672 - d / 2, d, GREEN, { a: pop(4.79 + (0.6 * i) / n) })); k.push(disc('You', 48 + gap * (r - 1) - 15, 657, 30, RED, { s: edge(INK, 3), a: pop(5.49) }));
  k.push(tx('OLDEST', 30, 698, 12, INK, { h: 'L', a: rise(4.79) }), tx('YOUNGEST', 360, 698, 12, INK, { h: 'R', a: rise(4.79) }), tx(q === 1 ? `The ${old ? 'oldest' : 'youngest'} of ${n}` : `${ord(q)} ${old ? 'oldest' : 'youngest'} of ${n}`, 195, 718, 24, INK, { f: SH, a: slam(6.09) }));
  return scene(PAPER, k, 7.4, { over: [sheet('Sand 1', RED, 0.3), sheet('Sand 2', GREEN, 0.4), sheet('Sand 3', PAPER, 0.5)] });
} };

// ------------------------------------------------------------------ where you stand
const PLACE = { QB: 'quarterback', RB: 'running back', WR: 'receiver', TE: 'tight end', K: 'kicker', DEF: 'defense' };
const spots = (F) => Object.keys(PLACE).filter((p) => F.posVs.some((x) => x.pos === p));
const STAND = { id: 'standing', when: (F) => spots(F).length >= 3 && F.M.n >= 4, make(F) {
  const { M, C } = F; const P = spots(F), n = P.length; const gap = Math.min(74, 372 / n), w = gap - 10, x0 = 195 - (gap * n) / 2 + gap / 2; const top = 200, low = 540; const dots = [], you = [], mine = [];
  const k = [tx('Where you stand', 195, 46, 38.9, PAPER, { f: SH, max: 349, e: shade(RED), a: slam(1.1) }), tx('POINTS BY POSITION, EVERY TEAM IN THE LEAGUE', 195, 110, 13, YEL, { max: 350, a: rise(1.4) })];
  P.forEach((p, i) => {
    const c = x0 + gap * i; const v = M.rids.map((r) => ({ r, v: C.prof[r].byPos[p] || 0 })).sort((a, b) => b.v - a.v); const hi = v[0].v, lo = v[v.length - 1].v; const Y = (x) => (hi > lo ? top + ((hi - x) / (hi - lo)) * (low - top) : (top + low) / 2); const me = v.find((x) => x.r === F.rid); mine.push({ p, rank: 1 + v.filter((x) => x.v > me.v).length, x: c, y: Y(me.v), v: me.v });
    k.push(rect(`${p} column`, c - w / 2, 142, w, 430, INK, { r: 12, a: growY(1.6 + 0.1 * i, 430) }), tx(p, c, 152, 20, YEL, { max: w - 8, a: rise(1.8 + 0.1 * i) }));
    v.filter((x) => x.r !== F.rid).forEach((x, j, ot) => { const y = Y(x.v), t = 2.2 + 0.12 * i + (0.5 * (ot.length - j)) / ot.length; dots.push(disc('Team', c - 6.5, y - 6.5, 13, PAPER, { a: { ...fade(t, 0.05), TRANSLATION_Y: [[0, 170 - y, 0], [t, 170 - y, 0], [t + 0.4, 0, 1], [t + 0.48, -5, 2], [t + 0.56, 0, 1]] } })); });
  });
  const bestAt = [...mine].sort((a, b) => a.rank - b.rank || b.v - a.v)[0], badAt = [...mine].sort((a, b) => b.rank - a.rank)[0];
  mine.forEach((m, i) => {
    const t = 3.9 + 0.3 * i; const nx = mine[i + 1]; if (nx) { dots.push({ n: 'Your line', t: 'VECTOR', b: [0, 0, 390, 844], tp: `M${m.x.toFixed(1)} ${m.y.toFixed(1)} L${nx.x.toFixed(1)} ${nx.y.toFixed(1)}`, s: [RED, 4, 'C', 0, 'ROUND'], a: { OPACITY: on(t + 0.05), PATH_TRIM_END: [[0, 0, 0], [t + 0.05, 0, 0], [t + 0.35, 1, 0]] } }); }
    you.push(crest('You', m.x - 19, m.y - 19, 38, F.rid, F, edge(RED, 4), pop(t))); k.push(tx(ord(m.rank), m.x, 580, 24, m === bestAt ? YEL : PAPER, { f: SH, max: gap - 6, a: slam(t + 0.1) }), tx(f0(m.v), m.x, 616, 13, PAPER, { a: rise(t + 0.2) }));
  });
  const t = 4.2 + 0.3 * n; const good = bestAt.rank === 1 ? `Nobody beat your ${PLACE[bestAt.p]}${bestAt.p === 'DEF' ? '' : 's'}.` : bestAt.rank <= M.n / 2 ? `Best at ${PLACE[bestAt.p]}.` : `Least bad at ${PLACE[bestAt.p]}.`;
  k.push(...dots, ...you, tx('YOUR POINTS', 195, 637, 11, PAPER, { a: rise(t - 0.2) }), rect('Statement', 24, 666, 342, 96, PAPER, { r: 10, a: rise(t) }), tx(good, 195, 676, 25, INK, { f: SH, max: 316, a: slam(t + 0.3) }), tx(`${up(ord(badAt.rank))} OF ${M.n} AT ${up(PLACE[badAt.p])}`, 195, 726, 15, RED, { max: 316, a: rise(t + 0.6) }));
  return scene(GREEN, k, t + 2, { enter: { TRANSLATION_Y: [[0, 844, 0], [0.3, 844, 0], [1, 0, 3]] }, gone: { TRANSLATION_Y: [[0, 0, 0], [0.3, 0, 0], [1, -844, 3]] } });
} };

// ------------------------------------------------------------------ where the points came from
function sources(F) {
  if (F._src) return F._src; const { M } = F, s = M.ss; const v = {}; const add = (k, x) => { if (x) v[k] = (v[k] || 0) + x; }; let total = 0;
  for (const t of F.tws) for (const p of t.starters) {
    if (!p || p === '0') continue; const pts = M.ptsOf(p, t.week), pos = M.pos(p); total += pts; if (pos === 'K') { add('Your kicker', pts); continue; } if (pos === 'DEF') { add('Your defense', pts); continue; } if (['DL', 'LB', 'DB'].includes(pos)) { add('Your defenders', pts); continue; }
    const st = M.statRow[t.week]?.[p]?.stats || {}; const g = (k) => (st[k] || 0) * (s[k] || 0); const yac = Math.min(Math.max(0, st.rec_yar || 0), Math.max(0, st.rec_yd || 0)) * (s.rec_yd || 0); const each = (s.rec || 0) + (pos === 'TE' ? s.bonus_rec_te || 0 : pos === 'RB' ? s.bonus_rec_rb || 0 : pos === 'WR' ? s.bonus_rec_wr || 0 : 0);
    add('Touchdowns', g('pass_td') + g('rush_td') + g('rec_td')); add('Passing yards', g('pass_yd')); add('Rushing yards', g('rush_yd')); add('Yards after the catch', yac); add('Catches: yards in the air', g('rec_yd') - yac); add(pos === 'RB' ? 'Catches by RBs' : 'Catches by WRs and TEs', (st.rec || 0) * each); add('First downs', g('rush_fd') + g('rec_fd') + g('pass_fd')); add('Completions', g('pass_cmp')); add('Turnovers', g('pass_int') + g('fum_lost'));
  }
  const all = Object.entries(v).filter(([, x]) => Math.abs(x) >= 1).sort((a, b) => b[1] - a[1]); const neg = all.filter((x) => x[1] < 0).slice(-1), pos = all.filter((x) => x[1] > 0); const rows = [...pos.slice(0, 9 - neg.length), ...neg]; return (F._src = { v, rows, total, other: total - sum(rows.map((x) => x[1])) });
}
const SOURCES = { id: 'sources', when: (F) => F.M.hasStats && sources(F).rows.length >= 5, make(F) {
  const { v, rows, total, other } = sources(F); const n = rows.length, P = Math.min(72, 558 / n), y0 = 154 + (558 - P * n) / 2, most = rows[0][1]; const get = (k) => v[k] || 0; const kick = get('Your kicker'), rb = get('Catches by RBs');
  const k = [tx('Where your points\ncame from', 195, 48, 35.1, YEL, { f: SH, lh: 1.15, max: 350, e: shade(RED), a: slam(1.15) })];
  rows.forEach(([name, x], i) => { const y = y0 + P * i, t = 1.7 + (2.56 * (n - 1 - i)) / Math.max(1, n - 1); const w = Math.max(6, (316 * Math.abs(x)) / most); k.push(tx(i + 1, 31, y + 2, 24, YEL, { f: SH, a: pop(t) }), tx(name, 54, y + 1, 15, PAPER, { h: 'L', a: rise(t) }), tx(x < 0 ? `−${f0(-x)}` : f0(x), 370, y - 13, 26, x < 0 ? RED : PAPER, { f: SH, h: 'R', a: slam(t + 0.3) }), rect('Track', 54, y + 26, 316, 16, GREEN, { r: 5, a: fade(t, 0.15) }), rect('Bar', 54, y + 26, w, 16, x < 0 || name === 'Your kicker' ? RED : YEL, { r: 5, a: growX(t + 0.05, w) })); });
  const yac = get('Yards after the catch'), air = get('Catches: yards in the air'), ru = get('Rushing yards'), pa = get('Passing yards'), D = Math.max(get('Your defense'), get('Your defenders')); const pct = Math.round((100 * most) / total);
  const air2 = rows[0][0].startsWith('Catches: yards') ? 'Yards in the air' : rows[0][0]; const line = kick / total >= 0.08 && pct < 28 ? `Your kicker scored 1 of every ${Math.round(total / kick)} points.` : pct < 22 && air && yac > air ? 'Short throws, long runs after.' : `${air2}: ${pct}% of everything you scored.`;
  k.push(tx(line, 195, 720, 17, PAPER, { f: SH, max: 350, a: slam(5.2) }), tx(`${Math.round(Math.abs(other)) ? `${other > 0 ? 'PLUS' : 'MINUS'} ${f0(Math.abs(other))} FROM EVERYTHING ELSE. ` : ''}TOTAL ${f0(total)}.`, 195, 752, 12, YEL, { max: 350, a: rise(5.6) }));
  return scene(INK, k, 7, { over: wipes(F, YEL, RED, INK) });
} };

// ------------------------------------------------------------------ superlatives
function awards(F) {
  if (F.L._sup) return F.L._sup; const { M, C } = F; const so = C.social, A = C.all; const out = []; const top = (f) => maxBy(M.rids, f); const add = (name, r, why) => { if (r != null && out.length < 5) out.push({ name, r, why }); }; const as = so.assassin;
  add('MAIN CHARACTER', so.mainCharacter, 'In all the drama'); if (so.mostGenerous != null && so.given[so.mostGenerous] > 20) add('SANTA CLAUS', so.mostGenerous, `Let go of ${f0(so.given[so.mostGenerous])} points`);
  if (as && as.drop > 0.15) add('PLAYOFF ASSASSIN', as.assassin, (f) => `${as.after <= 0.1 && !M.playoffTeams.has(as.victim) ? 'Ended' : 'Nearly ended'} ${as.victim === f.rid ? 'your' : poss(f.st(as.victim))} season in week ${as.w}`);
  const hurt = top((r) => F.inj.team[r].weeks); if (F.inj.real && F.inj.team[hurt].weeks > 1) add('MOST INJURED', hurt, `${F.inj.team[hurt].weeks} player weeks lost`);
  const g = top((r) => A[r].garbage || 0); if ((A[g].garbage || 0) >= 5) add('GARBAGE-TIME KING', g, `${f0(A[g].garbage)} points when it was already over`);
  const tr = top((r) => A[r].tradeDetails.length); if (A[tr].tradeDetails.length >= 2) add('DEAL ADDICT', tr, `${A[tr].tradeDetails.length} trades, no regrets`);
  const be = top((r) => A[r].leftBehind || 0); if (F.kind.lineups && A[be].leftBehind > 50) add('BEST BENCH', be, `${f0(A[be].leftBehind)} points left sitting on it`); const wa = top((r) => A[r].waiverCount); if (A[wa].waiverCount >= 5) add('WINDOW SHOPPER', wa, `${A[wa].waiverCount} waiver pickups`);
  return (F.L._sup = out);
}
const CARDS = [[YEL, INK, INK], [RED, PAPER, INK], [INK, PAPER, YEL], [GREEN, PAPER, YEL], [RUST, PAPER, YEL]];
const SUPER = { id: 'superlatives', when: (F) => awards(F).length >= 3, make(F) {
  const a = awards(F); const y0 = 122 + (5 - a.length) * 48; const k = [tx('Superlatives', 195, 42, 46, INK, { f: SH, max: 346, e: shade(RED), a: slam(1.15) })];
  a.forEach((w, i) => { const [bg, ink, lab] = CARDS[i], t = 1.6 + 0.75 * i, dx = i % 2 ? 420 : -420; const why = typeof w.why === 'function' ? w.why(F) : w.why; k.push(box('Award card', 18, y0 + 130 * i, 354, 120, bg, [crest('Team', 16, 22, 76, w.r, F, edge(bg === YEL ? INK : PAPER, 3), pop(t + 0.3)), tx(w.name, 106, 18, 14, lab, { h: 'L', a: rise(t + 0.35) }), tx(w.r === F.rid ? 'You!' : F.tn(w.r), 106, 33, 27, ink, { f: SH, h: 'L', max: 236, a: slam(t + 0.45) }), tx(why, 106, 80, 15, ink, { h: 'L', max: 236, a: rise(t + 0.6) })], { r: 12, s: edge(INK, 3), a: { TRANSLATION_X: [[0, dx, 0], [t, dx, 0], [t + 0.4, 0, 2]], ROTATION: [[0, -dx / 42, 0], [t, -dx / 42, 0], [t + 0.4, 0, 2]] } })); });
  return scene(PAPER, k, 3 + 0.75 * a.length, { enter: null, gone: FALL(11), under: true });
} };

// ------------------------------------------------------------------ share: the front page
function news(F) {
  const { T, M } = F; const full = F.tn(F.rid).replace(/[^\p{L}\p{N} .’'&-]/gu, '').trim(); const me = up(full && full.length <= 14 ? full : F.st(F.rid)), g = Math.ceil(F.gapWins); const place = `${ord(T.place)} of ${M.n}`; let head;
  if (F.champ) head = `${me} RULES\nTHEM ALL`; else if (F.chop) head = F.chop.out ? `${me} CHOPPED\nIN WEEK ${F.chop.out}` : `${me} STILL\nSTANDING`; else if (F.solo) head = `${me} ${F.over ? 'ENDS UP' : 'SITS'}\n${up(place)}`; else if (!F.regDone) head = T.place <= F.N ? `${me} EYES\nTHE PLAYOFFS` : `${me} NEEDS\nA MIRACLE`; else if (F.in) head = !F.over ? `${me} IS IN\nTHE PLAYOFFS` : T.place <= 3 ? `${me} COMES\nSO CLOSE` : `${me} MAKES IT\nTHEN BREAKS IT`; else head = g >= 1 ? `${me} FALLS\n${up(word(g))} WIN${g === 1 ? '' : 'S'} SHORT` : `${me} OUT\nON A TIEBREAKER`;
  const t = F.turn; let sub = F.solo ? `${f0(T.PFall)} points and ${place}.` : `${rec(F.R)} and ${place}.`; if (t) sub += t.after < t.before ? ` Week ${t.w} gets the blame.` : ` Week ${t.w} changed everything.`;
  const s = []; const m = F.A.mvp; if (m) { const sh = Math.round((100 * m.startedPts) / Math.max(1, T.PFall)); s.push(['STAR OF THE YEAR', sh >= 13 ? `${F.last(m.pid)} carries the whole operation` : `${F.last(m.pid)} leads a team effort`, `${f1(m.startedPts)} points, ${sh}% of everything scored.`]); }
  if (picks(F)) { const lo = worstPick(F), hi = bestPick(F); const bad = lo.value < 0 && -lo.value >= hi.value; const p = bad ? lo : hi; const where = p.cost != null ? `The $${p.cost} pick` : `Pick ${p.round}.${String(((p.pick - 1) % M.n) + 1).padStart(2, '0')}`; s.push(['DRAFT DESK', bad ? `${F.last(p.pid)} deal goes bust` : `${F.last(p.pid)} was a steal`, `${where} returned ${bad ? 'just ' : ''}${f1(p.pts)} points.`]); } else s.push(['DRAFT DESK', 'No picks, no regrets', 'The roster came as it was.']);
  const w = F.pickups.find((p) => p.pts > 0); s.push(w ? ['WAIVER WIRE', w.bid ? `${F.last(w.pid)} costs $${w.bid}, pays off` : `${F.last(w.pid)} sat there for free`, `${f1(w.pts)} points in ${pl(w.starts, 'start')}.`] : ['WAIVER WIRE', 'Nobody came to help', 'Zero points from pickups.']); if (w?.bid && w.pts < w.bid) s[s.length - 1][1] = `${F.last(w.pid)} costs $${w.bid}`;
  const q = myDeals(F)[0];
  if (q) { const [a, b] = q.sides[0].pts >= q.sides[1].pts ? q.sides : [...q.sides].reverse(); const star = maxBy(a.got, (p) => M.seasonPts(p, q.week)); s.push(['TRADE DESK', q.gap < 1 ? `The ${F.last(star)} deal ends even` : `${a.rid === F.rid ? 'You win' : `${F.st(a.rid)} wins`} the ${F.last(star)} deal`, q.gap < 1 ? 'Nobody got scammed.' : `By ${f1(q.gap)} points over ${b.rid === F.rid ? 'you' : F.st(b.rid)}.`]); } else s.push(['TRADE DESK', 'The phones stay silent', F.L.trades?.some((d) => mineIn(F, d)) ? 'Nothing worth printing.' : 'Not one trade all season.']);
  const best = maxBy(F.tws, (x) => x.pts); s.push(t ? ['WEATHER', t.after < t.before ? `Week ${t.w} storm hits hard` : `Sun comes out in week ${t.w}`, `Playoff odds ${t.after < t.before ? 'fell' : 'rose'} from ${Math.round(t.before)}% to ${Math.round(t.after)}%.`] : ['WEATHER', `Heat wave in week ${best.week}`, `${f1(best.pts)} points, the season high.`]); return { head, sub, s };
}
const FRONT = { id: 'front', make(F) {
  const { head, sub, s } = news(F); const m = F.A.mvp; const rule = (y, h = 3) => rect('Rule', 18, y, 354, h, INK); const k = [tx('The Flashback Times', 195, 51, 31, INK, { f: SH, max: 350 }), rule(98), tx(`${F.over ? 'FINAL' : 'LATE'} EDITION · ${F.M.season} SEASON · PRICE: YOUR DIGNITY`, 195, 105, 11, INK, { max: 350 }), rule(122)];
  k.push(tx(head, 195, 134, 41.4, INK, { lh: 1, max: 349, name: 'Headline', a: slam(1.9) }), tx(sub, 195, 234, 17, RUST, { max: 350, a: rise(2.3) }));
  if (m) { const photo = rect('Photo · player', -32, 18, 230, 168, YEL); setPhoto(photo, m.pid, F); k.push(box('Photo', 18, 270, 166, 186, YEL, [photo], { c: 1, s: edge(INK, 3), a: { ...fade(2.6, 0.1), ROTATION: [[0, 6, 0], [2.6, 6, 0], [3, 0, 2]] } })); }
  const slot = [...(m ? [[200, 270, 172, 3, 146]] : []), [18, 474, 166, 2, 92], [200, 474, 172, 2, 92], [18, 626, 166, 2, 92], [200, 626, 172, 2, 92]];
  s.slice(0, slot.length).forEach(([kind, title, body], i) => { const [x, y, w, L, by] = slot[i]; k.push(box(`Story · ${kind}`, x, y, w, 130, null, [rect('Rule', 0, 0, w, 2, INK), tx(kind, 0, 9, 11, RED, { h: 'L' }), para(title, 0, 26, w, 19, INK, { f: SH, lines: L, lh: 1.46 }), para(body, 0, by, w, 13, INK, { lines: 2 })], { a: rise(2.9 + 0.25 * i) })); });
  k.push(rule(768, 2), shareRow('Share my front page', false, 4.4)); const spin = [[0, 0.03, 0], [0.3, 0.03, 0], [1.5, 1.06, 2], [1.7, 1, 3]];
  return scene(PAPER, k, 5.6, { enter: { OPACITY: on(0.3), ROTATION: [[0, 1080, 0], [0.3, 1080, 0], [1.5, 0, 2]], SCALE_X: spin, SCALE_Y: spin } });
} };

// ------------------------------------------------------------------ share: the football card
const FCARD = { id: 'fcard', make(F) {
  const { T, M } = F; const pts = F.tws.map((t) => t.pts); const fb = F.prof.football; const yd = fb ? fb.pass_yd + fb.rush_yd + fb.rec_yd : 0; const rows = [];
  if (F.chop) rows.push(['Weeks survived', f0(F.chop.weeks)]); else if (!F.solo) rows.push(['Record', rec(F.R)]); rows.push([F.over ? 'Finish' : 'Right now', F.champ ? 'Champion' : ord(T.place)], ['Total points', f0(T.PFall)], ['Best week', f1(Math.max(...pts))], ['Average week', f1(sum(pts) / pts.length)], ['Worst week', f1(Math.min(...pts)), 1]); if (F.kind.lineups) rows.push(['Left on the bench', f0(T.leftBehind)]); rows.push(['Roster moves', f0(T.moves)]); if (!F.solo) rows.push(['Wins from luck', signed(T.luck), T.luck < 0]); if (F.play) rows.push(['Play of the year', `+${f1(F.play.pts)}`]);
  for (const r of [['Players started', f0(T.uniqueStarters)], ['Trades', f0(T.tradeDetails.length)], ['Weekly high scores', f0(T.weeklyWins)]]) if (rows.length < 10) rows.push(r);
  const drops = Math.round(fb?.rec_drop || 0); const you = F.kind.usual && yd > 1760 ? `Your players covered ${f1(yd / 1760)} miles this season${drops ? ` and dropped ${pl(drops, 'pass', 'passes')} on the way` : ''}.` : F.A.mvp ? `${F.fn(F.A.mvp.pid)} scored ${f1(F.A.mvp.startedPts)} of your points, more than anyone else on the team.` : `${T.uniqueStarters} different players started for you this season.`;
  const back = [box('Number', 24, 26, 62, 62, RED, [tx(T.place, 31, 3, 38, PAPER, { f: SH, max: 50 })], { r: 31, a: pop(2.7) }), tx(F.tn(F.rid), 98, 18, 34, INK, { f: SH, h: 'L', max: 212 }), tx(`${up(F.dna.archetype.name)} · ${M.season}`, 98, 70, 14, RUST, { h: 'L', max: 212 }), rect('Rule', 24, 104, 286, 4, INK)];
  rows.slice(0, 10).forEach(([a, b, hot], i) => back.push(box(`Stat · ${a}`, 24, 116 + 46 * i, 286, 42, i % 2 ? PAPER : SAND, [tx(a, 12, 11, 16, INK, { h: 'L' }), tx(b, 274, 2, 25, hot ? RED : INK, { f: SH, h: 'R', max: 130 })], { a: slide(2.95 + 0.13 * i, 60, 0.35) })));
  back.push(box('Did you know', 24, 588, 286, 108, INK, [tx('DID YOU KNOW?', 14, 12, 14, YEL, { h: 'L' }), para(you, 14, 35, 258, 16, PAPER, { lines: 3 })], { r: 10, a: rise(4.5) }));
  const front = [clone(F.parts.football), tx('Fantasy\nFlashback', 167, 78, 46, PAPER, { f: SH, lh: 1.45 }), tx(M.season, 167, 515, 56, YEL, { f: SH })];
  const cover = { OPACITY: [[0, 1, 0], [2.35, 1, 0], [2.351, 0, 4]], SCALE_X: [[0, 1, 0], [2.1, 1, 0], [2.35, 0.02, 1]], TRANSLATION_Y: [[0, 820, 0], [1.1, 820, 0], [1.6, 0, 2]], ROTATION: [[0, 14, 0], [1.1, 14, 0], [1.6, 0, 2]] };
  const k = [art(F, 'raysCard'), box('Card', 28, 52, 334, 724, PAPER, back, { r: 18, s: edge(RED, 10), a: { OPACITY: [[0, 0, 0], [2.35, 0, 0], [2.351, 1, 4]], SCALE_X: [[0, 0.02, 0], [2.35, 0.02, 0], [2.65, 1, 2]] } }), shareRow('Share my football card', true, 5), box('Card front', 28, 52, 334, 724, RED, front, { r: 18, s: edge(PAPER, 10), a: cover })];
  return scene(GREEN, k, 6, { over: [iris('Iris 1', [195, 422], YEL, 0.3, 970), iris('Iris 2', [195, 422], GREEN, 0.45, 970)] });
} };

// ------------------------------------------------------------------ share: the scoreboard
const BOARD = { id: 'board', when: (F) => F.reg.some((t) => t.result), make(F) {
  const G = F.reg, n = G.length; const P = Math.min(40, 434 / n), h = P - 3, z = Math.min(1.1, h / 28); const light = (d) => ({ OPACITY: [[0, 0, 0], [d, 0, 0], [d + 0.13, 1, 0]] }); const step = Math.min(0.16, 2.1 / n), end = 2.5 + step * n;
  const k = [tx(up(F.tn(F.rid)), 173, 18, 30, PAPER, { max: 306, a: light(2) }), box('Record', 64, 60, 218, 104, INK, [tx(rec(F.R), 109, -4, 78, YEL, { f: SH, max: 200, e: shade(RED), a: slam(end + 0.2) })], { r: 10, a: light(end + 0.15) }), ...[['WK', 24], ['YOU', 84], ['THEM', 176]].map(([s, x]) => tx(s, x, 176, 12, YEL, { h: 'L', a: light(2.3) }))];
  G.forEach((t, i) => {
    const a = 2.5 + step * i, win = t.result === 'W', c = win ? YEL : t.result === 'L' ? RED : PAPER; const mid = (q) => (h - q * 1.24) / 2; const row = [tx(t.week, 10, mid(14 * z), 14 * z, PAPER, { h: 'L' }), tx(f1(t.pts), 70, mid(18 * z), 18 * z, win ? YEL : PAPER, { h: 'L' }), tx(t.result ? f1(t.oppPts) : '–', 162, mid(18 * z), 18 * z, PAPER, { h: 'L' })];
    if (t.result) row.push(disc('Light', 258, (h - 16 * z) / 2, 16 * z, c, { a: pop(a + 0.12) }), tx(t.result, 284, mid(14 * z), 14 * z, c, { h: 'L' })); k.push(box(`Week ${t.week}`, 14, 194 + P * i, 318, h, INK, row, { r: 5, a: light(a) }));
  });
  const g = G.filter((t) => t.result); const lost = minBy(g.filter((t) => t.result === 'L'), (t) => t.oppPts - t.pts), won = minBy(g.filter((t) => t.result === 'W'), (t) => t.pts - t.oppPts), big = maxBy(g, (t) => Math.abs(t.pts - t.oppPts)); const by = (x) => (x < 0.95 ? 'less than a point' : `${f1(x)} points`); const dl = lost ? lost.oppPts - lost.pts : 99, dw = won ? won.pts - won.oppPts : 99;
  const say = dl <= 5 && dl <= dw ? `One game lost by ${by(dl)}.` : dw <= 5 ? `One game won by ${by(dw)}.` : big.result === 'W' ? `Biggest win: by ${f0(big.pts - big.oppPts)} in week ${big.week}.` : `Worst beating: by ${f0(big.oppPts - big.pts)} in week ${big.week}.`;
  k.push(tx(`${f0(sum(g.map((t) => t.pts)))} FOR · ${f0(sum(g.map((t) => t.oppPts)))} AGAINST`, 173, 640, 18, PAPER, { max: 306, a: rise(end + 0.7) }), tx(say, 173, 666, 18, YEL, { f: SH, max: 306, a: rise(end + 1) }));
  const fall = { TRANSLATION_Y: [[0, -820, 0], [0.9, -820, 0], [1.45, 0, 1], [1.62, -26, 2], [1.75, 0, 1], [1.81, -6, 2], [1.86, 0, 1]] };
  return scene(BLACK, [rect('Post', 64, 0, 12, 60, RUST, { a: fall }), rect('Post', 314, 0, 12, 60, RUST, { a: fall }), box('Board', 22, 52, 346, 722, GREEN, k, { r: 14, s: edge(YEL, 6), a: fall }), shareRow('Share my scoreboard', true, end + 1.4)], end + 2.4, { over: [rect('Backdrop', 0, 0, 390, 844, BLACK, { a: { OPACITY: [[0, 0, 0], [0.3, 0, 0], [0.8, 1, 3]] } })], enter: { OPACITY: on(0.82) } });
} };

// ------------------------------------------------------------------ the openings with something to fill in
const draftDay = (F) => { const t = F.M.raw?.draft?.start_time || F.M.raw?.draft?.last_picked; return t ? new Date(t) : null; };
const month = (d) => up(d.toLocaleDateString('en-US', { month: 'long' }));
const I_DRAFT = { id: 'i-draft', when: (F) => picks(F) && !!draftDay(F), bind(S, F) {
  const d = draftDay(F), M = F.M; const last = F.over ? new Date(Number(M.season), 11, 28) : new Date(); const end = Math.max(d.getTime() + 7 * 864e5, last.getTime()); const pages = S.all(/^Page \d/).sort((a, b) => parseInt(a.n.slice(5), 10) - parseInt(b.n.slice(5), 10)); const L = pages.length - 1;
  pages.forEach((p, i) => { const at = i === L ? d : new Date(end + ((d.getTime() - end) * i) / L); S.in(p, (P) => { const [m, n] = p.k.filter((k) => k.T); P.text(m, month(at), { max: 190 }); P.text(n, String(at.getDate()), { max: 190 }); }); });
  const n = M.picks.length, mine = draft(F).length, r = Math.max(...M.picks.map((p) => p.round)); S.text(/^DRAFT DAY/, `DRAFT DAY, ${up(d.toLocaleDateString('en-US', { weekday: 'long' }))}, ${month(d)} ${d.getDate()}`, { max: 350 }); S.text(/rounds\. /, auction(F) ? `${n} players sold. ${mine} of them to you.` : `${pl(r, 'round')}. ${n} picks. ${mine} of them yours.`, { max: 350 });
} };
const I_WAIVER = { id: 'i-waiver', bind(S, F) { const n = F.T.moves; S.text('Sub', n ? `${n} ROSTER MOVE${n === 1 ? '' : 'S'} LATER…` : 'YOU MOSTLY WATCHED.', { max: 350 }); } };
const plain = (id, when) => ({ id, when, bind() {} });

export default [RANGE, WEEKS, BEST, WORST, TRADES, HOME, STAND, SOURCES, SUPER, FRONT, FCARD, BOARD].map((d) => ({ ...d, drawn: true })).concat([I_DRAFT, I_WAIVER, plain('i-trade', (F) => F.L.trades?.length > 0), plain('i-facts'), plain('i-awards'), plain('i-multi')]);
