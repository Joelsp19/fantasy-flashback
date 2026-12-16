// Draws a finished slide onto a canvas, for images people can save and share.
import { W, H, fontOf, spacing, paint, matOf, mul, inv } from './scene.js';

const pictures = new Map();
const open = (url) => new Promise((ok) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = () => ok(null); im.src = url; });
/** The slide itself already put these pictures in the browser's cache, in a form that can't be drawn
 *  onto a canvas. So ask for a fresh copy when the first try is refused. */
async function fetchPicture(url) {
  const im = await open(url); if (im) return im;
  try { const r = await fetch(url, { mode: 'cors', cache: 'reload' }); return r.ok ? await open(URL.createObjectURL(await r.blob())) : null; } catch { return null; }
}
const picture = (url) => { if (!pictures.has(url)) { const p = fetchPicture(url); pictures.set(url, p); p.then((im) => { if (!im) pictures.delete(url); }); } return pictures.get(url); };
const urls = (n, out = new Set()) => { for (const f of n.f || []) if (f?.url) out.add(f.url); for (const c of n.k || []) urls(c, out); return out; };
const last = (n, k, d) => (n.a?.[k] ? n.a[k][n.a[k].length - 1][1] : d);

/** Where a layer ends up: its resting place plus the final value of any movement. */
function matrix(n, w, h) {
  let m = matOf(n); const sx = last(n, 'SCALE_X', 1), sy = last(n, 'SCALE_Y', 1), r = (-last(n, 'ROTATION', 0) * Math.PI) / 180; const c = Math.cos(r), s = Math.sin(r);
  m = mul([1, 0, 0, 1, last(n, 'TRANSLATION_X', 0), last(n, 'TRANSLATION_Y', 0)], m); if (sx !== 1 || sy !== 1 || r) m = mul(m, mul([1, 0, 0, 1, w / 2, h / 2], mul([c * sx, s * sx, -s * sy, c * sy, 0, 0], [1, 0, 0, 1, -w / 2, -h / 2]))); return m;
}
function outline(c, n, w, h, grow = 0) {
  c.beginPath(); if (n.t === 'ELLIPSE') { c.ellipse(w / 2, h / 2, Math.max(0, w / 2 + grow), Math.max(0, h / 2 + grow), 0, 0, 7); return; }
  const cap = (r) => Math.max(0, Math.min((r || 0) + (r ? grow : 0), (Math.min(w, h) + 2 * grow) / 2)); c.roundRect(-grow, -grow, w + 2 * grow, h + 2 * grow, Array.isArray(n.r) ? n.r.map(cap) : cap(n.r));
}

export async function paintSlide(root, scale = 3) {
  const cv = document.createElement('canvas'); cv.width = W * scale; cv.height = H * scale; const c = cv.getContext('2d'); const got = new Map(); await Promise.all([...urls(root)].map(async (u) => got.set(u, await picture(u)))); await document.fonts.ready;
  const shade = (e) => { c.shadowColor = paint([e[1], e[2]]); c.shadowOffsetX = e[3] * scale; c.shadowOffsetY = e[4] * scale; c.shadowBlur = e[5] * scale; }; const noShade = () => { c.shadowColor = 'transparent'; };
  const draw = (n, P, alpha) => {
    const [w, h] = n.b ? n.b.slice(2) : n.x.slice(6); const o = alpha * last(n, 'OPACITY', n.o ?? 1); if (o < 0.004) return; const M = mul(P, matrix(n, w, h)); c.save(); c.setTransform(...M); c.globalAlpha = o; const drop = (n.e || []).find((e) => e[0] === 'D');
    if (n.t === 'TEXT') words(n, w, h, (n.e || []).filter((e) => e[0] === 'D'));
    else if (n.p || n.sp || n.tp) {
      if (drop) shade(drop); for (const f of n.f || []) { const col = paint(f); if (col) for (const d of n.p || []) { c.fillStyle = col; c.fill(new Path2D(d.replace('!', '')), d[0] === '!' ? 'evenodd' : 'nonzero'); } }
      if (n.s) { if (n.tp) { const a = last(n, 'PATH_TRIM_START', 0), b = last(n, 'PATH_TRIM_END', 1); if (b - a > 0.001) { const g = document.createElementNS('http://www.w3.org/2000/svg', 'path'); g.setAttribute('d', n.tp); const L = g.getTotalLength(); c.setLineDash(b - a >= 0.999 ? [] : [L * (b - a), L * 2]); c.lineDashOffset = -a * L; c.strokeStyle = paint(n.s[0]); c.lineWidth = n.s[1]; c.lineCap = n.s[4] === 'ROUND' ? 'round' : 'butt'; c.lineJoin = 'round'; c.stroke(new Path2D(n.tp)); c.setLineDash([]); } } else { c.fillStyle = paint(n.s[0]); for (const d of n.sp || []) c.fill(new Path2D(d)); } } noShade();
    } else {
      if (drop && (n.f || []).length) shade(drop);
      for (const f of n.f || []) {
        outline(c, n, w, h); if (f?.url) { const im = got.get(f.url); if (im) { c.save(); c.clip(); const k = f.size === '78%' ? (0.78 * w) / im.width : Math.max(w / im.width, h / im.height); c.drawImage(im, (w - im.width * k) / 2, (h - im.height * k) / 2, im.width * k, im.height * k); c.restore(); } }
        else if (f?.g) { const g = c.createLinearGradient(0, 0, 0, h); for (const [p, col, a] of f.s) g.addColorStop(p, paint([col, a])); c.fillStyle = g; c.fill(); } else { c.fillStyle = paint(f) || 'transparent'; c.fill(); } noShade();
      }
      if (n.letter) { c.fillStyle = paint('$paper'); c.font = `${w * 0.5}px Shrikhand, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n.letter, w / 2, h * 0.53); }
    }
    if (n.c) { outline(c, { ...n, t: n.t === 'ELLIPSE' ? 'ELLIPSE' : '' }, w, h); c.clip(); }
    const Q = n.t === 'GROUP' ? mul(M, inv(matOf(n))) : M; let masked = 0;
    for (const k of n.k || []) { if (k.m) { if (k.t === 'VECTOR') continue; c.save(); masked++; const [kw, kh] = k.b ? k.b.slice(2) : k.x.slice(6); c.setTransform(...mul(Q, matOf(k))); outline(c, k, kw, kh); c.clip(); continue; } draw(k, Q, o); } while (masked--) c.restore();
    if (n.s && n.t !== 'TEXT' && !(n.p || n.sp || n.tp)) { const [col, wt, al, dash] = n.s; c.setTransform(...M); c.globalAlpha = o; c.strokeStyle = c.fillStyle = paint(col); if (Array.isArray(wt)) { const [t, r, b, l] = wt; c.fillRect(0, 0, w, t); c.fillRect(w - r, 0, r, h); c.fillRect(0, h - b, w, b); c.fillRect(0, 0, l, h); } else if (wt) { c.lineWidth = wt; if (dash) c.setLineDash([wt * 3, wt * 3]); outline(c, n, w, h, al === 'O' ? wt / 2 : al === 'C' ? 0 : -wt / 2); c.stroke(); c.setLineDash([]); } }
    c.restore();
  };
  function words(n, w, h, drops) { // same line boxes as the browser: the font sits in the middle of its line
    const T = n.T; const lines = [[]]; let i = 0; const use = (r) => { const f = fontOf(r); c.font = f.css; if ('letterSpacing' in c) c.letterSpacing = `${spacing(r[5], r[2])}px`; return f; };
    for (const r of T.g) { let s = T.s.slice(i, i + r[0]); i += r[0]; if (r[6] === 'UPPER') s = s.toUpperCase(); s.split('\n').forEach((part, k) => { if (k) lines.push([]); if (T.z === 'W') { lines[lines.length - 1].push([part, r]); return; } use(r); let cur = ''; const used = () => lines[lines.length - 1].reduce((a, [t]) => a + c.measureText(t).width, 0); for (const word of part.split(/(?<= )/)) { if (cur && used() + c.measureText((cur + word).trimEnd()).width > w + 0.5) { lines[lines.length - 1].push([cur.trimEnd(), r]); lines.push([]); cur = ''; } cur += word; } lines[lines.length - 1].push([cur, r]); }); }
    const boxes = lines.map((l) => { let lh = 0, up = 0, down = 0; for (const [, r] of l) { use(r); const m = c.measureText('Hg'); up = Math.max(up, m.fontBoundingBoxAscent); down = Math.max(down, m.fontBoundingBoxDescent); lh = Math.max(lh, !r[4] ? up + down : r[4][0] === 'P' ? (Number(r[4].slice(1)) / 100) * r[2] : Number(r[4].slice(1))); } return { lh, base: (lh - up - down) / 2 + up }; });
    c.textBaseline = 'alphabetic'; c.textAlign = 'left'; const soft = drops.find((e) => e[5]), hard = drops.filter((e) => !e[5]).reverse(); const total = boxes.reduce((a, b) => a + b.lh, 0); const top = T.v === 'C' && T.z !== 'W' ? (h - total) / 2 : 0;
    // hard shadows are copies of the words underneath, so any number can stack and they tilt with the text
    const pass = (e) => { let y = top;
      lines.forEach((l, j) => { const ws = l.map(([t, r]) => { use(r); return c.measureText(t).width; }); const lw = ws.reduce((a, b) => a + b, 0); let x = T.h === 'C' ? (w - lw) / 2 : T.h === 'R' ? w - lw : 0; l.forEach(([t, r], k) => { use(r); c.fillStyle = e ? paint([e[1], e[2]]) : paint(r[3]) || '#000'; c.fillText(t, x + (e ? e[3] : 0), y + boxes[j].base + (e ? e[4] : 0)); x += ws[k]; }); y += boxes[j].lh; }); };
    for (const e of hard) pass(e); if (soft) shade(soft); pass(null); noShade();
  }
  const bg = paint((root.f || [])[0]); if (bg) { c.fillStyle = bg; c.fillRect(0, 0, cv.width, cv.height); } for (const k of root.k) draw(k, [scale, 0, 0, scale, 0, 0], 1); return cv;
}
