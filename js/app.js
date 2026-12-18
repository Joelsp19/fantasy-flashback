import { sleeper, parseLeagueId } from './api.js';
import { loadLeague } from './loader.js';
import { computeLeague } from './wrapped.js';
import { buildFacts } from './facts.js';
import { Deck } from './deck.js';
import { Story } from './story.js';
import { openShare } from './share.js';
import { playVideo } from './slides-e.js';
import { PIECES, CREDIT } from './sound.js';
import { counting, track, visit } from './track.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BALL = '<svg viewBox="0 0 120 76" aria-hidden="true"><path d="M0 38C40-12.7 80-12.7 120 38C80 88.7 40 88.7 0 38Z" fill="#ee5437"/><path d="M26 16v44M94 16v44M42 38h36M48 31v14M60 31v14M72 31v14" stroke="#f2e9d8" stroke-width="5"/></svg>';

const app = document.getElementById('app');
const SEASON = '2026'; // one edition a year: next season, change this and build its data files (see the README)
let W = null; let story = null; let currentLeague = null;

const QUIPS = [
  'Arguing with the commissioner…', 'Re-watching every Monday night…', 'Calculating your bench regrets…',
  'Asking the fantasy gods about luck…', 'Simulating alternate timelines…', 'Judging your waiver claims…',
  'Counting dropped passes…', 'Interviewing your trade partners…',
];

// ------------------------------------------------------------------ routing
function route() {
  const m = location.hash.match(/^#\/league\/(\d+)(?:\/team\/(\d+)(?:\/(\d+)(?:\.(\d+))?)?)?/);
  if (!m) return showLanding();
  const [, lid, rid, slide, detail] = m;
  // URL position is 1-based: /<topic> or /<topic>.<detail>
  const at = { g: slide ? Math.max(0, Number(slide) - 1) : 0, d: detail ? Math.max(0, Number(detail) - 1) : 0 };
  if (W && currentLeague === lid) return rid ? showStory(Number(rid), at) : showPicker();
  return showLoading(lid, rid ? Number(rid) : null, at);
}
window.addEventListener('hashchange', route);

// ------------------------------------------------------------------ landing
function showLanding(error = '') {
  story?.destroy(); story = null; opening++;
  document.title = 'Fantasy Flashback';
  app.innerHTML = `
    <main class="poster">
      <div class="sun">${BALL}</div>
      <h1 class="name">Fantasy <b>Flashback</b></h1>
      <p class="lead">Your ${SEASON} Sleeper season, replayed.<br>The wins, the regrets, the what-ifs.</p>
      <form id="league-form" class="box">
        <label for="lid">Sleeper league ID or link</label>
        <div class="row"><input id="lid" inputmode="url" autocomplete="off" placeholder="e.g. 1234567890123456789" required><button class="go" type="submit">Go</button></div>
        ${error ? `<p class="oops" role="alert">${esc(error)}</p>` : ''}
      </form>
      <details class="box">
        <summary>Don’t know your league ID?</summary>
        <form id="user-form"><div class="row"><input id="uname" aria-label="Sleeper username" autocomplete="off" autocapitalize="none" placeholder="Sleeper username" required><button class="go" type="submit">Find</button></div></form>
        <div id="user-leagues" class="list"></div>
      </details>
      <p class="fine">Works with any public ${SEASON} Sleeper league.<br>Your league stays in your own browser.${counting ? '<br>We count visits and which slides get shared, never who or which league.' : ''}</p>
      <details class="credits"><summary>Music credits</summary><p class="fine">${Object.values(PIECES).map((p) => `“${p.title}”`).join(', ')} by <a href="${CREDIT.url}" target="_blank" rel="noopener">${CREDIT.by}</a>, <a href="${CREDIT.licenseUrl}" target="_blank" rel="noopener">${CREDIT.license}</a>. Shortened to loop.</p></details>
    </main>`;
  app.querySelector('#league-form').onsubmit = (e) => {
    e.preventDefault();
    const id = parseLeagueId(app.querySelector('#lid').value);
    if (!id) return showLanding("That doesn't look like a Sleeper league ID (it's a long number in your league's URL).");
    location.hash = `#/league/${id}`;
  };
  app.querySelector('#user-form').onsubmit = async (e) => {
    e.preventDefault();
    const out = app.querySelector('#user-leagues');
    out.innerHTML = '<p class="fine">Searching…</p>';
    try {
      const u = await sleeper.user(app.querySelector('#uname').value.trim());
      if (!u) { out.innerHTML = '<p class="oops">No Sleeper user with that name.</p>'; return; }
      const leagues = (await sleeper.userLeagues(u.user_id, SEASON)) || [];
      out.innerHTML = leagues.length ? `${leagues.map(l => `<a class="team" href="#/league/${l.league_id}">
        ${l.avatar ? `<img src="https://sleepercdn.com/avatars/thumbs/${esc(l.avatar)}" alt="">` : `<span class="ph">${esc(l.name[0])}</span>`}
        <span class="t"><b>${esc(l.name)}</b><small>${l.total_rosters} teams · ${esc({ in_season: 'in season', post_season: 'in the playoffs', complete: 'finished', pre_draft: 'not drafted yet', drafting: 'drafting' }[l.status] || l.status)}</small></span></a>`).join('')}`
        : `<p class="oops">No ${SEASON} NFL leagues for that user.</p>`;
    } catch { out.innerHTML = '<p class="oops">Couldn\'t reach Sleeper. Check your connection.</p>'; }
  };
}

// ------------------------------------------------------------------ loading
async function showLoading(lid, rid, at = { g: 0, d: 0 }) {
  story?.destroy(); story = null;
  app.innerHTML = `
    <main class="poster load">
      <div class="sun">${BALL}</div>
      <div class="bar"><span id="lb"></span></div>
      <p id="load-label" role="status">Starting up…</p>
      <p id="quip" class="quip"></p>
    </main>`;
  let q = 0;
  const quip = app.querySelector('#quip');
  const qt = setInterval(() => { quip.textContent = QUIPS[q++ % QUIPS.length]; }, 1800);
  try {
    const found = await sleeper.league(lid);
    if (found && String(found.season) !== SEASON) throw new Error(`That league is from ${found.season}. This edition covers the ${SEASON} season, so use this year’s league.`);
    const raw = await loadLeague(lid, (f, label) => {
      const lb = app.querySelector('#lb'); if (lb) lb.style.width = `${Math.round(f * 100)}%`;
      const ll = app.querySelector('#load-label'); if (ll) ll.textContent = label;
    });
    await new Promise(r => setTimeout(r, 30));
    W = computeLeague(raw); currentLeague = lid; track(`league/loaded/${W.M.season}`);
    clearInterval(qt);
    if (location.hash.split('/')[2] !== lid) return; // they went somewhere else meanwhile
    if (rid && W.M.teams[rid]) await showStory(rid, at); else showPicker();
  } catch (e) {
    clearInterval(qt);
    console.error(e); track('league/failed');
    showLanding(e.message || 'Something went wrong loading that league.');
  }
}

// ------------------------------------------------------------------ team picker
function showPicker() {
  story?.destroy(); story = null; opening++; document.title = 'Fantasy Flashback';
  const { M, all } = W;
  const ord = (k) => { const s = ['th', 'st', 'nd', 'rd'], v = k % 100; return k + (s[(v - 20) % 10] || s[v] || s[0]); };
  const sorted = [...M.rids].sort((a, b) => M.place[a] - M.place[b]);
  app.innerHTML = `
    <main class="poster pick">
      <a href="#" class="back">← Change league</a>
      <h1>${esc(M.league.name)}</h1>
      <p>${M.season}${M.isCurrent ? `, through week ${M.weeks[M.weeks.length - 1]}` : ''}. Which one is you?</p>
      ${/iPhone/.test(navigator.userAgent) && !navigator.standalone ? '<p class="fine">For full screen, tap Share in your browser, then Add to Home Screen.</p>' : ''}
      <div class="list">${sorted.map(r => {
        const t = M.teams[r]; const R = all[r].record;
        return `<a class="team" href="#/league/${currentLeague}/team/${r}">
          ${t.avatar ? `<img src="${esc(t.avatar)}" alt="" onerror="this.style.visibility='hidden'">` : `<span class="ph">${esc((t.name || '?')[0])}</span>`}
          <span class="t"><b>${esc(t.name)}</b><small>${esc(t.manager)} · ${M.champion === r ? 'Champion' : ord(M.place[r])} · ${M.chopped ? (M.outWeek[r] ? `chopped in week ${M.outWeek[r]}` : M.champion === r ? 'last one standing' : 'still alive') : !M.kind.h2h ? `${Math.round(all[r].PFall).toLocaleString('en-US')} points` : `${R.W}–${R.L}${R.T ? `–${R.T}` : ''}`}</small></span></a>`;
      }).join('')}</div>
    </main>`;
}

// ------------------------------------------------------------------ story
const FONTS = ['16px Shrikhand', '16px Righteous', '700 16px "Space Mono"', '16px Inter', '16px "Noto Sans"', 'italic 900 16px "Noto Sans"'];
const extraFiles = new Map(); // big plays and injuries, per season; the story works without them
const extra = (kind, season) => { const id = `${kind}/${season}`; if (!extraFiles.has(id)) extraFiles.set(id, fetch(`data/${id}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null)); return extraFiles.get(id); };
let opening = 0;

async function showStory(rid, at = { g: 0, d: 0 }) {
  if (story && story.rid === rid) { const g = Math.min(at.g, story.groups.length - 1); story.go(g, Math.min(at.d, story.groups[g].length - 1)); return; }
  if (!W.M.teams[rid]) return showPicker();
  const turn = ++opening; const C = W; let deck;
  try {
    // letters have to be measured, so the fonts come first
    const [big, hurt] = await Promise.all([extra('plays', C.M.season), extra('injuries', C.M.season), Promise.race([Promise.all(FONTS.map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 5000))]).catch(() => {})]);
    if (turn !== opening) return;
    C.injuries = hurt; deck = new Deck(buildFacts(C, rid, big)); await deck.start();
  } catch (e) { console.error(e); if (turn === opening) showLanding(`Couldn’t put this story together: ${e.message}`); return; }
  if (turn !== opening) return;
  story?.destroy(); app.innerHTML = '<div id="story-root"></div>'; document.title = `${C.M.teamName(rid)} · Fantasy Flashback`;
  story = new Story(app.querySelector('#story-root'), deck, {
    start: at,
    onChange: (g, d) => history.replaceState(null, '', `#/league/${currentLeague}/team/${rid}/${g + 1}${d ? `.${d + 1}` : ''}`),
    onClose: () => { location.hash = `#/league/${currentLeague}`; },
    onShare: (key, done) => openShare(deck, key, document.body, done),
    video: deck.F.play ? playVideo(deck.F) : null,
  });
  story.rid = rid; track('story/opened');
}

visit(); route();
