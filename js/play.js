// Works out one play: where everybody lines up, the route, the timing and who chases whom.
// Charted facts (hash, quarterback depth, route, time to throw, coverage, tackler) are used whenever
// the play has them; everything else is an estimate. Distances are in slide pixels: the field is
// 390 wide (53.3 yards) and `s` pixels per yard long.
import { along } from './bindkit.js';

export const SNAP = 4.2;
const WIDE = 390 / 53.3; // pixels per yard, sideline to sideline
const HASH = { L: 168, M: 195, R: 222 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const grp = (x) => (/^(C|LS)$/.test(x) ? 'C' : /^(G|OG)$/.test(x) ? 'G' : /^(T|OT)$/.test(x) ? 'T' : /^(RB|FB|HB)$/.test(x) ? 'RB' : x);

/** Cut the corners off a path, so players bend instead of turning on the spot. */
function round(P, times = 2) {
  for (let n = 0; n < times; n++) P = [P[0], ...P.slice(0, -1).flatMap((a, i) => { const b = P[i + 1]; const at = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; return [...(i ? [at(0.25)] : []), ...(i < P.length - 2 ? [at(0.75)] : [])]; }), P[P.length - 1]];
  return P;
}
/** Run along a path between two moments. */
function ride(P, t0, t1, n = 16) { const f = along(P); return Array.from({ length: n }, (_, i) => { const u = (i + 1) / n; const q = f(u); return [t0 + (t1 - t0) * u, q.x, q.y]; }); }

/** No charted route: the likeliest one for where the ball went. */
function guess(p, pos) {
  if (p.x.sc) return 'SCREEN'; if (pos === 'RB') return p.air <= 1 ? 'SWING' : p.side ? 'WHEEL' : 'TEXAS/ANGLE';
  if (p.air <= 0) return 'SCREEN'; if (p.air >= 18) return p.side ? 'GO' : 'POST'; if (p.air >= 11) return p.side ? 'DEEP OUT' : 'IN/DIG'; return p.side ? 'HITCH/CURL' : 'SLANT';
}

/** The route as a path. `o` is the sideline the receiver starts nearest to (-1 left, 1 right). */
function routePath(rt, B, o, los, s, back) {
  const [bx, by] = B; const y0 = los + 11; const deep = y0 - by; const X = (x) => clamp(x, 18, 372); const up = (u) => y0 - deep * u;
  if (back) { // out of the backfield
    const A = back; if (rt === 'SWING' || rt === 'SCREEN') return [A, [A[0] + (bx - A[0]) * 0.55, A[1] + 6], B];
    if (rt === 'TEXAS/ANGLE') return [A, [A[0] + o * 48, los - s * 1.5], B]; if (rt === 'WHEEL') return [A, [bx, los - 2], B]; return [A, [A[0] + (bx - A[0]) * 0.55, Math.min(los - 8, by + 30)], B];
  }
  switch (rt) {
    case 'GO': return [[X(bx + o * 4), y0], [X(bx + o * 8), up(0.4)], B];
    case 'HITCH/CURL': return [[X(bx + o * 7), y0], [X(bx + o * 7), by - Math.min(3 * s, 26)], B];
    case 'QUICK OUT': case 'DEEP OUT': return [[X(bx - o * 58), y0], [X(bx - o * 56), by - 2], B];
    case 'IN/DIG': return [[X(bx + o * 84), y0], [X(bx + o * 82), by - 2], B];
    case 'SHALLOW CROSS/DRAG': return [[X(bx + o * 150), y0], [X(bx + o * 128), (y0 + by) / 2 - 8], B];
    case 'SLANT': return [[X(bx + o * 58), y0], [X(bx + o * 56), up(0.35)], B];
    case 'POST': return [[X(bx + o * 66), y0], [X(bx + o * 64), up(0.62)], B];
    case 'CORNER': return [[X(bx - o * 62), y0], [X(bx - o * 58), up(0.62)], B];
    case 'WHEEL': return [[X(bx - o * 62), y0], [X(bx - o * 8), y0 - Math.min(deep * 0.3, 26)], B];
    case 'SCREEN': return [[X(bx + o * 10), y0], [X(bx + o * 4), y0 - 9], B];
    default: return [[X(bx + o * 12), y0], [X(bx + o * 8), up(0.6)], B];
  }
}
/** Where across the field the ball was caught. Only left, middle or right is known; the route narrows it down. */
function catchX(rt, side, o) {
  if (!side) return 195 + o * (/GO|CORNER|HITCH|OUT/.test(rt) ? 24 : -8);
  return 195 + side * (/GO|CORNER|WHEEL/.test(rt) ? 128 : /OUT|SWING/.test(rt) ? 134 : /HITCH|SCREEN/.test(rt) ? 112 : /POST|IN\/DIG|SHALLOW|ANGLE/.test(rt) ? 74 : 88);
}

export function planPlay(p, { los, s, endY, pos }) {
  const x = p.x; const kick = p.kind === 'K', run = p.kind === 'R', pass = !kick && !run; const cx = HASH[x.h] || 195; const depth = { U: 25, P: 36, S: 47 }[x.q] ?? (run ? 36 : 47);
  const read = (v) => String(v || '').split(' ').filter(Boolean).map((y) => { const [a, no] = y.split('|'); return { pos: a, no }; });
  let off = read(p.off), def = read(p.def); const real = off.length === 11 && def.length === 11 && !kick;
  if (off.length !== 11 || kick) off = ['C', 'G', 'G', 'T', 'T', 'TE', ...(kick ? ['TE', 'TE', 'TE', 'H', 'K'] : ['WR', 'WR', 'WR', 'RB', 'QB'])].map((a) => ({ pos: a, no: '' }));
  if (def.length !== 11) def = ['DE', 'DT', 'DT', 'DE', 'LB', 'LB', 'CB', 'CB', 'CB', 'S', 'S'].map((a) => ({ pos: a, no: '' }));

  // ---- the ball carrier
  const want = grp(x.tp || pos || (run ? 'RB' : 'WR')); const no = p.kind === 'P' ? p.mateNo : p.no; const qbNo = p.kind === 'P' ? p.no : p.kind === 'C' ? p.mateNo : null;
  const hit = (real && no != null && off.find((o) => String(o.no) === String(no))) || off.find((o) => grp(o.pos) === (kick ? 'K' : want)) || off.find((o) => o.pos === (run ? 'RB' : 'WR')) || off[5];
  hit.go = true; if (no != null) hit.no = String(no); const role = grp(hit.pos); const rt = pass ? x.rt || guess(p, want) : null;
  let o = p.side || (Number(no) % 2 ? 1 : -1); if (rt === 'SHALLOW CROSS/DRAG' && p.side) o = -p.side;
  const qb = { x: cx, y: los + depth + 6 }; const backY = x.q === 'S' || !x.q ? qb.y : qb.y + 34; const backX = x.q === 'S' || !x.q ? cx + o * 27 : cx;

  // ---- line up the offence
  const men = []; const taken = []; const free = (a, y) => taken.every(([b, c]) => Math.hypot(a - b, y - c) > 23); const set = (m, a, y) => { a = clamp(a, 14, 376); taken.push([a, y]); Object.assign(m, { x: a, y, off: true }); men.push(m); };
  const B = pass ? [catchX(rt, p.side, o), clamp(los - s * p.air, 30, los + 36)] : null; const route = pass ? routePath(rt, B, o, los, s, role === 'RB' ? [backX, backY] : null) : null;
  if (pass) { // nobody lines up on top of the offensive line
    if (role !== 'RB' && Math.abs(route[0][0] - cx) < 60) { const d = Math.sign(route[0][0] - cx) || o; const nx = cx + d * 62; const old = route[0][0]; route[0] = [nx, route[0][1]]; if (Math.abs(route[1][0] - old) < 12) route[1] = [nx + (route[1][0] - nx) * 0.35, route[1][1]]; }
    set(hit, ...route[0]);
  }
  const slots = { C: [0], G: [-19, 19], T: [-38, 38], TE: [57, -57, 76, -76], RB: [27 * o, -27 * o, 0] }; const wide = [[30, 10], [360, 12], [84, 14], [306, 14], [118, 12], [272, 12]]; const used = {};
  const line = (m, g) => { const i = (used[g] = (used[g] ?? -1) + 1); return (slots[g] || [])[i]; };
  for (const m of off) if (/^[CGT]$/.test(grp(m.pos)) && m !== hit) { const g = grp(m.pos); const a = line(m, g); const extra = a == null ? [57, -57, 76, -76].find((q) => free(cx + q, los + 14)) ?? 95 : a; set(m, cx + extra, los + 14); }
  for (const m of off) {
    if (m.x != null) continue; const g = grp(m.pos);
    if (g === 'QB') { if (!m.go && qbNo != null) m.no = String(qbNo); set(m, qb.x, qb.y); } else if (g === 'H') set(m, cx, los + 48); else if (g === 'K') set(m, cx - 18, los + 74);
    else if (g === 'RB') { const spots = m === hit ? [[backX, backY]] : [[backX, backY], [cx - o * 27, qb.y], [cx + o * 27, backY + 12], [cx + o * 60, los + 34]]; const q = spots.find((a) => free(...a)) || spots[spots.length - 1]; set(m, ...q); }
    else if (g === 'TE') { const a = [57, -57, 76, -76, 95, -95].find((q) => free(cx + q, los + 14)) ?? 110; set(m, cx + a, los + 14); }
    else { const spots = m === hit && p.side ? wide.filter(([a]) => Math.sign(a - 195) === p.side) : wide; const q = spots.find(([a, b]) => free(a, los + b)) || wide[5]; set(m, q[0], los + q[1]); }
  }
  const passer = men.find((m) => grp(m.pos) === 'QB') || qb;

  // ---- line up the defence
  const cov = /COVER_(\d)/.exec(p.cover || '') || (/2_MAN/.test(p.cover || '') ? [0, 2] : null); const deepN = cov ? ({ 0: 0, 1: 1, 2: 2, 3: 3, 4: 4, 6: 3 }[cov[1]] ?? 2) : 2; const man = x.mz === 'M';
  const front = def.filter((d) => /^(DE|DT|NT|DL|NG|EDGE)$/.test(d.pos)), lb = def.filter((d) => /LB/.test(d.pos)), db = def.filter((d) => !front.includes(d) && !lb.includes(d)); lb.sort((a, b) => (b.pos === 'OLB') - (a.pos === 'OLB')); while (front.length < 4 && lb.length > 2) front.push(lb.shift());
  const isS = (d) => !/CB/.test(d.pos); const safe = db.filter(isS), cb = db.filter((d) => !isS(d)); while (safe.length > 2) cb.push(safe.pop());
  const put = (m, a, y) => { let g = clamp(a, 14, 376); while (!free(g, Math.max(13, y)) && g < 370) g += 8; taken.push([g, Math.max(13, y)]); Object.assign(m, { x: g, y: Math.max(13, y), off: false }); men.push(m); };
  front.forEach((d, i) => put(d, cx + (i - (front.length - 1) / 2) * 40, los - 13)); lb.forEach((d, i) => put(d, cx + (i - (lb.length - 1) / 2) * 56, los - 42));
  const eligible = men.filter((m) => m.off && /^(WR|TE)$/.test(grp(m.pos))).sort((a, b) => (grp(b.pos) === 'WR') - (grp(a.pos) === 'WR') || (b.go ? 1 : 0) - (a.go ? 1 : 0));
  cb.forEach((d, i) => { const e = eligible[i]; if (e) { d.on = e; put(d, e.x + (e.x < 195 ? 4 : -4), los - (man ? 24 : 50)); } else put(d, 195 + (i % 2 ? 80 : -80), los - 60); });
  safe.forEach((d, i) => put(d, safe.length === 1 || deepN === 1 ? (i ? cx + o * 70 : 195) : 195 + (i ? 72 : -72), los - (deepN === 1 && i ? 62 : 126)));

  // ---- the clock, in real seconds where they are known
  const T = { throw: SNAP + 1.3, catch: SNAP + 2.5, go: SNAP + 3.3, end: 8.9 }; let D = null, after = null, lane = null;
  const sideX = (a) => (a < 195 ? 8 : 382);
  if (pass) {
    T.throw = SNAP + clamp(x.tt ?? (rt === 'SCREEN' || rt === 'SWING' ? 1.6 : 2 + Math.max(0, p.air) * 0.045), 0.8, 5); const fly = Math.hypot((passer.y - B[1]) / s, (passer.x - B[0]) / WIDE);
    T.catch = T.throw + Math.max(0.5, 0.3 + fly / 24); const left = Math.abs(B[1] - endY); T.go = T.catch + 0.1; T.end = T.go + clamp(left / s / 7.6 + 0.35, 0.6, 6.5);
    const inn = B[0] < 195 ? 1 : -1; D = x.ob ? [sideX(B[0]), endY] : [B[0] + inn * Math.min(34, left * 0.2), endY]; after = round([B, [B[0] + (D[0] - B[0]) * 0.3, B[1] + (endY - B[1]) * 0.45], D]);
  } else if (run) {
    const d = p.side || 0; const hole = d ? cx + d * ({ guard: 28, tackle: 48, end: 92 }[x.g] ?? 48) : cx + o * 8; const sweep = x.g === 'end'; const A = [hit.x, hit.y]; const keeper = hit === passer; T.end = SNAP + clamp(1.5 + p.yds / 7.6, 1.8, 9);
    const w = d || o; const fin = x.ob ? sideX(hole + w) : clamp(hole + w * (p.yds > 12 ? 24 : 8), 20, 370); lane = round([A, ...(keeper ? [[A[0] + w * 10, A[1] + 4]] : [[passer.x + (A[0] < passer.x ? -13 : 13), passer.y + (A[1] > passer.y + 5 ? 12 : -2)]]), ...(sweep ? [[hole - w * 12, los + 24]] : []), [hole, los - 4], [clamp(hole + w * Math.min(46, p.yds * 1.6), 20, 370), los + (endY - los) * 0.5], [fin, endY]]); D = lane[lane.length - 1];
  } else { T.catch = T.throw + clamp(0.9 + p.yds * 0.032, 1.6, 3); T.go = T.catch; T.end = T.catch + 0.4; }

  // ---- everybody moves
  const K = new Map(); const keys = (m, a) => K.set(m, [[SNAP, m.x, m.y], ...a]); const R = pass ? round(route) : null;
  if (pass) keys(hit, [...ride(R, SNAP, T.catch, 24), [T.go, ...B], ...ride(after, T.go, T.end)]); else if (run) keys(hit, ride(lane, SNAP, T.end, 34)); else keys(hit, [[T.throw - 0.1, hit.x + 12, hit.y - 22], [T.end, hit.x + 12, hit.y - 22]]);
  const at = (m, t) => { const a = K.get(m); if (!a) return [m.x, m.y]; let i = 1; while (i < a.length - 1 && a[i][0] < t) i++; const u = clamp((t - a[i - 1][0]) / (a[i][0] - a[i - 1][0] || 1), 0, 1); return [a[i - 1][1] + (a[i][1] - a[i - 1][1]) * u, a[i - 1][2] + (a[i][2] - a[i - 1][2]) * u]; };
  for (const m of men) {
    if (!m.off || m === hit) continue; const g = grp(m.pos); const w = Math.sign(m.x - cx) || 1;
    if (m === passer) keys(m, run ? [[SNAP + 0.6, m.x + (hit.x < m.x ? -3 : 3), m.y + 2, 2], [SNAP + 1.6, m.x - o * 14, m.y + 12, 2]] : [[SNAP + Math.min(1.1, (T.throw - SNAP) * 0.6), m.x + (x.oop ? o * 26 : 0), m.y + (x.q === 'U' ? 26 : 12), 2], [T.throw - 0.12, m.x + (x.oop ? o * 48 : 0), m.y + (x.q === 'U' ? 22 : 9), 3], [T.throw + 0.2, m.x + (x.oop ? o * 50 : 0), m.y + (x.q === 'U' ? 16 : 3), 2]]);
    else if (kick) keys(m, [[SNAP + 1, m.x, m.y + (/^[CGT]/.test(g) || g === 'TE' ? 5 : 0), 2]]);
    else if (/^[CGT]$/.test(g)) keys(m, [[SNAP + 1, m.x + (run ? (p.side || 0) * 10 : 0), m.y + (run ? -13 : 9), 2], [T.end, m.x + (run ? (p.side || 0) * 14 : w * 3), m.y + (run ? -20 : 13)]]);
    else if (g === 'WR') keys(m, [[SNAP + 2.4, clamp(m.x + (195 - m.x) * 0.1, 18, 372), Math.max(48, m.y - (run ? 4 : 13) * s * 0.9), 2], [T.end, clamp(m.x + (195 - m.x) * 0.16, 18, 372), Math.max(44, m.y - (run ? 8 : 18) * s * 0.9)]]);
    else if (g === 'RB' && x.pa) keys(m, [[SNAP + 0.5, passer.x + (m.x < passer.x ? -13 : 13), passer.y + 8, 3], [SNAP + 1.3, cx - o * 16, los + 24, 2]]); // sells the fake
    else keys(m, [[SNAP + 1.3, m.x + w * 10, m.y - (run ? 16 : g === 'TE' ? 5 * s : -2), 2]]);
  }
  const D0 = men.filter((m) => !m.off); const cheb = (a, b) => Math.hypot((a[0] - b[0]) / WIDE, (a[1] - b[1]) / s);
  const toward = (a, b, sec, speed, stop = 0) => { const d = cheb(a, b) - stop; if (d <= 0) return a; const u = Math.min(1, (sec * speed) / cheb(a, b), d / cheb(a, b)); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; };
  // who made the stop
  let tackler = null; const tk = x.tk && !p.td ? x.tk : null; if (tk && real) tackler = D0.find((d) => String(d.no) === String(tk[1])) || null;
  if (tk && !tackler && D) { tackler = [...D0].filter((d) => !front.includes(d) || p.yds < 4).sort((a, b) => cheb([a.x, a.y], D) - cheb([b.x, b.y], D))[0]; if (tackler && tk[1] != null && !real) tackler.no = String(tk[1]); }
  const rushers = new Set(); if (pass) for (const d of [...front, ...[...lb].sort((a, b) => Math.abs(a.x - cx) - Math.abs(b.x - cx)), ...cb.filter((c) => c.on && !c.on.go), ...safe]) { if (rushers.size >= (x.nr || 4)) break; if (d !== tackler || front.includes(d)) rushers.add(d); }
  const cover = D0.filter((d) => !rushers.has(d)); const deep = man ? safe.filter((d) => cover.includes(d)).slice(0, deepN) : [...safe, ...cb, ...lb].filter((d) => cover.includes(d)).slice(0, deepN); const under = cover.filter((d) => !deep.includes(d)).sort((a, b) => a.x - b.x); [...deep].sort((a, b) => a.x - b.x).forEach((d, i, a) => { d.zone = [(390 * (i + 0.5)) / a.length, Math.max(40, los - 17 * s)]; }); under.forEach((d, i) => { d.zone = [(390 * (i + 0.5)) / under.length, Math.max(46, los - 8 * s)]; });
  const guard = pass && man ? [...cover].filter((d) => !deep.includes(d)).sort((a, b) => Math.hypot(a.x - hit.x, a.y - hit.y) - Math.hypot(b.x - hit.x, b.y - hit.y))[0] : null;
  D0.forEach((d, i) => {
    if (kick) { keys(d, [[SNAP + 0.9, d.x, d.y + (front.includes(d) || lb.includes(d) ? 9 : 4), 2]]); return; }
    const out = []; let q = [d.x, d.y]; const go = (t, n, e) => { q = n; out.push([t, n[0], n[1], e ?? 0]); }; const lag = ((i * 37) % 11) / 10; const slow = 6.1 + lag; const shade = [D[0] + (i % 2 ? 1 : -1) * (14 + (i % 4) * 9), D[1] + 14 + (i % 3) * 13];
    if (rushers.has(d)) { go(T.throw, [clamp(cx + (d.x - cx) * 0.72, 14, 376), Math.min(los + 1, d.y + 13 + i)], 2); if (d !== tackler) { go(T.end, [q[0], q[1] - 6]); keys(d, out); return; } }
    else if (pass) {
      const mate = d === guard ? hit : man && d.on && !d.on.go ? d.on : null;
      if (mate) { const w = d === guard ? (x.ct ? 10 : 17) : 18; for (let k = 1; k <= 8; k++) { const t = SNAP + ((T.catch - SNAP) * k) / 8; const [a, b] = at(mate, t - 0.22); go(t, [clamp(a + (a < 195 ? 1 : -1) * w * 0.7, 12, 378), Math.max(26, b - (k < 3 ? 16 : -w * 0.6))]); } }
      else { go(SNAP + Math.min(1.7, T.throw - SNAP), toward(q, d.zone, Math.min(1.7, T.throw - SNAP), 5), 2); if (T.throw > SNAP + 1.7) go(T.throw, toward(q, d.zone, T.throw - SNAP - 1.7, 5)); go(T.catch, toward(q, B, T.catch - T.throw, slow, x.ct && d === cover[0] ? 1.4 : 2.4)); }
    } else { const t = SNAP + 0.8; go(t, front.includes(d) ? [d.x + (p.side || 0) * 6, d.y + 5] : toward(q, at(hit, t), 0.8, 2.5), 2); if (front.includes(d) && d !== tackler) { go(T.end, [q[0] + (p.side || 0) * 10, q[1] - 4]); keys(d, out); return; } }
    if (d === tackler) { const t0 = pass ? T.go : SNAP + 0.8; const [a, b] = q; const goal = [clamp(D[0] + (a <= D[0] ? -13 : 13), 12, 378), D[1] - 7]; for (let k = 1; k <= 6; k++) { const u = k / 6; go(t0 + (T.end - t0) * u, [a + (goal[0] - a) * u, b + (goal[1] - b) * u]); } }
    else { const t0 = out[out.length - 1][0]; const steps = 6; for (let k = 1; k <= steps; k++) { const t = t0 + ((T.end - t0) * k) / steps; go(t, k === steps ? toward(q, shade, (T.end - t0) / steps, slow) : toward(q, [at(hit, t)[0] + ((i % 5) - 2) * 15, at(hit, t)[1] + 16 + (i % 3) * 13], (T.end - t0) / steps, slow, 3)); } }
    keys(d, out);
  });
  // when the story around the play moves on: leave time to read
  T.done = Math.max(T.end, kick ? T.catch + 2 : T.catch + (pass ? 2.2 : 0), run ? SNAP + 3.6 : 0);
  if (run) T.catch = SNAP + (T.done - SNAP) * 0.42;
  return { men, hit, passer, cx, real, rt, known: !!x.rt, T, B, D, R, after, lane, keys: K, tackler, at };
}
