/* EXAKT Planer – Installieren so einfach wie möglich, kostenlos, ohne App Store.
   Android/Chrome: echter „App installieren“-Knopf (2 Tipper).
   iPhone: Apple erlaubt keinen Knopf – Seite mit Pfeil und 3 Bild-Schritten (Teilen → Zum Home-Bildschirm → Hinzufügen).
   Der Code kann im Link stecken (?c=…), dann muss ihn niemand abtippen. */
'use strict';

const UA = navigator.userAgent || '';
const IS_ANDROID = /Android/.test(UA);
const IS_IOS = !IS_ANDROID && (/iPhone|iPad|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
const IN_APP = /FBAN|FBAV|Instagram|Line\/|Snapchat|musical_ly|Bytedance|TikTok|LinkedInApp|Twitter/i.test(UA);
const IOS_OTHER = IS_IOS && /CriOS|FxiOS|EdgiOS|OPiOS/.test(UA);
let installEvt = null, installDone = false;

window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (document.querySelector('.inst')) render(); });
window.addEventListener('appinstalled', () => { installDone = true; installEvt = null; if (document.querySelector('.inst')) render(); });

// Code aus dem Link merken (?c=M-XXXX-XXXX-XXXX)
(function () {
  const q = new URLSearchParams(location.search), qc = q.get('c'), qk = q.get('k');
  try {
    if (qk) localStorage.setItem('gundi.inviteKey', qk);
    const qt = (q.get('t') || '').replace(/[^\d]/g, ''); if (qt.length >= 8) localStorage.setItem('gundi.chefPhone', qt);
    const qn = q.get('n'); if (qn && !localStorage.getItem('gundi.myName')) localStorage.setItem('gundi.myName', qn.trim().slice(0, 30));
    if (location.hash.startsWith('#teil=')) localStorage.setItem('gundi.pendingTeil', location.hash.slice(6));
  } catch (e) { }
  if (!qc) return;
  try { localStorage.setItem('gundi.prefillCode', qc.trim().toUpperCase()); } catch (e) { }
  // iPhone: Ohne Manifest übernimmt der Home-Bildschirm die aktuelle Adresse samt Code –
  // so ist die installierte App gleich freigeschaltet (Apple trennt Safari- und App-Speicher).
  if (IS_IOS) { const l = document.querySelector('link[rel=manifest]'); if (l) l.remove(); }
})();

const standaloneNow = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
function shouldShowInstall() {
  if (standaloneNow() || window.self !== window.top) return false;
  if (localStorageGet('gundi.skipInstall') === '1') return false;
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !/[?&]install=1/.test(location.search)) return false;
  return true;
}

const stepRow = (n, icon, text) => `<li><span class="inst-n">${n}</span><span class="inst-ic">${icon}</span><span>${text}</span></li>`;
const SHARE_IC = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
const ADD_IC = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';

function viewInstall() {
  const head = `<div class="inst-head"><img src="icons/icon-192.png" alt="" width="88" height="88"><h1>EXAKT Planer</h1><p class="muted">Hol dir die App – dauert 10 Sekunden.</p></div>`;
  const skip = `<button class="btn ghost small inst-skip" data-fx="inst-skip">Ohne App im Browser weiter</button>`;
  let body;
  if (/^#(paket|teil)=/.test(location.hash)) {
    body = `<div class="card inst-card"><b>Hast du die App schon?</b><p class="muted">Dann den Link kopieren, die App öffnen und dort <b>Menü ☰ → Link einfügen</b> tippen.</p><button class="btn primary" data-fx="inst-copy">Link kopieren</button></div>`;
  } else if (installDone) {
    body = `<div class="card inst-card"><b>Fertig!</b><p class="muted">Die App liegt jetzt auf deinem Startbildschirm. Öffne sie dort.</p></div>`;
  } else if (IN_APP) {
    body = `<div class="card inst-card"><b>Erst im Browser öffnen</b><ol class="inst-steps">${stepRow(1, '•••', 'Oben rechts auf <b>•••</b> tippen')}${stepRow(2, '↗', `<b>${IS_IOS ? 'In Safari öffnen' : 'Im Browser öffnen'}</b> wählen`)}</ol>
      <button class="btn" data-fx="inst-copy">Oder Link kopieren</button></div>`;
  } else if (IS_IOS) {
    body = `<div class="card inst-card"><b>So kommt die App aufs iPhone</b><ol class="inst-steps">
      ${stepRow(1, SHARE_IC, `Unten auf <b>Teilen</b> tippen${IOS_OTHER ? ' (oben in der Adressleiste)' : ' – ggf. erst auf <b>•••</b>'}`)}
      ${stepRow(2, ADD_IC, '<b>Zum Home-Bildschirm</b> wählen <span class="faint">(evtl. etwas nach unten wischen)</span>')}
      ${stepRow(3, '✓', 'Oben rechts <b>Hinzufügen</b> – fertig')}</ol></div>
      ${IOS_OTHER ? '' : '<div class="inst-arrow" aria-hidden="true">↓</div>'}`;
  } else if (installEvt) {
    body = `<button class="btn primary inst-big" data-fx="inst-go">${ADD_IC} App installieren</button><p class="faint" style="text-align:center">Danach liegt die App bei deinen anderen Apps.</p>`;
  } else if (IS_ANDROID) {
    body = `<div class="card inst-card"><b>So kommt die App aufs Handy</b><ol class="inst-steps">${stepRow(1, '⋮', 'Oben rechts auf <b>⋮</b> tippen')}${stepRow(2, ADD_IC, '<b>App installieren</b> oder <b>Zum Startbildschirm</b>')}</ol>
      <p class="faint">Am besten in Chrome öffnen.</p></div>`;
  } else {
    body = `<div class="card inst-card"><b>Als App auf dem Computer</b><p class="muted">Safari (Mac): Menü <b>Ablage → Zum Dock hinzufügen</b>.<br>Chrome: rechts in der Adresszeile auf das Installieren-Symbol.</p></div>`;
  }
  const code = localStorageGet('gundi.prefillCode');
  return `<div class="inst">${head}${body}${code && !installDone ? `<p class="faint inst-code">Dein Code ist schon im Link – du musst ihn nicht eintippen.</p>` : ''}${skip}</div>`;
}

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-fx]'); if (!b) return;
  switch (b.dataset.fx) {
    case 'inst-go': e.preventDefault(); if (!installEvt) return; installEvt.prompt(); try { const r = await installEvt.userChoice; if (r.outcome === 'accepted') installDone = true; } catch (err) { } installEvt = null; render(); break;
    case 'inst-skip': e.preventDefault(); localStorageSet('gundi.skipInstall', '1'); render(); break;
    case 'inst-copy': e.preventDefault(); try { await navigator.clipboard.writeText(location.href); toast('Link kopiert – jetzt im Browser einfügen'); } catch (err) { prompt('Link kopieren:', location.href); } break;
  }
}, true);

// Code aus dem Link automatisch einlösen
async function tryPrefillUnlock() {
  const c = localStorageGet('gundi.prefillCode'); if (!c) return;
  const f = document.querySelector('[data-form="unlock"]'); if (!f) return;
  const inp = f.querySelector('[name=code]'); if (!inp) return;
  if (!(await checkCode(c))) { localStorageSet('gundi.prefillCode', ''); return; }
  inp.value = c; f.requestSubmit();
}
function afterUnlockCleanup() {
  localStorageSet('gundi.prefillCode', '');
  if (standaloneNow() && location.search) history.replaceState(null, '', location.pathname + location.hash);
}
