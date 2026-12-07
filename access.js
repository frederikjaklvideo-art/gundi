/* Gundi – Zugänge: Chef vergibt Mitarbeiter-Codes (alles) und Model-Codes (nur die Model-Ansicht).
   VORSTUFE ohne Server: Die Prüfung passiert auf dem Gerät. Für Alltag reicht das, echte Sicherheit
   (Codes zurückziehen, Rechte auf dem Server) kommt mit dem Sync. */
'use strict';

const CHEF_HASH = '2cefcca412c844196dba10affde5df4b871af136b3a2b1eec1699c011181fc10'; // 4-stelliger Chef-Code (Test)
const CODE_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROLE_LABEL = { chef: 'Chef', team: 'Mitarbeiter', model: 'Model' };

async function sha256hex(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
function getRole() {
  const r = localStorageGet('gundi.role');
  if (r === 'chef' || r === 'team' || r === 'model') return r;
  return 'none'; // jedes Gerät meldet sich einmal mit Code an
}
function setRole(r) { localStorageSet('gundi.role', r); localStorageSet('gundi.mode', r === 'model' ? 'gast' : 'team'); }
const isChef = () => getRole() === 'chef';
const isPreview = () => (isChef() || getRole() === 'team') && localStorageGet('gundi.preview') === '1';

// Codes: T-XXXX-XXXX-PRÜF (Mitarbeiter), M-XXXX-XXXX-PRÜF (Model)
async function makeCode(role) {
  const pre = role === 'team' ? 'T' : 'M';
  const body = Array.from({ length: 2 }, () => Array.from({ length: 4 }, () => CODE_ALPHA[crypto.getRandomValues(new Uint32Array(1))[0] % CODE_ALPHA.length]).join('')).join('-');
  const chk = (await sha256hex('gundi:' + pre + '-' + body)).slice(0, 4).toUpperCase();
  return `${pre}-${body}-${chk}`;
}
async function checkCode(raw) {
  const c = String(raw || '').toUpperCase().replace(/\s+/g, '').replace(/[–—]/g, '-');
  if (!c) return null;
  if (/^\d{4}$/.test(c)) { if (await isMeisterCode(c)) { window.__meister = true; return 'chef'; } return (await sha256hex('gundi-chef:' + c)) === CHEF_HASH ? 'chef' : null; }
  const m = c.match(/^([TM])-([A-Z0-9]{4}-[A-Z0-9]{4})-([A-F0-9]{4})$/);
  if (!m) return null;
  const chk = (await sha256hex('gundi:' + m[1] + '-' + m[2])).slice(0, 4).toUpperCase();
  return chk === m[3] ? (m[1] === 'T' ? 'team' : 'model') : null;
}

// ---------- Sperrbildschirm: Code eingeben ----------
function viewLocked() {
  return `<div class="lock"><img src="icons/icon-192.png" alt="" width="84" height="84" style="border-radius:20px">
    <h1>${localStorageGet('gundi.pendingInvite') ? 'Deine Einladung ist da' : 'Willkommen bei EXAKT Planer'}</h1><p class="muted">${localStorageGet('gundi.pendingInvite') ? 'Gib jetzt deinen Code ein, dann siehst du alles zu deinem Dreh.' : 'Gib deinen Zugangscode ein.'}</p>
    <form class="stack" data-form="unlock" style="width:100%;max-width:340px">
      <input class="inp mono" name="code" placeholder="Code" autocomplete="off" autocapitalize="characters" spellcheck="false" style="text-align:center;font-size:18px;letter-spacing:.06em">
      <div class="faint" id="unlock-err" style="color:var(--bad);min-height:18px;text-align:center"></div>
      <button class="btn primary" style="min-height:50px">Freischalten</button></form>
    <p class="faint" style="max-width:300px">Den Code bekommst du von Freddy.</p></div>`;
}

// ---------- Zugänge verwalten (nur Chef) ----------
function viewAccess() {
  if (!isChef()) return `<div class="empty"><h3>Zugänge vergibt nur Freddy</h3></div>`;
  const list = Store.all('codes').sort((a, b) => b.createdAt - a.createdAt);
  return `<div class="page-head"><div><div class="eyebrow">${isChef() ? 'Chef' : 'Team'}</div><h1>Zugänge</h1></div></div>
    <form class="card stack" data-form="new-code"><div class="form-grid">
      ${fld('Für wen?', `<input class="inp" name="who" placeholder="z.B. Moritz, Lea">`)}
      ${fld('Rolle', `<select class="inp" name="role">${isChef() ? '<option value="team">Mitarbeiter – alles</option>' : ''}<option value="model" ${isChef() ? '' : 'selected'}>Model – nur eigene Drehs</option></select>`)}</div>
      <button class="btn primary">Code erstellen</button></form>
    ${list.length ? `<div class="stack" style="margin-top:18px">${list.map(c => `<div class="card" style="padding:14px 16px"><div class="row"><b style="flex:1">${h(c.who || 'Ohne Namen')}</b><span class="pill ${c.role === 'team' ? 'warm' : ''}">${ROLE_LABEL[c.role]}</span></div>
      <div class="row" style="margin-top:8px"><span class="mono" style="font-size:17px;letter-spacing:.04em;flex:1">${h(c.code)}</span><button class="btn small" data-fx="code-share" data-id="${c.id}">Teilen</button><button class="icon-btn" data-fx="code-del" data-id="${c.id}" aria-label="Aus der Liste löschen">✕</button></div>
      <div class="faint" style="margin-top:4px">erstellt ${new Date(c.createdAt).toLocaleDateString('de-DE')}</div></div>`).join('')}</div>` : ''}
    <p class="faint" style="margin-top:16px">Vorstufe: Codes funktionieren sofort, lassen sich aber erst mit dem Team-Sync zurückziehen.</p>`;
}
async function shareCode(id) {
  const c = Store.get('codes', id); if (!c) return;
  const tel = await ensureOwnerPhone();
  const url = `${location.origin}${location.pathname}?c=${encodeURIComponent(c.code)}${tel ? '&t=' + tel : ''}`;
  const text = `Hi${c.who ? ' ' + c.who.split(' ')[0] : ''}! Hier ist die EXAKT-Planer-App für unseren Dreh. Link antippen und installieren:\n${url}\n\nFalls nach einem Code gefragt wird: ${c.code}`;
  if (navigator.share) { try { await navigator.share({ title: 'EXAKT-Planer-Zugang', text }); return; } catch (e) { return; } }
  try { await navigator.clipboard.writeText(text); toast('Text mit Code kopiert'); } catch (e) { openSheet('Zugang', `<textarea class="inp" readonly style="min-height:140px">${h(text)}</textarea>`); }
}

// ---------- Ereignisse ----------
document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-form="unlock"], [data-form="new-code"], [data-form="upgrade"]'); if (!f) return;
  e.preventDefault(); e.stopPropagation();
  if (f.dataset.form === 'new-code') {
    const d = formData(f); if (!isChef()) { toast('Codes vergibt nur Freddy'); return; }
    const code = await makeCode(d.role);
    Store.put('codes', { code, role: d.role, who: d.who || '' }); toast('Code erstellt'); return;
  }
  const role = await checkCode(f.querySelector('[name=code]').value);
  if (!role) { const err = f.querySelector('#unlock-err') || f.querySelector('.err'); if (err) err.textContent = 'Code stimmt nicht – bitte nochmal prüfen.'; return; }
  localStorageSet('gundi.usedCode', String(f.querySelector('[name=code]').value || '').trim().toUpperCase());
  setRole(role); localStorageSet('gundi.preview', ''); afterUnlockCleanup();
  const pend = localStorageGet('gundi.pendingPaket');
  if (pend && role !== 'model') { localStorageSet('gundi.pendingPaket', ''); closeSheet(); toast(`Freigeschaltet als ${ROLE_LABEL[role]}`); location.hash = '#paket=' + pend; return; }
  const inv = localStorageGet('gundi.pendingInvite');
  if (inv && role === 'model' && Store.get('invites', inv) && (getProfile() || {}).name) { localStorageSet('gundi.pendingInvite', ''); closeSheet(); go(`#einladung/${inv}`); render(); toast('Freigeschaltet'); return; }
  closeSheet(); go('#start'); render();
  if (window.__meister && role === 'chef') { window.__meister = false; localStorageSet('gundi.chefHello', todayIso()); closeSheet(); go('#start'); render(); startMeister(); return; }
  if (role === 'chef' || role === 'team') { setTimeout(() => chefHello(true), 150); return; }
  toast(`Freigeschaltet als ${ROLE_LABEL[role]}`);
  if (!localStorageGet('gundi.tour.' + (role === 'model' ? 'gast' : 'team'))) setTimeout(() => showTour(role === 'model' ? 'gast' : 'team'), 500);
}, true);
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-fx]'); if (!b) return;
  switch (b.dataset.fx) {
    case 'code-share': e.preventDefault(); shareCode(b.dataset.id); break;
    case 'code-del': e.preventDefault(); if (await confirmSheet('Code aus deiner Liste löschen? (Wer ihn schon eingegeben hat, bleibt freigeschaltet.)', 'Löschen')) Store.del('codes', b.dataset.id); break;
    case 'preview-model': e.preventDefault(); if (!isChef()) break; closeSheet(); localStorageSet('gundi.preview', '1'); go('#start'); render(); toast('Vorschau: So sieht es für Models aus'); setTimeout(invitesPull, 50); break;
    case 'preview-end': e.preventDefault(); localStorageSet('gundi.preview', ''); go('#start'); render(); break;
    case 'upgrade': e.preventDefault(); { const s = openSheet('Code eingeben', `<form class="stack" data-form="upgrade"><input class="inp mono" name="code" placeholder="Code" autocapitalize="characters" style="text-align:center;font-size:18px"><div class="faint err" style="color:var(--bad);min-height:18px"></div><button class="btn primary">Freischalten</button></form>`); } break;
  }
}, true);

// ---------- Persönliche Begrüßung: Chef (Freddy, nur mit 0638) und Mitarbeiter (mit Namen) ----------
const CHEF_NAME = 'Freddy';
const isTeamMember = () => getRole() === 'team';
const canManage = () => isChef() || isTeamMember(); // im Team arbeiten (Team-Konto). Codes, Zugänge, Model-Vorschau: nur isChef()
function myName() { return isChef() ? CHEF_NAME : (localStorageGet('gundi.myName') || '').trim(); }
function chefHello(force) {
  if (!(isChef() || isTeamMember()) || isPreview()) return;
  const today = todayIso();
  if (!force && localStorageGet('gundi.chefHello') === today) return;
  localStorageSet('gundi.chefHello', today);
  const el = document.createElement('div'); el.className = 'chef-hello';
  const close = () => { el.classList.add('out'); setTimeout(() => el.parentNode && el.parentNode.removeChild(el), 220); render(); if (!localStorageGet('gundi.tour.team')) setTimeout(() => showTour('team'), 300); };
  const badge = isChef() ? 'Chef-Zugang' : 'Mitarbeiter';
  const greetCard = () => {
    const hr = new Date().getHours();
    const greet = hr < 5 ? 'Noch wach' : hr < 11 ? 'Guten Morgen' : hr < 18 ? 'Hallo' : 'Guten Abend';
    const nx = nextShoot(), n = nx ? daysUntil(nx.date) : null;
    const sb = Store.all('people').filter(x => x.role === 'Model / Darsteller' && project(x.pid) && project(x.pid).status !== 'fertig' && !hasSteckbrief(x)).length;
    const lines = [
      nx ? `<li><b>${n === 0 ? 'Heute' : n === 1 ? 'Morgen' : `In ${n} Tagen`}</b> Dreh: ${h(nx.p.name)}</li>` : '<li>Kein Dreh geplant</li>',
      sb ? `<li><b>${sb}</b> Steckbrief${sb === 1 ? ' fehlt' : 'e fehlen'} noch</li>` : '',
    ].join('');
    el.innerHTML = `<div class="ch-card"><img src="icons/icon-192.png" alt="" width="72" height="72"><span class="ch-badge">${badge}</span>
      <h1>${greet}, ${h(myName())}.</h1><ul>${lines}</ul><button class="btn primary ch-go">Los geht's</button></div>`;
  };
  const nameCard = () => {
    el.innerHTML = `<form class="ch-card" data-chname><img src="icons/icon-192.png" alt="" width="72" height="72"><span class="ch-badge">${badge}</span>
      <h1>Willkommen im Team.</h1><p class="muted">Wie heißt du?</p>
      <input class="inp" name="n" placeholder="Vorname" autocomplete="given-name" style="text-align:center;font-size:18px;min-height:50px" required>
      <button class="btn primary ch-go-name" style="min-height:50px;width:100%">Weiter</button></form>`;
    setTimeout(() => { const i = el.querySelector('[name=n]'); if (i) i.focus(); }, 50);
  };
  el.addEventListener('submit', e => {
    e.preventDefault(); e.stopPropagation();
    const v = (el.querySelector('[name=n]').value || '').trim(); if (!v) return;
    localStorageSet('gundi.myName', v.split(/\s+/)[0]); greetCard();
  }, true);
  el.addEventListener('click', e => { if (e.target.closest('.ch-go')) close(); });
  if (myName()) greetCard(); else nameCard();
  document.body.appendChild(el);
}
