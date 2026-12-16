// Helpers for filling a designed scene with one manager's data.
import { walk, setText, textWidth, clone, textOf } from './scene.js';

export const pop = (t, from = 0.6, d = 0.34) => ({ OPACITY: [[0, 0, 0], [t, 0, 0], [t + 0.12, 1, 2]], SCALE_X: [[0, from, 0], [t, from, 0], [t + d, 1, [0.2, 1.5, 0.4, 1]]], SCALE_Y: [[0, from, 0], [t, from, 0], [t + d, 1, [0.2, 1.5, 0.4, 1]]] });
export const fade = (t, d = 0.2, to = 1) => ({ OPACITY: [[0, 0, 0], [t, 0, 0], [t + d, to, 0]] });

/** A part of a scene, searched by layer name. Missing layers are ignored, so one fill works for
 *  the animated slide and for its copy at the start of the next clip. */
export class Scope {
  constructor(root, skip = [], F = null) { this.root = root; this.skip = new Set(skip); this.F = F; }
  all(name) {
    const ok = name instanceof RegExp ? (n) => name.test(n.n) : (n) => n.n === name; const out = [];
    walk(this.root, (n) => { if (this.skip.has(n)) return false; if (n !== this.root && ok(n)) out.push(n); return true; }); return out;
  }
  one(name) { return this.all(name)[0] || null; }
  in(name, fn) { const n = typeof name === 'object' && name && 'n' in name ? name : this.one(name); const s = new Scope(n || { n: '', k: [] }, [...this.skip], this.F); if (n && fn) fn(s); return s; }
  parent(node) { let p = null; walk(this.root, (n) => { if (p) return false; if ((n.k || []).includes(node)) { p = n; return false; } return true; }); return p; }
  drop(...names) { for (const nm of names) for (const n of typeof nm === 'object' && 'n' in nm ? [nm] : this.all(nm)) { const p = this.parent(n); if (p) p.k = p.k.filter((c) => c !== n); } return this; }
  text(name, str, o = {}) {
    for (const n of typeof name === 'object' && name && 'n' in name ? [name] : this.all(name)) {
      if (!n.T) continue; let max = o.max;
      if (!max && n.T.z === 'W') {
        const p = this.parent(n) || this.root; const pw = p.b ? p.b[2] : p.x?.[6] ?? 390; const b = n.b || [0, 0, pw];
        const room = pw > 380 ? 18 : pw > 300 ? 14 : 9;
        max = n.T.h === 'C' ? 2 * Math.min(b[0] + b[2] / 2, pw - b[0] - b[2] / 2) - room * 2 : n.T.h === 'R' ? b[0] + b[2] - room : pw - b[0] - room;
        max = Math.max(max, b[2]);
      }
      setText(n, str, { ...o, max });
    }
    return this;
  }
  photo(name, pid) { for (const n of typeof name === 'object' && name && 'n' in name ? [name] : this.all(name)) setPhoto(n, pid, this.F); return this; }
  color(name, c) { for (const n of this.all(name)) n.f = [c]; return this; }
}

export const photoUrl = (M, pid) => (M.pos(pid) === 'DEF' ? `https://sleepercdn.com/images/team_logos/nfl/${String(pid).toLowerCase()}.png` : `https://sleepercdn.com/content/nfl/players/${pid}.jpg`);
export const broken = new Set(); // images that failed to load; the slide shows initials instead
const initials = (s) => String(s).replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';

export function setPhoto(n, pid, F) {
  const M = F.M; const url = photoUrl(M, pid); const base = (n.f || []).find((f) => !(f && f.i) && !(f && f.url)) || '$primary';
  if (broken.has(url)) { n.f = ['$primary']; n.letter = initials(M.name(pid)); } else { n.f = [base, { url, size: M.pos(pid) === 'DEF' ? '78%' : 'cover' }]; delete n.letter; }
}
export function setTeamPic(n, rid, F) {
  if (!n) return; const t = F.M.teams[rid]; const url = t?.avatar;
  if (!url || broken.has(url)) { n.f = ['$primary']; n.letter = initials(F.tn(rid)); } else { n.f = ['$paper', { url, size: 'cover' }]; delete n.letter; }
}

export function shift(n, dt) { walk(n, (c) => { for (const k in c.a || {}) c.a[k] = c.a[k].map(([t, v, e]) => [t > 0 ? t + dt : t, v, e]); return true; }); return n; }
export function move(n, dx, dy = 0) { if (n.b) n.b = [n.b[0] + dx, n.b[1] + dy, n.b[2], n.b[3]]; else if (n.x) { n.x = [...n.x]; n.x[4] += dx; n.x[5] += dy; } return n; }
export function place(n, x, y) { return move(n, x - (n.b ? n.b[0] : n.x[4]), y - (n.b ? n.b[1] : n.x[5])); }
/** Resize a bar that grows from its left edge, keeping its animation. */
export function barWidth(n, w) {
  if (!n) return; const old = n.b[2] || 1; w = Math.max(w, 1); n.b = [n.b[0], n.b[1], w, n.b[3]];
  if (n.a?.TRANSLATION_X) n.a.TRANSLATION_X = n.a.TRANSLATION_X.map(([t, v, e]) => [t, (v * w) / old, e]);
}
/** Put one layer right after a piece of text that changed width. */
export function follow(label, num, gap = 14) { if (label?.b && num?.b) label.b = [num.b[0] + num.b[2] + gap, label.b[1], label.b[2], label.b[3]]; }
export function setRuns(n, parts) { // keeps each run's own style; parts are joined as given
  if (!n?.T) return; const b = n.b; const g = parts.map((p, i) => { const r = [...(n.T.g[i] || n.T.g[n.T.g.length - 1])]; r[0] = p.length; return r; });
  n.T.g = g; n.T.s = parts.join(''); const w = Math.max(...parts.map((p, i) => textWidth(p.replace(/\n/g, ''), g[i])));
  if (n.T.z === 'W') n.b = [n.T.h === 'C' ? b[0] + (b[2] - w) / 2 : n.T.h === 'R' ? b[0] + b[2] - w : b[0], b[1], w, b[3]];
}
/** Hold a track at `v` from time t on (easing there over `d`). */
export function endAt(n, prop, t, v, d = 0.35, at = null) {
  if (!n) return; n.a = n.a || {}; const K = n.a[prop] || [[0, at ?? v, 0]]; const before = K.filter((k) => k[0] < t);
  const last = before.length ? before[before.length - 1][1] : K[0][1]; n.a[prop] = [...before, [t, last, 0], [t + d, v, 2]];
}
export const still = (n, o) => { if (!n) return; delete n.a; n.o = o; };
export function sunny(sm, on) { // the sun/moon badge at rest
  if (!sm) return; for (const c of sm.k) { if (/^Rays/.test(c.n)) still(c, on ? 1 : 0); if (/^Moon/.test(c.n)) still(c, on ? 0 : 1); if (c.n === 'Sun') still(c, on ? 1 : 0); }
}

/** Smooth curve through points, as a polyline (so a ball can ride along it). */
export function curve(P, per = 8) {
  const out = []; for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (let j = 0; j < per; j++) { const t = j / per, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3))); }
  } out.push(P[P.length - 1]); return out;
}
export const pathD = (P) => `M ${P.map((p) => p.map((v) => Math.round(v * 10) / 10).join(' ')).join(' L ')}`;
export function offset(P, d) { return P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [p[0] - (dy / l) * d, p[1] + (dx / l) * d]; }); }
export function along(P) { // position and direction at a fraction of the length
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const T = L[L.length - 1] || 1;
  const f = (s) => { const d = Math.min(1, Math.max(0, s)) * T; let i = 1; while (i < L.length - 1 && L[i] < d) i++; const u = (d - L[i - 1]) / (L[i] - L[i - 1] || 1); const a = P[i - 1], b = P[i]; return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, deg: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI }; };
  f.len = T; return f;
}
export const rect = (n, x, y, w, h, f, extra = {}) => ({ n, t: 'RECTANGLE', b: [x, y, w, h], f: [f], ...extra });
export const line = (n, x1, y1, x2, y2, w, f, extra = {}) => { const L = Math.hypot(x2 - x1, y2 - y1), c = (x2 - x1) / (L || 1), s = (y2 - y1) / (L || 1); return { n, t: 'RECTANGLE', x: [c, s, -s, c, x1 + s * (w / 2), y1 - c * (w / 2), L, w], f: [f], r: w / 2, ...extra }; };
export { clone, setText, textOf, textWidth, walk };

// ------------------------------------------------------------------ words
export const NUM = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
export const word = (n) => NUM[n] || String(n);
export const ord = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
export const pl = (n, s, p = s + (s === s.toUpperCase() ? 'S' : 's')) => `${n.toLocaleString('en-US')} ${n === 1 ? s : p}`;
export const f1 = (x) => (Math.round(x * 10) / 10).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const f0 = (x) => Math.round(x).toLocaleString('en-US');
export const signed = (x, f = f1) => (x < 0 ? `−${f(-x)}` : `+${f(x)}`);
export const rec = (r) => `${r.W}–${r.L}${r.T ? `–${r.T}` : ''}`;
export const up = (s) => String(s).toUpperCase();
export const list = (a) => (a.length < 2 ? a.join('') : a.length === 2 ? a.join(' and ') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
