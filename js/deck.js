// Puts the story together for one manager: which slides there are, and each slide's moving scene.
import { Scene, clone, find, freeze, valueAt } from './scene.js';
import { Scope, broken } from './bindkit.js';
import A from './slides-a.js'; import B from './slides-b.js'; import C from './slides-c.js'; import D from './slides-d.js'; import E from './slides-e.js'; import drawn from './slides-f.js';
import { META } from './meta.js';
import { NEEDS } from './kind.js';
import { MORE } from './trophies.js';

const ALL = [...A, ...B, ...C, ...D, ...E, drawn.TIMELINE]; ALL.splice(ALL.findIndex((d) => d.id === '10.3') + 1, 0, drawn.INJURY);
const DEFS = Object.fromEntries(ALL.map((d) => [d.id, d]));
export const ORDER = ALL.map((d) => d.id);
// The slide a scene file was designed to follow. Slides drawn in code came later, so the files don't know them.
const before = (k) => { let i = ORDER.indexOf(k) - 1; while (!DEFS[k].drawn && DEFS[ORDER[i]]?.drawn) i--; return ORDER[i]; };
const files = new Map();
const load = (k) => { if (!files.has(k)) { const p = fetch(`data/scenes/${k}.json`).then((r) => { if (!r.ok) throw new Error(`Scene ${k}: ${r.status}`); return r.json(); }); p.catch(() => files.delete(k)); files.set(k, p); } return files.get(k); };

// things flying between two slides that also show the manager's data
const PROPS = {
  '6.4': [/^Photo joint$/, (S, F) => S.photo(/^Photo · /, F.pickups.find((p) => p.pts > 0).pid)], '6.5': [/^Photo joint$/, (S, F) => S.photo(/^Photo · /, F.pickups.find((p) => p.pts > 0).pid)],
  '10.2': [/^Score · /, (S, F) => DEFS['10.1'].bind(S, F)], '11.1': [/^Trophy$/, (S, F) => DEFS['11.1'].extra(S, F)], '11.4': [/^8-ball$/, (S, F) => DEFS['11.4'].extra(S, F)], '12.2': [/^Photo · /, (S, F) => DEFS['12.1'].extra(S, F)],
};
const hasContent = (n) => n.n === 'Content' || (n.k || []).some(hasContent);
function leaving(root, key) { // the copy of the previous slide inside this slide's scene
  if (key === '1.1' || key === '7.1') return null;
  const named = find(root, (n) => /\((leaving|moves out|moves up|pans out|drops away)\)$/.test(n.n)); if (named) return named;
  if (key === '6.1') return find(root, /Your scoring range$/); // this copy has no label of its own
  const two = root.k.filter(hasContent); return two.length > 1 ? two[0] : two.length && key === '7.1a' ? two[0] : null;
}
const parentOf = (root, node) => { if ((root.k || []).includes(node)) return root; for (const c of root.k || []) { const p = parentOf(c, node); if (p) return p; } return null; };

/** Let a layer that would appear at full size grow in instead. */
function growIn(n, d = 0.25) {
  const O = n?.a?.OPACITY; if (!O) return; const t = O.filter((q) => q[1] === 0 && q[0] < 1).pop()?.[0] ?? 0;
  for (const k of ['SCALE_X', 'SCALE_Y']) { const K = n.a[k] || [[0, 1, 0]]; n.a[k] = [[0, 0.05, 0], [t, 0.05, 0], [t + d, valueAt(K, t + d), 2], ...K.filter((q) => q[0] > t + d)]; }
}

const KEEPS = new Set(['2.1', '5.4', '10.3']); // these go on using the sky, sun or colour of the slide before them

export class Deck {
  constructor(F) {
    this.F = F; this.ready = new Map();
    this.keys = ORDER.filter((k) => { try { return (!NEEDS[k] || NEEDS[k](F.M.kind)) && (!DEFS[k].when || DEFS[k].when(F)); } catch (e) { console.warn('Skipping slide', k, e); return false; } });
    this.groups = []; let last = null;
    for (const k of this.keys) { const l = META[k].label; if (l && l === last) this.groups[this.groups.length - 1].push(k); else this.groups.push([k]); last = l; }
  }
  async start() { this.F.art = { ...await load('art'), ...MORE }; }
  has(k) { return this.keys.includes(k); }
  button(k) { // what the button under the slide says
    const m = META[k]; const g = this.groups.find((x) => x.includes(k)); const left = g.length - 1 - g.indexOf(k); const nextKey = this.keys[this.keys.indexOf(k) + 1]; if (!m.label) return null; if (!nextKey) return null;
    if (/more on this/.test(m.btn || '')) return left ? `${left} more on this →` : 'Next topic ↓'; const plain = /^Next/.test(m.btn || 'Next'); if (!plain && ORDER[ORDER.indexOf(k) + 1] === nextKey) return m.btn; return left ? 'Next →' : 'Next topic ↓';
  }

  /** Fill one scene file. `prev` is the slide on screen now (null when opened directly). */
  async fill(key, prev) {
    const own = DEFS[key]?.drawn; const raw = own ? DEFS[key].make(this.F) : await load(key); const root = own ? raw.root : clone(raw.root); const { F } = this; const slide = key === '7.1a' ? null : key; const exp = key === '7.1a' ? '6.5' : before(key);
    const gone = leaving(root, key); const [re, extra] = PROPS[key] || []; const props = re ? root.k.filter((n) => re.test(n.n)) : []; const direct = prev === exp;
    if (gone) {
      if (!own && (direct || !prev) && this.has(exp)) DEFS[exp].bind?.(new Scope(gone, [], F), F);
      else {
        gone.k = prev ? await this.rest(prev) : []; delete gone.f; if (key === '10.3') root.f = ['$accent'];
        const sw = raw.sw || 1; const out = gone.a?.OPACITY || gone.a?.TRANSLATION_X || gone.a?.TRANSLATION_Y; if (!out) gone.a = { ...gone.a, OPACITY: [[0, 1, 0], [sw * 0.4, 1, 0], [sw, 0, 3]] };
      }
    }
    if (props.length) { if (direct || (!prev && this.has(exp))) extra(new Scope({ n: '', k: props }, [], F), F); else root.k = root.k.filter((n) => !props.includes(n)); }
    if (prev && !direct) { // these normally start out as part of the slide before, so bring them in another way
      if (key === '6.1') { const r = root.k.find((n) => n.n === 'Ruler'); const K = r?.a?.TRANSLATION_Y; if (K) r.a.TRANSLATION_Y = [[0, -420, 0], [0.85, -420, 0], ...K.filter((q) => q[0] > 1.5)]; } // the ruler falls in from above
      if (key === '9.1') growIn(root.k.find((n) => n.n === 'Tumbling hourglass')); if (key === '10.1') growIn(root.k.find((n) => n.n === 'Star'));
      if (key === '5.6') { // the sun rises over whatever was there
        const sun = root.k.find((n) => n.n === 'Sun to ruler'); if (sun?.a?.OPACITY) sun.a.OPACITY = [[0, 0, 0], [0.35, 1, 0], ...sun.a.OPACITY.filter((q) => q[0] > 0.35)];
        const old = gone && find(gone, 'Sun and moon'); if (old) old.a = { ...old.a, OPACITY: [[0, 1, 0], [0.35, 1, 0], [0.45, 0, 0]] };
      }
    }
    if (slide) { const S = new Scope(root, [gone, ...props].filter(Boolean), F); DEFS[slide].bind?.(S, F); for (const b of S.all('Button')) { b.act = 'share'; this.dots(S.parent(b), key); } for (const q of S.all('Prompt')) if (q.b?.[2] > 354 && q.T) S.text(q, q.T.s, { max: 354 }); }
    return { root, gone, dur: root.dur ?? raw.dur, sw: raw.sw || 0 };
  }
  dots(box, key) { // the dots drawn above a slide's own button: one for each slide of its topic
    const row = box?.k.find((n) => n.n !== 'Button' && n.k?.length > 1); if (!row) return; const g = this.groups.find((x) => x.includes(key)); if (!g) return; const long = row.k.find((n) => n.b[2] > 10), short = row.k.find((n) => n.b[2] < 10); if (!long || !short) return;
    let x = 0; const k = g.map((s) => { const n = clone(s === key ? long : short); n.b = [x, 0, n.b[2], n.b[3]]; x += n.b[2] + 5; return n; }); row.k = k; row.b = [(box.b[2] - (x - 5)) / 2, row.b[1], x - 5, row.b[3]];
  }
  /** One slide as it looks once everything has landed. */
  async still(key) { const was = before(key); const { root, gone } = await this.fill(key, this.has(was) ? was : null); if (gone && !KEEPS.has(key)) { const p = parentOf(root, gone); p.k = p.k.filter((n) => n !== gone); } return { ...freeze(root), b: [0, 0, 390, 844], x: undefined }; }
  async rest(key) { const s = await this.still(key); return [{ n: 'Backdrop', t: 'RECTANGLE', b: [0, 0, 390, 844], f: s.f || [] }, ...s.k]; }

  async build(key, prev) {
    const make = async () => { const parts = []; if (key === '7.1' && prev) parts.push(await this.fill('7.1a', prev)); parts.push(await this.fill(key, prev)); return parts; };
    let parts = await make(); const bad = broken.size; await Promise.all(parts.flatMap((p) => pictures(p.root)).map(loadPicture)); if (broken.size !== bad) parts = await make(); // a photo didn't exist: initials instead
    return { key, meta: META[key], parts: parts.map((p) => ({ dur: p.dur, sw: p.sw, bg: backdrop(p.root, p.gone), scene: new Scene(p.root, p.dur) })) };
  }
  /** Build ahead of time, so moving on never waits. */
  prepare(key, prev) { const id = `${key}<${prev}`; if (key && !this.ready.has(id)) { if (this.ready.size > 3) this.ready.delete(this.ready.keys().next().value); const p = this.build(key, prev); p.catch(() => this.ready.delete(id)); this.ready.set(id, p); } }
  async get(key, prev) { const id = `${key}<${prev}`; const p = this.ready.get(id); this.ready.delete(id); return p || this.build(key, prev); }
}

const seen = new Map();
function loadPicture(url) {
  if (!seen.has(url)) seen.set(url, new Promise((ok) => { const im = new Image(); const t = setTimeout(ok, 3500); im.onload = () => { clearTimeout(t); ok(); }; im.onerror = () => { clearTimeout(t); broken.add(url); ok(); }; im.src = url; })); return seen.get(url);
}
function pictures(n, out = []) { for (const f of n.f || []) if (f?.url) out.push(f.url); for (const c of n.k || []) pictures(c, out); return [...new Set(out)]; }
/** The colour behind a finished slide, used to fill the edges of unusual screens. */
function backdrop(root, gone) {
  let col = null; const go = (n, x, y) => { if (n === gone) return; const o = n.a?.OPACITY ? valueAt(n.a.OPACITY, 1e9) : n.o ?? 1; if (o < 0.95) return; const b = n.b; if (!b) return; const X = x + b[0], Y = y + b[1]; const end = (k) => (n.a?.[k] ? valueAt(n.a[k], 1e9) : 0); const s = n.a?.SCALE_X ? valueAt(n.a.SCALE_X, 1e9) : 1; if (Math.abs(end('TRANSLATION_X')) > 200 || Math.abs(end('TRANSLATION_Y')) > 200 || s < 0.9) return; const c = (n.f || []).find((f) => typeof f === 'string'); if (c && !n.p && X <= 1 && Y <= 1 && X + b[2] >= 389 && Y + b[3] >= 843) col = c; for (const k of n.k || []) go(k, n === root ? 0 : n.t === 'GROUP' ? x : X, n === root ? 0 : n.t === 'GROUP' ? y : Y); };
  go({ ...root, b: [0, 0, 390, 844] }, 0, 0); return col || '$ink';
}
