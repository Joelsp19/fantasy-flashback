// Turns a finished slide into an image, then shares or saves it.
import { paintSlide } from './paint.js';
import { META } from './meta.js';
import { track } from './track.js';

// the picture leaves out the dots and the share button
const strip = (n) => ({ ...n, k: (n.k || []).filter((c) => !(c.k || []).some((x) => x.n === 'Button')).map((c) => (c.k ? strip(c) : c)) });
const slug = (s) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export async function makeImage(deck, key) {
  const still = strip(await deck.still(key)); const cv = await paintSlide(still, 3);
  const blob = await new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error('No image'))), 'image/png'));
  return new File([blob], `fantasy-flashback-${slug(META[key].name)}-${deck.F.M.season}.png`, { type: 'image/png' });
}

const ICON = {
  save: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>', send: '<path d="M12 15V3M7 8l5-5 5 5M6 12H4v9h16v-9h-2"/>', copy: '<path d="M8 8h12v12H8zM16 8V4H4v12h4"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><path d="M17.2 6.8h.01"/>', messages: '<path d="M12 4c5 0 9 3 9 7s-4 7-9 7c-1 0-2-.1-2.9-.4L4 20l1.5-3.8C4 14.9 3 13 3 11c0-4 4-7 9-7z"/>',
  whatsapp: '<path d="M3.5 20.5l1.2-4.3A8.5 8.5 0 1 1 8 19.400z"/><path d="M9 8.500c0 3.500 3 6.500 6.500 6.500l1-1.800-2.200-1.200-1 1c-1-.4-2-1.400-2.400-2.400l1-1L10.800 7.500z"/>',
};
const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

/** The share panel. Web pages can't put a picture straight into Instagram, Messages or WhatsApp;
 *  phones can hand it to them through their own share menu, and computers can copy it. */
export function openShare(deck, key, host, onClose) {
  const box = document.createElement('dialog'); box.className = 'sheet'; box.setAttribute('aria-label', 'Save or share this slide');
  box.innerHTML = `<div class="sheet-in"><button class="sheet-x" aria-label="Close"><svg viewBox="0 0 16 16"><path d="M1 1l14 14M15 1L1 15"/></svg></button>
    <h2>Save or share</h2><div class="shot"><span>Drawing your slide…</span></div><div class="acts"></div><p class="tip" role="status"></p></div>`;
  host.append(box); const q = (s) => box.querySelector(s); const tip = (s) => { q('.tip').textContent = s; }; let url = null, file = null;
  const close = () => { if (box.open) box.close(); }; box.addEventListener('close', () => { if (url) setTimeout(() => URL.revokeObjectURL(url), 5000); box.remove(); onClose?.(); });
  q('.sheet-x').onclick = close; box.addEventListener('click', (e) => { if (e.target === box) close(); }); box.showModal(); track('panel', key);

  const touch = matchMedia('(pointer: coarse)').matches; const apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent);
  const save = () => { const a = document.createElement('a'); a.href = url; a.download = file.name; box.append(a); a.click(); a.remove(); };
  const canCopy = () => !!(navigator.clipboard?.write && window.ClipboardItem);
  const copy = async () => { if (!canCopy()) return false; try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': file })]); return true; } catch { return false; } };
  const send = async () => { try { await navigator.share({ files: [file] }); track('share/phone-menu', key); tip('Shared.'); } catch (e) { if (e.name !== 'AbortError') { save(); tip('Sharing didn’t open, so the picture was saved instead.'); } } };
  // computers: put the picture on the clipboard (or save it), then open the app's site. Copy first: a new
  // tab takes the focus, and browsers only let the focused page copy.
  const visit = (site, name) => async () => {
    track(`share/${name.toLowerCase()}`, key);
    const ok = name !== 'Instagram' && (await copy()); if (!ok) save(); const tab = window.open(site, '_blank'); if (tab) tab.opener = null;
    const go = tab ? '' : `Open ${name}, then `; const what = ok ? `paste it into a ${name === 'Messages' ? 'conversation' : 'chat'}.` : name === 'Instagram' ? 'add it to a new post.' : 'add it to a chat.';
    tip(`Picture ${ok ? 'copied' : 'saved'}. ${go || what[0].toUpperCase()}${go ? what : what.slice(1)}`);
  };
  const act = (k, label, fn, big) => { const b = document.createElement('button'); b.className = big ? 'act big' : 'act'; b.innerHTML = `${icon(k)}<span>${label}</span>`; b.onclick = fn; q('.acts').append(b); return b; };

  makeImage(deck, key).then((f) => {
    if (!box.isConnected) return; file = f; url = URL.createObjectURL(f); const im = new Image(); im.alt = `${META[key].name}, as a picture`; im.src = url; let held; im.onpointerdown = (e) => { if (e.pointerType === 'touch') held = setTimeout(() => track('save/held', key), 600); }; im.onpointerup = () => clearTimeout(held); im.oncontextmenu = () => { if (!touch) track('save/right-click', key); }; q('.shot').replaceChildren(im);
    const files = !!navigator.canShare?.({ files: [file] });
    if (touch && files) { act('send', 'Instagram, Messages, WhatsApp…', send, true); act('save', 'Save image', () => { save(); track('save/button', key); tip(apple ? 'Saved to Files. For Photos, hold the picture above and choose Save to Photos.' : 'Saved to your downloads.'); }, true); tip('Pick the app in the menu that opens.'); }
    else {
      act('save', 'Save image', () => { save(); track('save/button', key); tip('Saved to your downloads.'); }, true);
      if (touch) tip('This browser can’t send pictures to other apps. Save it, then add it from your photos.');
      else {
        act('instagram', 'Instagram', visit('https://www.instagram.com/', 'Instagram')); act('whatsapp', 'WhatsApp', visit('https://web.whatsapp.com/', 'WhatsApp'));
        act('messages', 'Messages', apple ? async () => { track('share/messages', key); const ok = await copy(); if (!ok) save(); location.href = 'sms:'; tip(ok ? 'Picture copied. Paste it into a message.' : 'Picture saved. Add it to a message.'); } : visit('https://messages.google.com/web/', 'Messages'));
        if (canCopy()) act('copy', 'Copy', async () => { if (await copy()) { track('share/copy', key); tip('Picture copied.'); } else { save(); tip('Copying was blocked, so the picture was saved instead.'); } }); if (files) act('send', 'More', send); tip('The apps open in a new tab, with your picture ready to add.');
      }
    }
    q('.acts button').focus();
  }).catch((e) => { console.error(e); if (box.isConnected) { q('.shot').textContent = ''; tip('This slide couldn’t be turned into a picture. Close this and try again.'); } });
  return close;
}
