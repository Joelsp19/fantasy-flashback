// Scene player: draws the slides designed in Figma and plays their keyframes.
// Each file in data/scenes holds one slide together with the move that leads into it, as a plain
// layer tree. Short keys keep the files small:
//   n name · t type · b [x,y,w,h] · x [a,b,c,d,e,f,w,h] (rotated layers) · o opacity · f fills
//   s [colour, weight, align, dash, cap] · r radius · c clips · e effects · m mask · k children
//   p / sp filled / stroked outlines · tp centre line for self-drawing strokes
//   T text {s string, h align, z sizing, g styled runs} · a keyframe tracks [time, value, easing]

export const PALETTE = { ink: '#172b26', paper: '#f2e9d8', highlight: '#e8c74d', accent: '#ee5437', 'accent-deep': '#964330', primary: '#274d40', 'primary-deep': '#274d40', 'highlight-deep': '#5c5e33', 'highlight-text': '#e8c74d', placeholder: '#9a9d91' };
export const W = 390; export const H = 844;

const NS = 'http://www.w3.org/2000/svg';
const hex = (c) => (c?.[0] === '$' ? PALETTE[c.slice(1)] || '#f0f' : c);
const rgba = (c, a = 1) => { const h = hex(c); return a >= 1 ? h : `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`; };
export const paint = (f) => (Array.isArray(f) ? rgba(f[0], f[1]) : typeof f === 'string' ? hex(f) : null);
const FONTS = {
  Shrikhand: ['Shrikhand, "Cooper Black", serif', 400], Righteous: ['Righteous, "Arial Rounded MT Bold", sans-serif', 400],
  'Space Mono': ['"Space Mono", monospace', 700], Inter: ['Inter, system-ui, sans-serif', 400], 'Noto Sans': ['"Noto Sans", system-ui, sans-serif', 400],
};

// ------------------------------------------------------------------ layer tree helpers
export const clone = (n) => structuredClone(n);
export function walk(n, fn, parent = null) { if (fn(n, parent) === false) return; for (const c of [...(n.k || [])]) walk(c, fn, n); }
export function find(n, name) {
  const ok = typeof name === 'function' ? name : name instanceof RegExp ? (x) => name.test(x.n) : (x) => x.n === name;
  let hit = null; walk(n, (x) => { if (hit) return false; if (x !== n && ok(x)) { hit = x; return false; } return true; }); return hit;
}
export function findAll(n, name) {
  const ok = typeof name === 'function' ? name : name instanceof RegExp ? (x) => name.test(x.n) : (x) => x.n === name;
  const out = []; walk(n, (x) => { if (x !== n && ok(x)) out.push(x); return true; }); return out;
}
export const textOf = (n) => n?.T?.s ?? '';

// ------------------------------------------------------------------ text measuring
const ctx = document.createElement('canvas').getContext('2d');
export function fontOf(run, size = run[2]) {
  const [fam, style] = run[1].split('|'); const [stack, w] = FONTS[fam] || FONTS.Inter;
  const black = /Black/.test(style); const ital = /Italic/.test(style); const cond = /SemiCondensed/.test(style);
  return { css: `${ital ? 'italic ' : ''}${black ? 900 : w} ${cond ? 'semi-condensed ' : ''}${size}px ${stack}`, stack, weight: black ? 900 : w, ital, cond };
}
export const spacing = (v, size) => (!v ? 0 : v[0] === 'P' ? (Number(v.slice(1)) / 100) * size : Number(v.slice(1)));
export function textWidth(str, run, size = run[2]) {
  ctx.font = fontOf(run, size).css; const ls = spacing(run[5], size);
  return Math.max(...String(str).split('\n').map((l) => ctx.measureText(l).width + ls * l.length));
}

/**
 * Put new words in a text layer. The text keeps its anchor (left, centre or right) and shrinks
 * if it would be wider than `max` (by default the space the design gave it).
 */
export function setText(n, str, { max, lines = 1, min = 0.45 } = {}) {
  if (!n?.T) return n;
  str = String(str ?? ''); const T = n.T; const run = [...T.g[0]]; const b = n.b || [n.x[4], n.x[5], n.x[6], n.x[7]];
  const boxW = b[2]; const limit = max ?? (T.z === 'W' ? Math.max(boxW, 24) : boxW);
  if (lines > 1) str = balance(str, run, limit, lines);
  const size0 = run[2]; const w0 = textWidth(str, run); let size = size0;
  if (w0 > limit) size = Math.max(size0 * min, (size0 * limit) / w0);
  run[0] = str.length; run[2] = size; T.g = [run];
  const was = String(T.s).split('\n').length; const now = str.split('\n').length; T.s = str;
  const lh = typeof run[4] === 'string' ? (run[4][0] === 'P' ? (Number(run[4].slice(1)) / 100) * size : Number(run[4].slice(1))) : size * 1.2;
  const lh0 = b[3] / was; const w = textWidth(str, run); const h = lh * now;
  const set = (x, y, ww, hh) => { if (n.b) n.b = [x, y, ww, hh]; else { n.x[6] = ww; n.x[7] = hh; } };
  if (T.z === 'W') {
    const x = T.h === 'C' ? b[0] + (boxW - w) / 2 : T.h === 'R' ? b[0] + boxW - w : b[0];
    set(x, b[1] + (lh0 * was - h) / 2 * (was === now ? 1 : 0), w, h);
  } else if (size !== size0 && T.z !== 'N') set(b[0], b[1] + (lh0 - lh) / 2, boxW, h);
  return n;
}
/** Split a line into up to `n` evenly filled lines, only when it doesn't already fit. */
export function balance(str, run, width, n = 2) {
  if (str.includes('\n') || textWidth(str, run) <= width) return str;
  const words = str.split(' '); if (words.length < 2) return str;
  let best = null;
  const tryCuts = (cuts) => { const ls = []; let p = 0; for (const c of [...cuts, words.length]) { ls.push(words.slice(p, c).join(' ')); p = c; } const w = Math.max(...ls.map((l) => textWidth(l, run))); if (!best || w < best.w * (ls.length > best.ls.length ? 0.97 : 1)) best = { w, ls }; return w; };
  for (let i = 1; i < words.length; i++) tryCuts([i]);
  if (n > 2 && best.w > width) for (let i = 1; i < words.length - 1; i++) for (let j = i + 1; j < words.length; j++) tryCuts([i, j]);
  return best.ls.join('\n');
}

// ------------------------------------------------------------------ drawing
export const inv = ([a, b, c, d, e, f]) => { const D = a * d - b * c; return [d / D, -b / D, -c / D, a / D, (c * f - d * e) / D, (b * e - a * f) / D]; };
export const mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
export const matOf = (n) => (n.b ? [1, 0, 0, 1, n.b[0], n.b[1]] : n.x.slice(0, 6));
const svgEl = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) if (at[k] != null) e.setAttribute(k, at[k]); return e; };
const px = (v) => `${Math.round(v * 100) / 100}px`;

function shadowCss(e, filter) { return filter ? `drop-shadow(${px(e[3])} ${px(e[4])} ${px(e[5] / 2)} ${rgba(e[1], e[2])})` : `${px(e[3])} ${px(e[4])} ${px(e[5])} ${rgba(e[1], e[2])}`; }

// Screens are rarely exactly 390 by 844. Whatever touches an edge of the slide runs on past it, as far as the player
// asks for with --bx (sides) and --by (top and bottom), so backgrounds fill the whole screen. `at`: where the parent is.
const MORE = 100;
function edges(n, at, w, h) {
  if (!at || !n.b || n.t === 'TEXT') return null; const K = n.a || {}; const ends = (k) => (K[k] ? [K[k][0][1], K[k][K[k].length - 1][1]] : [0, 0]); const X = ends('TRANSLATION_X').map((v) => at[0] + n.b[0] + v), Y = ends('TRANSLATION_Y').map((v) => at[1] + n.b[1] + v);
  const e = { L: X.some((x) => x <= 0.5 && x + w > 1), R: X.some((x) => x + w >= W - 0.5 && x < W - 1), T: Y.some((y) => y <= 0.5 && y + h > 1), B: Y.some((y) => y + h >= H - 0.5 && y < H - 1),
    l: X.some((x) => Math.abs(x) < 1), r: X.some((x) => Math.abs(x + w - W) < 1), t: Y.some((y) => Math.abs(y) < 1), b: Y.some((y) => Math.abs(y + h - H) < 1) }; /* small letters: it ends right there */ return e.L || e.R || e.T || e.B ? e : null;
}
function runOn(st, e, c, solid) { // the same colour, past the edges it touches
  const out = []; for (const x of [e.L && -1, 0, e.R && 1]) for (const y of [e.T && -1, 0, e.B && 1]) if (x !== false && y !== false && (x || y) && (solid || !x || !y)) out.push(`calc(${x} * var(--bx, 0px)) calc(${y} * var(--by, 0px)) 0 0 ${c}`); st.boxShadow = out.join(',');
}
const openClip = (e) => `inset(${['T', 'R', 'B', 'L'].map((k) => (e[k] ? `calc(-1 * var(--b${k === 'T' || k === 'B' ? 'y' : 'x'}, 0px))` : '0px')).join(' ')})`;
function corners(d) { // the points of a shape with straight sides only
  if (/[^MLHVZ\d\s.,e-]/.test(d) || (d.match(/M/g) || []).length !== 1) return null; const out = []; let x = 0, y = 0;
  for (const [, c, v] of d.matchAll(/([MLHVZ])([^MLHVZ]*)/g)) { const q = (v.match(/-?\d*\.?\d+(?:e-?\d+)?/g) || []).map(Number); if (c === 'H') for (const a of q) out.push([x = a, y]); else if (c === 'V') for (const a of q) out.push([x, y = a]); else for (let i = 0; i + 1 < q.length; i += 2) out.push([x = q[i], y = q[i + 1]]); }
  return out.length > 2 ? out : null;
}
function widen(d, e, w, h) { // a shape that ends exactly at an edge carries on straight past it
  let pts = corners(d); if (!pts) return d;
  for (const [axis, size, low, high] of [[0, w, e.l, e.r], [1, h, e.t, e.b]]) {
    const side = (p) => (low && Math.abs(p[axis]) < 0.6 ? -1 : high && Math.abs(p[axis] - size) < 0.6 ? 1 : 0); const out = [];
    pts.forEach((p, i) => { const s = side(p); if (!s) { out.push(p); return; } const far = [...p]; far[axis] += s * MORE; const before = side(pts[(i + pts.length - 1) % pts.length]) === s, after = side(pts[(i + 1) % pts.length]) === s; if (!before) out.push(p); out.push(far); if (!after) out.push(p); }); pts = out;
  }
  return `M${pts.map((p) => p.join(' ')).join('L')}Z`;
}

/** Draw one layer (and its children). `anims` collects every animated layer. */
export function draw(n, anims, parentGroup = null, at = null) {
  const el = document.createElement('div'); el.className = 'n'; const st = el.style;
  let m = matOf(n); if (parentGroup) m = mul(inv(parentGroup), m);
  const [w, h] = n.b ? [n.b[2], n.b[3]] : [n.x[6], n.x[7]];
  st.width = px(w); st.height = px(h);
  const plain = m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1;
  const base = plain ? `translate(${px(m[4])},${px(m[5])})` : `matrix(${m.map((v) => Math.round(v * 1e4) / 1e4).join(',')})`;
  st.transform = base; if (n.o != null) st.opacity = n.o;
  if (n.act) { el.dataset.action = n.act; st.cursor = 'pointer'; st.pointerEvents = 'auto'; }
  const isText = n.t === 'TEXT'; const isPath = n.p || n.sp || n.tp; const round = n.t === 'ELLIPSE' && !n.p;
  const fills = (n.f || []); const edge = edges(n, at, w, h); const here = !at || !n.b ? null : n.t === 'GROUP' ? at : [at[0] + n.b[0], at[1] + n.b[1]];

  if (isText) drawText(n, el, w);
  else if (isPath) {
    const svg = svgEl('svg', { width: Math.max(1, w), height: Math.max(1, h), viewBox: `0 0 ${Math.max(1, w)} ${Math.max(1, h)}` }); svg.style.cssText = 'position:absolute;left:0;top:0;overflow:visible';
    if (n.tp) { const p = svgEl('path', { d: n.tp, fill: 'none', stroke: paint(n.s[0]), 'stroke-width': n.s[1], 'stroke-linecap': n.s[4] === 'ROUND' ? 'round' : 'butt', 'stroke-linejoin': 'round', pathLength: 1 }); svg.append(p); el._trim = p; }
    else {
      for (const f of fills) { const c = paint(f); if (c) for (const d of n.p || []) svg.append(svgEl('path', { d: edge && d[0] !== '!' ? widen(d, edge, w, h) : d.replace('!', ''), fill: c, 'fill-rule': d[0] === '!' ? 'evenodd' : 'nonzero' })); }
      if (edge?.l && edge.r && n.p) for (const p of [...svg.children]) if (/[CQ]/.test(p.getAttribute('d'))) { // a wave rolls on, mirrored, and what it stands on goes down further
        for (const at of [1, 2 * w - 1]) { const q = p.cloneNode(); q.setAttribute('transform', `matrix(-1 0 0 1 ${at} 0)`); svg.append(q); }
        if (edge.B) svg.append(svgEl('rect', { x: -MORE, y: h - 1, width: w + 2 * MORE, height: MORE, fill: p.getAttribute('fill') }));
      }
      if (n.s) for (const d of n.sp || []) svg.append(svgEl('path', { d, fill: paint(n.s[0]) }));
    }
    el.append(svg);
  } else {
    const r = round ? '50%' : Array.isArray(n.r) ? n.r.map(px).join(' ') : n.r ? px(Math.min(n.r, Math.max(w, h))) : '';
    if (r) st.borderRadius = r;
    for (const f of fills) {
      if (f && typeof f === 'object' && !Array.isArray(f)) {
        if (f.g) { const deg = Math.atan2(f.x[1][0], f.x[0][0]) * 180 / Math.PI + 90; st.backgroundImage = `linear-gradient(${Math.round(180 - deg + 90)}deg, ${f.s.map(([p, c, a]) => `${rgba(c, a)} ${p * 100}%`).join(',')})`; }
        else if (f.url) { st.backgroundImage = `url("${f.url}")`; st.backgroundSize = f.size || 'cover'; st.backgroundPosition = f.pos || 'center'; st.backgroundRepeat = 'no-repeat'; }
      } else { st.backgroundColor = paint(f); if (edge && !r) runOn(st, edge, paint(f), typeof f === 'string'); }
    }
    if (n.letter) { const s = document.createElement('span'); s.textContent = n.letter; s.style.cssText = `position:absolute;inset:0;display:grid;place-items:center;font:${px(w * 0.5)} Shrikhand,serif;color:${PALETTE.paper}`; el.append(s); }
  }
  if (n.c) { if (edge && !n.r) st.clipPath = openClip(edge); else st.overflow = 'hidden'; }

  let host = el; const grp = n.t === 'GROUP' ? matOf(n) : null;
  for (const c of n.k || []) {
    if (c.m) { // a mask hides everything drawn after it inside this parent
      if (c.t === 'VECTOR') continue;
      const cm = grp ? mul(inv(grp), matOf(c)) : matOf(c); const mw = c.b[2]; const mh = c.b[3];
      const box = document.createElement('div'); box.className = 'n'; box.style.cssText = `width:${px(mw)};height:${px(mh)};transform:translate(${px(cm[4])},${px(cm[5])});overflow:hidden;border-radius:${c.t === 'ELLIPSE' ? '50%' : px(c.r || 0)}`;
      const cut = (c.f || []).find((f) => f?.url); if (cut) { const v = `url("${cut.url}") center / ${cut.size || 'cover'} no-repeat`; box.style.webkitMask = v; box.style.mask = v; } // a photo's outline
      const fade = (c.f || []).find((f) => f?.g); if (fade) { const [x, y] = fade.x[0]; const v = `linear-gradient(${Math.round((Math.atan2(x, -y) * 180) / Math.PI)}deg, ${fade.s.map(([p, , a]) => `rgba(0,0,0,${a}) ${p * 100}%`).join(',')})`; box.style.webkitMask = v; box.style.mask = v; } // fades out
      const un = document.createElement('div'); un.className = 'n'; un.style.transform = `translate(${px(-cm[4])},${px(-cm[5])})`; box.append(un); el.append(box); host = un; continue;
    }
    host.append(draw(c, anims, grp, here));
  }
  if (n.s && !isPath && !isText) {
    const [c, wt, al, dash] = n.s; const b = document.createElement('div'); const widths = Array.isArray(wt) ? wt : [wt, wt, wt, wt]; const out = al === 'O' ? widths[0] : al === 'C' ? widths[0] / 2 : 0;
    const rad = round ? '50%' : Array.isArray(n.r) ? n.r.map((v) => px(v + out)).join(' ') : px((n.r || 0) + (n.r ? out : 0));
    b.style.cssText = `position:absolute;inset:${px(-out)};box-sizing:border-box;border-style:${dash ? 'dashed' : 'solid'};border-color:${paint(c)};border-width:${widths.map(px).join(' ')};border-radius:${rad};pointer-events:none`;
    if (edge && !n.r && !widths[1] && !widths[3]) { if (edge.L) b.style.left = 'calc(-1 * var(--bx, 0px))'; if (edge.R) b.style.right = 'calc(-1 * var(--bx, 0px))'; }
    el.append(b);
  }
  if (n.e) {
    const D = n.e.filter((e) => e[0] === 'D');
    if (D.length && isText) st.textShadow = D.map((e) => shadowCss(e)).join(',');
    else if (D.length && (isPath || !fills.length)) st.filter = D.map((e) => shadowCss(e, true)).join(' ');
    else if (D.length) st.boxShadow = D.map((e) => shadowCss(e)).join(',');
    if (n.e.some((e) => e[0] === 'LAYER_BLUR')) st.filter = 'blur(8px)';
  }
  if (n.a && anims) anims.push(new Anim(el, n, base, plain ? null : m, w, h));
  return el;
}

function drawText(n, el, w) {
  const T = n.T; const st = el.style; let i = 0;
  st.whiteSpace = T.z === 'W' ? 'pre' : 'pre-wrap'; st.textAlign = { L: 'left', C: 'center', R: 'right', J: 'justify' }[T.h];
  if (T.z === 'W') { // grow from the anchor, so tiny font differences never shift centred text
    const s = document.createElement('div'); s.style.cssText = `position:absolute;top:0;width:max-content;${T.h === 'C' ? 'left:50%;transform:translateX(-50%)' : T.h === 'R' ? 'right:0' : 'left:0'}`; el.append(s); el._t = s;
  } else if (T.v === 'C') { st.display = 'flex'; st.flexDirection = 'column'; st.justifyContent = 'center'; }
  const host = el._t || el; const box = document.createElement('div'); host.append(box);
  for (const run of T.g) {
    const s = document.createElement('span'); const f = fontOf(run); const size = run[2];
    s.textContent = T.s.slice(i, i + run[0]); i += run[0];
    const lh = !run[4] ? 'normal' : run[4][0] === 'P' ? Number(run[4].slice(1)) / 100 : px(Number(run[4].slice(1)));
    s.style.cssText = `font-family:${f.stack};font-weight:${f.weight};font-size:${px(size)};line-height:${lh};color:${paint(run[3]) || 'inherit'};${f.ital ? 'font-style:italic;' : ''}${f.cond ? 'font-stretch:87.5%;' : ''}${run[5] ? `letter-spacing:${px(spacing(run[5], size))};` : ''}${run[6] === 'UPPER' ? 'text-transform:uppercase;' : ''}`;
    box.append(s);
    if (i === run[0]) { box.style.lineHeight = lh === 'normal' ? 'normal' : lh; box.style.fontSize = px(size); box.style.fontFamily = f.stack; }
  }
}

// ------------------------------------------------------------------ keyframes
function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  return (x) => { let t = x; for (let i = 0; i < 6; i++) { const e = ((ax * t + bx) * t + cx) * t - x; const d = (3 * ax * t + 2 * bx) * t + cx; if (Math.abs(e) < 1e-5 || !d) break; t -= e / d; } return ((ay * t + by) * t + cy) * t; };
}
const EASE = [(t) => t, bezier(0.42, 0, 1, 1), bezier(0, 0, 0.58, 1), bezier(0.42, 0, 0.58, 1), () => 0];
const cache = new Map();
const easeOf = (e) => { if (typeof e === 'number') return EASE[e]; const k = e.join(); if (!cache.has(k)) cache.set(k, bezier(...e)); return cache.get(k); };

export function valueAt(K, t) {
  if (t <= K[0][0]) return K[0][1];
  const last = K[K.length - 1]; if (t >= last[0]) return last[1];
  let lo = 0, hi = K.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (K[m][0] <= t) lo = m; else hi = m; }
  const a = K[lo], b = K[hi]; return a[1] + (b[1] - a[1]) * easeOf(b[2])((t - a[0]) / (b[0] - a[0]));
}

class Anim {
  constructor(el, n, base, m, w, h) {
    this.el = el; this.a = n.a; this.base = base; this.m = m; this.w = w; this.h = h; this.o = n.o ?? 1;
    const ts = Object.values(n.a).map((K) => [K.find((k, i) => i && k[1] !== K[0][1]) ? K[Math.max(0, K.findIndex((k, i) => i && k[1] !== K[0][1]) - 1)][0] : Infinity, K[K.length - 1][0]]);
    this.t0 = Math.min(...ts.map((t) => t[0])); this.t1 = Math.max(...ts.map((t) => t[1])); this.state = null; this.moves = ['TRANSLATION_X', 'TRANSLATION_Y', 'SCALE_X', 'SCALE_Y', 'ROTATION'].some((k) => n.a[k]);
  }
  set(t) {
    const phase = t <= this.t0 ? 0 : t >= this.t1 ? 2 : 1; if (phase !== 1 && this.state === phase) return; this.state = phase;
    const { a, el } = this; const v = (k, d) => (a[k] ? valueAt(a[k], t) : d);
    if (a.OPACITY) { const o = v('OPACITY'); el.style.opacity = Math.round(o * 1000) / 1000; el.style.visibility = o < 0.004 ? 'hidden' : 'visible'; if (o < 0.004 && phase === 1) return; }
    if (this.moves) {
      const tx = v('TRANSLATION_X', 0), ty = v('TRANSLATION_Y', 0), sx = v('SCALE_X', 1), sy = v('SCALE_Y', 1), r = v('ROTATION', 0);
      const P = (x) => Math.round(x * 1000) / 1000;
      el.style.transform = `translate(${P(tx)}px,${P(ty)}px) ${this.base}${sx !== 1 || sy !== 1 || r ? ` translate(${P(this.w / 2)}px,${P(this.h / 2)}px) rotate(${P(-r)}deg) scale(${P(sx)},${P(sy)}) translate(${P(-this.w / 2)}px,${P(-this.h / 2)}px)` : ''}`;
    }
    if (el._trim) { const s = v('PATH_TRIM_START', 0), e = v('PATH_TRIM_END', 1); const L = Math.max(0, e - s); el._trim.style.strokeDasharray = L >= 0.999 ? '' : `${L} 2`; el._trim.style.strokeDashoffset = -s; el._trim.style.visibility = L < 0.001 ? 'hidden' : 'visible'; }
  }
}

/** The finished state of a layer tree: every track held at its last value, hidden layers gone. */
export function freeze(n) {
  const end = (K) => K[K.length - 1][1]; const o = n.a?.OPACITY ? end(n.a.OPACITY) : n.o ?? 1; if (o < 0.004) return null;
  const c = { ...n }; if (n.a) { c.a = {}; for (const k in n.a) c.a[k] = [[0, end(n.a[k]), 0]]; } if (n.k) c.k = n.k.map(freeze).filter(Boolean); return c;
}

/** Build a playable scene. `root` is a 390×844 layer tree. */
export class Scene {
  constructor(root, dur) { this.anims = []; this.el = draw({ ...root, b: [0, 0, W, H], x: undefined, c: 1 }, this.anims, null, [0, 0]); this.el.classList.add('scene'); this.dur = dur || 0; this.t = 0; this.seek(0); }
  seek(t) { this.t = t; for (const a of this.anims) a.set(t); }
  play(from = 0, done) {
    this.stop(); let last = null; this.seek(from); this.playing = true;
    const tick = (now) => {
      if (!this.playing) return;
      if (last != null) this.t += Math.min(0.1, (now - last) / 1000); last = now; // never skip ahead after a hiccup
      if (this.t >= this.dur) { this.seek(this.dur); this.playing = false; done?.(); return; }
      this.seek(this.t); this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }
  stop() { this.playing = false; cancelAnimationFrame(this.raf); }
  finish() { this.stop(); this.seek(this.dur); }
}
