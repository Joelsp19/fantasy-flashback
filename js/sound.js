// The music under the story. Every part has its own piece, which starts together with that part;
// the opening theme comes back for the pictures at the end. A switch turns it off and is remembered.
// Browsers only allow sound after a tap, so if it can't start right away it starts with the first one.
//
// To change a piece, replace its file in audio/ and its line here. It loops from `from` for `len` seconds.
export const PIECES = {
  theme: { title: 'Got Funk', from: 0.2, len: 97.9592 },
  draft: { title: 'Waunobe March', from: 0.2, len: 59.9853 }, // a school marching band
  waiver: { title: 'The Show Must Be Go', from: 0.2, len: 122.1818 }, // an odd old circus
  trade: { title: 'Spy Glass', from: 0.2, len: 74.181 }, // sneaky jazz
  cast: { title: 'C-Funk', from: 0.2, len: 65.6408 }, // a 70s film
  facts: { title: 'Flutey Funk', from: 0.2, len: 64 }, // playful, with a flute on top
  awards: { title: 'Aces High', from: 0.2, len: 84.7058 }, // a night in Vegas
  multi: { title: 'Ether Disco', from: 0.2, len: 72 }, // dreamy disco with strings and bells
  finale: { title: 'Highlight Reel', from: 0.2, len: 63.9543 }, // the sports highlights
};
export const CREDIT = { by: 'Kevin MacLeod', url: 'https://incompetech.com', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' };
const PART = { start: 'theme', season: 'theme', share: 'theme' }; // the other parts are named after their piece
const MUFFLED = new Set(['8.4', '12.1']); // heard through a wall: behind bars, and just before the play of the year
const KEY = 'flashback-sound', FULL = 0.5, LOW = 0.16, OPEN = 18000, WALL = 520; // LOW: while the share panel is open

const saved = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
let on = saved(), active = false, level = FULL, ctx, out, wall, piece = null, next = null, now = null, muffled = false, rest;
const files = new Map(); // decoded pieces; only a few at a time, they are big
export const soundOn = () => on;
const wanted = () => active && on && !document.hidden;

function setup() {
  if (ctx) return true; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  ctx = new AC(); out = ctx.createGain(); out.gain.value = 0; wall = ctx.createBiquadFilter(); wall.type = 'lowpass'; wall.frequency.value = muffled ? WALL : OPEN; wall.connect(out); out.connect(ctx.destination); return true;
}
function load(name) {
  const had = files.get(name); if (had) { files.delete(name); files.set(name, had); return had; } // most recent last
  const p = fetch(`audio/${name}.mp3`).then((r) => { if (!r.ok) throw new Error(`audio/${name}.mp3: ${r.status}`); return r.arrayBuffer(); }).then((b) => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no)));
  files.set(name, p); p.catch(() => files.delete(name)); while (files.size > 3) files.delete(files.keys().next().value); return p;
}
function glide(param, to, sec, curve = 'linear') { const t = ctx.currentTime; param.cancelScheduledValues(t); param.setValueAtTime(param.value, t); param[curve === 'exp' ? 'exponentialRampToValueAtTime' : 'linearRampToValueAtTime'](to, t + sec); }
function drop(voice, sec) { if (!voice) return; glide(voice.gain.gain, 0, sec); voice.src.stop(ctx.currentTime + sec + 0.05); }

async function play() { // bring the right piece in, and the one before it out
  if (!wanted() || !piece || !setup()) return; clearTimeout(rest); if (ctx.state !== 'running') ctx.resume().catch(() => {}); glide(out.gain, level, 0.5);
  if (now?.name === piece) return; const name = piece; let sound; try { sound = await load(name); } catch (e) { console.warn('No music', e); return; }
  if (name !== piece || now?.name === name || !active) return; // the story moved on meanwhile
  const { from, len } = PIECES[name]; const src = ctx.createBufferSource(), gain = ctx.createGain(); src.buffer = sound; src.loop = true; src.loopStart = from; src.loopEnd = Math.min(from + len, sound.duration); gain.gain.value = now ? 0 : 1; src.connect(gain); gain.connect(wall); src.start(0, from);
  drop(now, 0.9); now = { name, src, gain }; if (gain.gain.value === 0) glide(gain.gain, 1, 0.35); // the new one enters quickly, so its start lands with the slide
  if (next && next !== name) load(next).catch(() => {});
}
function hush(sec) { if (!ctx) return; glide(out.gain, 0, sec); clearTimeout(rest); rest = setTimeout(() => { if (wanted()) return; if (!active) { drop(now, 0); now = null; files.clear(); } ctx.suspend().catch(() => {}); }, sec * 1000 + 60); }

const tap = () => { if (wanted() && piece && (!ctx || ctx.state !== 'running' || now?.name !== piece)) play(); };
for (const e of ['pointerup', 'keydown']) window.addEventListener(e, tap, true);
document.addEventListener('visibilitychange', () => { if (!active) return; if (document.hidden) hush(0.05); else play(); });

/** The story is at this slide: `part` is where it belongs, `after` the part that follows. */
export function musicFor(part, slide, after) {
  active = true; level = FULL; const of = (p) => PART[p] || (PIECES[p] ? p : 'theme'); piece = of(part); next = after ? of(after) : null;
  const quiet = MUFFLED.has(slide); if (quiet !== muffled) { muffled = quiet; if (ctx) glide(wall.frequency, quiet ? WALL : OPEN, quiet ? 0.7 : 0.25, 'exp'); }
  play();
}
export function stopMusic() { active = false; piece = null; hush(0.8); }
export function lowerMusic(low) { level = low ? LOW : FULL; if (wanted() && ctx) glide(out.gain, level, 0.4); }
export function switchSound() { on = !on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* private window */ } if (on) play(); else hush(0.25); return on; }
