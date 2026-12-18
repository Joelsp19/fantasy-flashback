// Puts the story together for one manager: which slides there are, and each slide's moving scene.
import { Scene, clone, find, freeze, valueAt } from './scene.js';
import { Scope, broken } from './bindkit.js';
import A from './slides-a.js'; import B from './slides-b.js'; import C from './slides-c.js'; import D from './slides-d.js'; import E from './slides-e.js'; import G from './slides-g.js';
import { META } from './meta.js';
import { NEEDS } from './kind.js';
import { MORE } from './trophies.js';

const DEFS = Object.fromEntries([...A, ...B, ...C, ...D, ...E, ...G].map((d) => [d.id, d]));
export const ORDER = Object.keys(META); // the list of names is the running order
const files = new Map();
const load = (k) => { if (!files.has(k)) { const p = fetch(`data/scenes/${k}.json`).then((r) => { if (!r.ok) throw new Error(`Scene ${k}: ${r.status}`); return r.json(); }); p.catch(() => files.delete(k)); files.set(k, p); } return files.get(k); };

// These scene files hold their own copy of the slide they were designed to follow. All others have an empty layer
// for it, "Before (leaving)", and take whatever slide really came before.
const OWN_COPY = new Set(['2.1', '3.1', '6.4', '8.4', '10.5', '11.2', '11.3', '12.2', '13.6', '13.7']);
const before = (k) => ORDER[ORDER.indexOf(k) - 1];
// things flying between two slides that also show the manager's data
const PROPS = { '6.4': [/^Photo joint$/, (S, F) => S.photo(/^Photo · /, F.pickups.find((p) => p.pts > 0).pid)], '12.2': [/^Photo · /, (S, F) => DEFS['12.1'].extra(S, F)] };
const hasContent = (n) => n.n === 'Content' || (n.k || []).some(hasContent);
function leaving(root, key) { // the copy of the previous slide inside this slide's scene
  if (key === '1.1') return null; const named = find(root, (n) => /\((leaving|moves out|moves up|pans out|drops away)\)$/.test(n.n)); if (named) return named;
  const two = root.k.filter(hasContent); return two.length > 1 ? two[0] : null;
}
const parentOf = (root, node) => { if ((root.k || []).includes(node)) return root; for (const c of root.k || []) { const p = parentOf(c, node); if (p) return p; } return null; };

const KEEPS = new Set(['2.1']); // goes on using the sky of the slide before it

export class Deck {
  constructor(F) {
    this.F = F; this.ready = new Map();
    this.keys = ORDER.filter((k) => { try { return (!NEEDS[k] || NEEDS[k](F.M.kind)) && (!DEFS[k].when || DEFS[k].when(F)); } catch (e) { console.warn('Skipping slide', k, e); return false; } });
    this.keys = this.keys.filter((k) => !META[k].intro || this.keys.some((x) => META[x].act === META[k].act && !META[x].intro)); // nothing to introduce
    this.groups = []; for (const k of this.keys) { const g = this.groups[this.groups.length - 1]; if (g && META[g[0]].act === META[k].act) g.push(k); else this.groups.push([k]); }
  }
  async start() { const [art, parts] = await Promise.all([load('art'), load('parts')]); this.F.art = { ...art, ...MORE }; this.F.parts = parts; }
  has(k) { return this.keys.includes(k); }
  button(k) { // what the button under the slide says
    const m = META[k], i = this.keys.indexOf(k); if (!m.label || !this.keys[i + 1]) return null; return m.btn && ORDER[ORDER.indexOf(k) + 1] === this.keys[i + 1] ? m.btn : 'Next →';
  }

  /** Fill one scene file. `prev` is the slide on screen now (null when opened directly). */
  async fill(key, prev) {
    const { F } = this; const own = DEFS[key].drawn; const raw = own ? DEFS[key].make(F, prev) : await load(key); const root = own ? raw.root : clone(raw.root); const exp = before(key); const copy = OWN_COPY.has(key);
    const gone = leaving(root, key); const [re, extra] = PROPS[key] || []; const props = re ? root.k.filter((n) => re.test(n.n)) : []; const direct = prev === exp;
    if (gone) {
      if (copy && (direct || !prev) && this.has(exp)) { const S = new Scope(gone, [], F); DEFS[exp].bind?.(S, F); for (const b of S.all('Button')) this.dots(S.parent(b), exp); }
      else {
        gone.k = prev ? await this.rest(prev) : []; delete gone.f; const sw = raw.sw || 1; if (!gone.a?.OPACITY && !gone.a?.TRANSLATION_X && !gone.a?.TRANSLATION_Y) gone.a = { ...gone.a, OPACITY: [[0, 1, 0], [sw * 0.4, 1, 0], [sw, 0, 3]] };
        if (key === '11.1' && prev === 'i-multi') { const ball = find(gone, 'football'); if (ball) ball.a = { ...ball.a, OPACITY: [[0, 1, 0], [0.3, 1, 0], [0.301, 0, 4]] }; } // it flies on into the new slide
        if (key === '10.2') { const ball = find(gone, 'trophy-football'); if (ball) ball.o = 0; } // the one that hops off is drawn by the new slide
        if (key === 'range') { // the sun or moon is taken over by the one that turns into the ruler
          const moon = find(gone, 'Moon'), disc = find(gone, 'Sun disc'), rays = find(gone, 'Sun rays'); for (const n of [moon, disc]) if (n && n.o !== 0) n.a = { ...n.a, OPACITY: [[0, 1, 0], [0.35, 1, 0], [0.351, 0, 4]] }; if (rays && rays.o !== 0) rays.a = { ...rays.a, OPACITY: [[0, 1, 0], [0.35, 0, 0]] };
        }
      }
    }
    if (props.length) { if (direct || (!prev && this.has(exp))) extra(new Scope({ n: '', k: props }, [], F), F); else root.k = root.k.filter((n) => !props.includes(n)); }
    const S = new Scope(root, [gone, ...props].filter(Boolean), F); DEFS[key].bind?.(S, F); for (const b of S.all('Button')) { b.act = 'share'; this.dots(S.parent(b), key); } for (const q of S.all('Prompt')) if (q.b?.[2] > 354 && q.T) S.text(q, q.T.s, { max: 354 });
    return { root, gone, dur: root.dur ?? raw.dur, sw: raw.sw || 0 };
  }
  dots(box, key) { // the dots drawn above a slide's own button: one for each slide of its topic
    const row = box?.k.find((n) => n.n !== 'Button' && n.k?.length > 1); if (!row) return; const g = this.groups.find((x) => x.includes(key)); if (!g) return; const long = row.k.find((n) => n.b[2] > 10), short = row.k.find((n) => n.b[2] < 10); if (!long || !short) return;
    let x = 0; const k = g.map((s) => { const n = clone(s === key ? long : short); n.b = [x, 0, n.b[2], n.b[3]]; x += n.b[2] + 5; return n; }); row.k = k; row.b = [(box.b[2] - (x - 5)) / 2, row.b[1], x - 5, row.b[3]];
  }
  /** One slide as it looks once everything has landed. */
  async still(key) { const was = OWN_COPY.has(key) && this.has(before(key)) ? before(key) : null; const { root, gone } = await this.fill(key, was); if (gone && !KEEPS.has(key)) { const p = parentOf(root, gone); p.k = p.k.filter((n) => n !== gone); } return { ...freeze(root), b: [0, 0, 390, 844], x: undefined }; }
  async rest(key) { const s = await this.still(key); return [{ n: 'Backdrop', t: 'RECTANGLE', b: [0, 0, 390, 844], f: s.f || [] }, ...s.k]; }

  async build(key, prev) {
    let p = await this.fill(key, prev); const bad = broken.size; await Promise.all(pictures(p.root).map(loadPicture)); if (broken.size !== bad) p = await this.fill(key, prev); // a photo didn't exist: initials instead
    return { key, meta: META[key], dur: p.dur, sw: p.sw, bg: backdrop(p.root, p.gone), scene: new Scene(p.root, p.dur) };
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
