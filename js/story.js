// The story player: one scene at a time, with the controls drawn on top.
//   the story is told in order, so every gesture (sideways or up and down) moves one slide
import { W, H, PALETTE } from './scene.js';
import { track } from './track.js';
import { META } from './meta.js';
import { soundOn, musicFor, stopMusic, lowerMusic, switchSound } from './sound.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const color = (c) => (c?.[0] === '$' ? PALETTE[c.slice(1)] : c);

export class Story {
  constructor(root, deck, { onClose, onChange, onShare, video, start = { g: 0, d: 0 } } = {}) {
    Object.assign(this, { root, deck, onClose, onChange, onShare, video }); this.groups = deck.groups; this.token = 0; this.key = null; this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    root.innerHTML = `
      <div class="story">
        <div class="frame">
          <div class="stage"></div>
          <div class="chrome" data-theme="light">
            <div class="progress" role="progressbar" aria-label="Story progress" aria-valuemin="1" aria-valuemax="${this.groups.length}">${this.groups.map(() => '<i></i>').join('')}</div>
            <div class="chapter"></div>
            <button class="sound"><svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path class="waves" d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/><path class="cross" d="M17 9.5l5 5M22 9.5l-5 5"/></svg></button>
            <button class="send" aria-label="Save or share this slide"><svg viewBox="0 0 24 24"><path d="M12 15V3M7 8l5-5 5 5M6 12H4v9h16v-9h-2"/></svg></button>
            <button class="close" aria-label="Close story"><svg viewBox="0 0 16 16"><path d="M1 1l14 14M15 1L1 15"/></svg></button>
            <div class="foot"><div class="dots"></div><div class="pair"><a class="next watch" target="_blank" rel="noopener noreferrer" hidden>Watch the real play ↗</a><button class="next main"></button></div></div>
          </div>
        </div>
        <div class="side"><button class="up" aria-label="Previous slide">↑</button><button class="down" aria-label="Next slide">↓</button></div>
        <div class="say" aria-live="polite"></div>
      </div>`;
    const q = (s) => root.querySelector(s); this.el = { story: q('.story'), frame: q('.frame'), stage: q('.stage'), chrome: q('.chrome'), bars: [...root.querySelectorAll('.progress i')], bar: q('.progress'), chapter: q('.chapter'), dots: q('.dots'), next: q('.main'), watch: q('.watch'), up: q('.up'), down: q('.down'), say: q('.say') };
    this.bind(); this.fit(); const g = clamp(start.g, 0, this.groups.length - 1); this.go(g, clamp(start.d, 0, this.groups[g].length - 1));
  }

  fit() { // keep the 390 x 844 picture whole on any screen, clear of the clock and the home bar
    const { story, frame } = this.el; const w = story.clientWidth, h = story.clientHeight; if (!w || !h) return; const css = getComputedStyle(story); const safe = (k) => parseFloat(css.getPropertyValue(k)) || 0;
    const top = safe('--safe-top'), low = Math.max(0, safe('--safe-bottom') - 20); const room = h - top - low; const s = Math.min(w / W, room / H), x = (w - W * s) / 2, y = top + (room - H * s) / 2;
    // on a phone the backgrounds run on to the edges of the screen; a wide screen shows the slide as a card
    const phone = x / s <= 95 && !matchMedia('(min-width: 700px) and (hover: hover)').matches; const past = (v) => (phone ? `${Math.ceil(Math.min(100, Math.max(0, v) / s + 1))}px` : '0px');
    frame.style.transform = `translate(${x}px,${y}px) scale(${s})`; frame.style.setProperty('--bx', past(x)); frame.style.setProperty('--by', past(Math.max(y, h - y - H * s)));
  }

  async awake() { // the screen doesn't dim in the middle of the story
    try { const lock = await navigator.wakeLock?.request('screen'); if (this.gone) lock?.release(); else this.lock = lock; } catch { /* low battery, or not allowed */ }
  }
  full() { // Android can hide the browser's bars, after a tap; once they come back, they stay
    if (this.asked || !/Android/.test(navigator.userAgent)) return; this.asked = true; if (!document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch(() => {});
  }

  bind() {
    const { story, next, up, down } = this.el; this.offs = []; const on = (t, e, f, o) => { t.addEventListener(e, f, o); this.offs.push(() => t.removeEventListener(e, f, o)); };
    on(window, 'resize', () => this.fit()); this.awake(); on(document, 'visibilitychange', () => { if (!document.hidden) this.awake(); }); this.root.querySelector('.send').onclick = () => this.share(); this.root.querySelector('.close').onclick = () => this.onClose?.(); const snd = this.root.querySelector('.sound'); const show = (v) => { snd.classList.toggle('off', !v); snd.setAttribute('aria-label', v ? 'Turn music off' : 'Turn music on'); }; show(soundOn()); snd.onclick = () => { const v = switchSound(); show(v); track(v ? 'sound-on' : 'sound-off'); }; up.onclick = () => this.step(-1); down.onclick = () => this.step(1); next.onclick = () => (this.key === '12.2' ? this.share() : this.step(1));
    this.el.watch.onclick = () => track('watch-real-play'); on(window, 'keyup', (e) => { if (e.key === 'PrintScreen') track('screenshot', this.key); }); // the only screenshot a web page can notice
    on(window, 'keydown', (e) => {
      if (this.sheet || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === ' ' && e.target.closest?.('button')) return;
      const f = { ArrowRight: () => this.step(1), ' ': () => this.step(1), ArrowLeft: () => this.step(-1), ArrowDown: () => this.step(1), PageDown: () => this.step(1), ArrowUp: () => this.step(-1), PageUp: () => this.step(-1), Escape: () => this.onClose?.() }[e.key]; if (f) { e.preventDefault(); f(); }
    });
    let from = null; on(story, 'pointerdown', (e) => { from = e.isPrimary ? [e.clientX, e.clientY] : null; }); on(story, 'pointercancel', () => { from = null; });
    on(story, 'pointerup', (e) => {
      if (!e.target.closest('button, a')) this.full(); if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; from = null; const act = document.elementsFromPoint(e.clientX, e.clientY).find((n) => n.dataset?.action); if (e.target.closest('button, a')) return; const far = Math.max(Math.abs(dx), Math.abs(dy));
      if (far > 36) { this.step((Math.abs(dy) > Math.abs(dx) ? dy : dx) < 0 ? 1 : -1); return; } if (far > 12) return; if (act) { this.share(); return; }
      const r = this.el.frame.getBoundingClientRect(); this.step(e.clientX - r.left < r.width * 0.28 ? -1 : 1);
    });
    let lock = 0, sum = 0, seen = 0; on(story, 'wheel', (e) => { // one step per gesture
      e.preventDefault(); const now = performance.now(); if (now - seen > 180) sum = 0; const quiet = now - seen > 120; seen = now; if (now < lock && !quiet) return; if (now < lock - 400) return; const side = Math.abs(e.deltaX) > Math.abs(e.deltaY); sum += side ? e.deltaX : e.deltaY; if (Math.abs(sum) < 40) return; const way = sum > 0 ? 1 : -1; sum = 0; lock = now + 900; this.step(way);
    }, { passive: false });
  }
  destroy() { this.gone = true; this.lock?.release().catch(() => {}); if (this.asked && document.fullscreenElement) document.exitFullscreen().catch(() => {}); stopMusic(); this.sheet?.(); this.offs.forEach((f) => f()); this.token++; this.now?.scene.stop(); this.root.innerHTML = ''; }

  step(way) { // through every slide in order
    const d = this.d + way; if (this.groups[this.g][d]) return this.go(this.g, d); const g = this.g + way; if (!this.groups[g]) return this.nudge(way); return this.go(g, way > 0 ? 0 : this.groups[g].length - 1);
  }
  nudge(way) { this.el.stage.animate([{ transform: 'none' }, { transform: `translateY(${-way * 14}px)` }, { transform: 'none' }], { duration: 260, easing: 'ease-out' }); }

  async go(g, d) {
    const key = this.groups[g][d]; if (key === this.key) return; const was = this.key; const ids = this.deck.keys; const n = ids[ids.indexOf(key) + 1]; const ahead = was != null && ids.indexOf(key) > ids.indexOf(was); const token = ++this.token; this.g = g; this.d = d; this.key = key; this.onChange?.(g, d);
    let slide; try { slide = await this.deck.get(key, was != null && ahead ? was : null); } catch (e) { console.error(e); if (token === this.token) { this.el.say.textContent = ''; this.el.story.classList.add('stuck'); this.el.chapter.textContent = 'Couldn’t load this slide. Try the next one.'; } return; }
    if (token !== this.token) return; this.el.story.classList.remove('stuck'); const later = this.groups[g + 1]; musicFor(slide.meta.act, key, later && META[later[0]].act); const old = [...this.el.stage.children]; this.now?.scene.stop(); this.now = slide; const { scene, sw, dur, bg } = slide; const back = was != null && !ahead; const quiet = this.calm.matches || back;
    for (const b of scene.el.querySelectorAll('[data-action]')) b.setAttribute('role', 'button');
    this.after = () => { if (token === this.token && slide.meta.intro && n) this.step(1); }; // an intro rolls on by itself
    this.el.stage.append(scene.el); if (quiet) scene.finish(); else scene.seek(was == null && key !== '1.1' ? Math.min(sw, dur) : 0);
    const clear = () => token === this.token && [...this.el.stage.children].forEach((c) => { if (c !== scene.el) c.remove(); });
    if (quiet && old.length) scene.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 }).finished.then(clear, () => {}); else clear();
    if (quiet) this.controls(slide, bg); else { this.later(Math.max(0, sw - scene.t), () => { if (token === this.token) this.controls(slide, bg); }, scene); scene.play(scene.t, this.after); }
    this.el.say.textContent = slide.meta.name; setTimeout(() => { if (token === this.token) { track('slide', key); if (n == null) track('story/finished'); } }, 1000); /* not the ones tapped straight past */ this.marks(slide); setTimeout(() => { if (token === this.token) this.deck.prepare(n, key); }, 350);
  }
  later(sec, f, scene) { const at = scene.t + sec; const t = setInterval(() => { if (scene.t >= at - 0.02 || !scene.playing) { clearInterval(t); f(); } }, 30); if (!sec) { clearInterval(t); f(); } }

  marks(slide) { // progress, dots and button
    const { bars, bar, dots, next, up, down, chapter } = this.el; bars.forEach((b, i) => b.classList.toggle('on', i <= this.g)); bar.setAttribute('aria-valuenow', this.g + 1); const n = this.groups[this.g].length; dots.innerHTML = n > 1 && slide.meta.label ? this.groups[this.g].map((_, i) => `<i class="${i === this.d ? 'on' : ''}"></i>`).join('') : '';
    const t = slide.key === '12.2' ? 'Share this play' : this.deck.button(slide.key); next.textContent = t || ''; const own = slide.scene.el.querySelector('[data-action]'); next.hidden = !t || !!own; this.el.chrome.classList.toggle('shares', !!own); chapter.textContent = slide.meta.label ? `${String(this.g + 1).padStart(2, '0')} · ${slide.meta.label}` : ''; up.disabled = this.g === 0 && this.d === 0; down.disabled = this.g === this.groups.length - 1 && this.d === n - 1; next.disabled = false; const tape = slide.key === '12.2' && this.video; this.el.watch.hidden = !tape; if (tape) this.el.watch.href = this.video;
  }
  controls(slide, bg) { this.el.chrome.dataset.theme = slide.meta.theme; this.el.story.style.backgroundColor = color(bg); document.querySelector('meta[name=theme-color]')?.setAttribute('content', color(bg)); }

  share() { // the panel sits on top; keys and swipes wait until it closes
    if (this.sheet) return; const now = this.now?.scene; const was = now?.playing; now?.stop(); lowerMusic(true);
    this.sheet = this.onShare(this.key, () => { this.sheet = null; lowerMusic(false); if (was && this.now?.scene === now) now.play(now.t, this.after); });
  }
}
