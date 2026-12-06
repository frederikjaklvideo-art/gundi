/* EXAKT Planer – Verbindung zu Supabase (gemeinsamer Speicher).
   Öffentliche Adresse + öffentlicher Schlüssel dürfen im Code stehen (Supabase: „safe to use in a browser“ mit RLS).
   Models: Steckbrief wird ohne Login eingeworfen (nur einwerfen, nicht lesen).
   Chef/Team: melden sich einmal mit E-Mail + Passwort an und holen neue Steckbriefe automatisch ab. */
'use strict';

const SB_URL = 'https://nniwnrtghwsnkasmycbp.supabase.co';
const SB_KEY = 'sb_publishable_3SjORxM8p6i005tAez6xuQ_qh8aGerL';

// ---------- Anmeldung (nur Chef/Team) ----------
function sbSession() { try { return JSON.parse(localStorageGet('gundi.sb') || 'null'); } catch (e) { return null; } }
function sbSaveSession(s) { localStorageSet('gundi.sb', s ? JSON.stringify({ access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at || (Math.floor(Date.now() / 1000) + (s.expires_in || 3600)), email: (s.user && s.user.email) || (sbSession() || {}).email || '' }) : ''); }
async function sbAuth(path, body) {
  const r = await fetch(`${SB_URL}/auth/v1/${path}`, { method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.msg || j.error_description || j.message || ('Fehler ' + r.status));
  return j;
}
async function sbToken() {
  let s = sbSession(); if (!s || !s.access_token) return null;
  if (s.expires_at && s.expires_at - 60 < Date.now() / 1000) {
    try { const j = await sbAuth('token?grant_type=refresh_token', { refresh_token: s.refresh_token }); sbSaveSession(j); s = sbSession(); }
    catch (e) { return null; }
  }
  return s.access_token;
}
async function sbSignIn(email, password) { const j = await sbAuth('token?grant_type=password', { email, password }); sbSaveSession(j); return j; }
async function sbSignUp(email, password) { return sbAuth('signup', { email, password, options: { emailRedirectTo: location.origin + location.pathname } }); }
function sbSignOut() { sbSaveSession(null); }

// Bestätigungs-Link aus der Mail führt mit #access_token=… zurück → direkt angemeldet
(function sbCatchHash() {
  const hs = location.hash || '';
  if (!/access_token=|error_description=/.test(hs)) return;
  const q = new URLSearchParams(hs.slice(1));
  history.replaceState(null, '', location.pathname + location.search + '#mehr');
  if (q.get('access_token')) {
    let email = ''; try { email = JSON.parse(atob(q.get('access_token').split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).email || ''; } catch (e) {}
    // läuft vor app.js → localStorage direkt, nicht über localStorageSet
    try {
      localStorage.setItem('gundi.sb', JSON.stringify({ access_token: q.get('access_token'), refresh_token: q.get('refresh_token'), expires_at: Math.floor(Date.now() / 1000) + (+q.get('expires_in') || 3600), email }));
      localStorage.setItem('gundi.sbPending', '');
    } catch (e) {}
    setTimeout(() => toast('Team-Konto bestätigt ✓'), 800);
  } else setTimeout(() => toast('Link abgelaufen – bitte nochmal registrieren'), 800);
})();

// ---------- Datenbank ----------
async function sbRest(path, opt = {}) {
  const tok = opt.auth ? await sbToken() : null;
  if (opt.auth && !tok) throw new Error('nicht angemeldet');
  const h = { apikey: SB_KEY, 'Content-Type': 'application/json' };
  if (tok) h.Authorization = 'Bearer ' + tok;
  if (opt.prefer) h.Prefer = opt.prefer;
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, { method: opt.method || 'GET', headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.message || ('Fehler ' + r.status)); }
  return r.status === 204 || r.status === 201 && opt.prefer === 'return=minimal' ? null : r.json().catch(() => null);
}

// ---------- Model: Steckbrief einwerfen (mit Warteschlange, falls offline) ----------
async function sbSendSteckbrief(contact) {
  const item = { key: contact.key || null, code: localStorageGet('gundi.usedCode') || null, data: contact };
  const queue = (() => { try { return JSON.parse(localStorageGet('gundi.sbQueue') || '[]'); } catch (e) { return []; } })();
  queue.push(item); localStorageSet('gundi.sbQueue', JSON.stringify(queue));
  return sbFlushQueue();
}
async function sbFlushQueue() {
  let queue; try { queue = JSON.parse(localStorageGet('gundi.sbQueue') || '[]'); } catch (e) { queue = []; }
  if (!queue.length) return true;
  const left = [];
  for (const it of queue) { try { await sbRest('steckbriefe', { method: 'POST', body: it, prefer: 'return=minimal' }); } catch (e) { left.push(it); } }
  localStorageSet('gundi.sbQueue', JSON.stringify(left));
  return left.length === 0;
}

// ---------- Chef/Team: neue Steckbriefe abholen und einsortieren ----------
let _sbPulling = false;
async function sbPullSteckbriefe(silent) {
  if (_sbPulling || !sbSession() || getMode() !== 'team') return 0;
  _sbPulling = true;
  try {
    const rows = await sbRest('steckbriefe?select=id,key,data,created_at&order=created_at.asc', { auth: true }) || [];
    let seen; try { seen = new Set(JSON.parse(localStorageGet('gundi.sbSeen') || '[]')); } catch (e) { seen = new Set(); }
    const fresh = rows.filter(r => !seen.has(r.id) && r.data && r.data.name);
    for (const r of fresh) {
      const c = Object.assign({}, r.data, { key: r.key || r.data.key, steckbrief: Date.parse(r.created_at) || Date.now() });
      const ex = contactsAll().find(x => (c.key && x.key === c.key) || (x.name === c.name && x.phone === c.phone));
      const doc = Store.put('contacts', Object.assign(ex || {}, c), { silent: true });
      Store.all('people').filter(x => x.cid === doc.id).forEach(x => { Object.assign(x, { name: doc.name, phone: doc.phone, email: doc.email || x.email, emergency: doc.emergency || x.emergency }); Store.put('people', x, { silent: true }); });
      seen.add(r.id);
    }
    localStorageSet('gundi.sbSeen', JSON.stringify([...seen]));
    if (fresh.length) { Store.emit('*'); toast(fresh.length === 1 ? `Neuer Steckbrief: ${fresh[0].data.name}` : `${fresh.length} neue Steckbriefe`); }
    return fresh.length;
  } catch (e) { if (!silent) toast('Steckbriefe abholen: ' + e.message); return 0; }
  finally { _sbPulling = false; }
}
// Beim Öffnen und alle 2 Minuten nachsehen
document.addEventListener('visibilitychange', () => { if (!document.hidden) { sbPullSteckbriefe(true); sbFlushQueue(); } });
setInterval(() => { if (!document.hidden) sbPullSteckbriefe(true); }, 120000);
setTimeout(() => { sbPullSteckbriefe(true); sbFlushQueue(); }, 2500);

// ---------- Einstellungen: Team-Konto ----------
function sbAccountCard() {
  const s = sbSession();
  if (s && s.access_token) return `<div class="card sb-mini"><span>${ic('check')} Team-Konto <b>${h(s.email || '')}</b></span><span class="row"><button class="btn small" data-act="sb-pull">Nachsehen</button><button class="btn small ghost" data-act="sb-out">Abmelden</button></span></div>`;
  const pending = localStorageGet('gundi.sbPending');
  if (pending) return `<div class="card stack"><h2>Fast fertig ✉️</h2><p class="muted" style="margin:0">Tipp in der Mail an <b>${h(pending)}</b> auf den Link. Dann hier anmelden.</p>
    <form class="stack" data-form="sb-login"><input type="hidden" name="email" value="${h(pending)}">${fld('Passwort', '<input class="inp" name="pw" type="password" autocomplete="current-password" minlength="8" required>')}
    <button class="btn primary">Anmelden</button><p class="faint err" style="margin:0;color:var(--bad)"></p></form>
    <button class="btn ghost small" data-act="sb-reset" style="align-self:flex-start">Andere E-Mail</button></div>`;
  return `<div class="card stack"><h2>Team-Konto</h2><p class="muted" style="margin:0">Einmal anmelden – dann landen Steckbriefe automatisch hier.</p>
    <form class="stack" data-form="sb-login">${fld('E-Mail', '<input class="inp" name="email" type="email" autocomplete="email" required>')}${fld('Passwort', '<input class="inp" name="pw" type="password" autocomplete="current-password" minlength="8" required>')}
    <div class="row"><button class="btn primary">Anmelden</button><button class="btn" type="button" data-act="sb-signup">Neu registrieren</button></div><p class="faint err" style="margin:0;color:var(--bad)"></p></form></div>`;
}
document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-form="sb-login"]'); if (!f) return;
  e.preventDefault(); e.stopPropagation();
  const d = formData(f), err = f.querySelector('.err');
  try { await sbSignIn(d.email, d.pw); localStorageSet('gundi.sbPending', ''); toast('Angemeldet ✓'); render(); setTimeout(() => sbPullSteckbriefe(false), 300); }
  catch (x) { err.textContent = /confirm/i.test(x.message) ? 'Bitte erst den Link in der Bestätigungs-Mail antippen.' : /invalid/i.test(x.message) ? 'E-Mail oder Passwort stimmt nicht.' : x.message; }
}, true);
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act="sb-signup"], [data-act="sb-out"], [data-act="sb-pull"], [data-act="sb-reset"]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  if (b.dataset.act === 'sb-out') { sbSignOut(); render(); return; }
  if (b.dataset.act === 'sb-reset') { localStorageSet('gundi.sbPending', ''); render(); return; }
  if (b.dataset.act === 'sb-pull') { const n = await sbPullSteckbriefe(false); if (!n) toast('Keine neuen Steckbriefe'); return; }
  const f = b.closest('form'), d = formData(f), err = f.querySelector('.err');
  if (!d.email || (d.pw || '').length < 8) { err.textContent = 'E-Mail und ein Passwort mit mindestens 8 Zeichen eintragen.'; return; }
  try {
    await sbSignUp(d.email, d.pw);
    // Falls keine Bestätigung nötig ist: gleich anmelden. Sonst Karte auf „Mail-Link antippen“ umstellen.
    try { await sbSignIn(d.email, d.pw); toast('Angemeldet ✓'); render(); return; } catch (x2) {}
    localStorageSet('gundi.sbPending', d.email); toast('Registriert ✓ – schau in deine Mails'); render();
  }
  catch (x) { err.textContent = /already|registered/i.test(x.message) ? 'Die E-Mail ist schon registriert – einfach anmelden.' : x.message; }
}, true);
