// Anonymous visitor counts, through GoatCounter (goatcounter.com): no cookies, no personal data.
// Never pass league IDs, team names or usernames in here: only what happened, and on which slide.
// To leave yourself out of the numbers, open the site once with #toggle-goatcounter on the end.
import { META } from './meta.js';

/** Your GoatCounter code: the "name" in name.goatcounter.com. Empty means nothing is counted or loaded. */
const SITE = 'joelsp19';
export const counting = !!SITE;

const waiting = [];
const send = (hit) => { try { window.goatcounter.count(hit); } catch { /* counting must never break the app */ } };
const slug = (s) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

if (SITE) {
  window.goatcounter = { no_onload: true, no_events: true }; // it would send the page title, which names the team
  const s = document.createElement('script'); s.async = true; s.src = 'https://gc.zgo.at/count.js'; s.dataset.goatcounter = `https://${SITE}.goatcounter.com/count`;
  s.onload = () => { waiting.splice(0).forEach(send); }; s.onerror = () => { waiting.length = 0; }; document.head.append(s);
}

function count(hit) { if (!SITE) return; if (window.goatcounter?.count) send(hit); else if (waiting.length < 60) waiting.push(hit); }

/** One visit to the site, with where it came from. */
export const visit = () => count({ path: '/', title: 'Fantasy Flashback' });
/** Something happened: track('league/loaded') or, about one slide, track('save', '5.2'). */
export function track(what, key) { const name = key && META[key].name; const path = key ? `${what}/${key}-${slug(name)}` : what; count({ path, title: key ? `${what}: ${name}` : what, referrer: '', event: true }); }
