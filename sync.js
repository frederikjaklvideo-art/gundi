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
  if (s && s.access_token) return `<div class="card sb-mini"><span>${ic('check')} Team-Konto <b>${h(s.email || '')}</b></span><span class="row"><button class="btn small" data-act="sb-pull">Nachsehen</button><button class="btn small ghost" data-act="sb-out">Abmelden</button></span><div style="flex-basis:100%">${typeof syncStatusLine === 'function' ? syncStatusLine() : ''}</div></div>`;
  const pending = localStorageGet('gundi.sbPending');
  if (pending) return `<div class="card stack"><h2>Fast fertig ✉️</h2><p class="muted" style="margin:0">Tipp in der Mail an <b>${h(pending)}</b> auf den Link. Dann hier anmelden.</p>
    <form class="stack" data-form="sb-login"><input type="hidden" name="email" value="${h(pending)}">${fld('Passwort', '<input class="inp" name="pw" type="password" autocomplete="current-password" minlength="8" required>')}
    <button class="btn primary">Anmelden</button><p class="faint err" style="margin:0;color:var(--bad)"></p></form>
    <button class="btn ghost small" data-act="sb-reset" style="align-self:flex-start">Andere E-Mail</button></div>`;
  return `<div class="card stack"><h2>Team-Konto</h2><p class="muted" style="margin:0">Einmal anmelden – dann teilt ihr Projekte, Locations und Steckbriefe.</p>
    <form class="stack" data-form="sb-login">${fld('E-Mail', '<input class="inp" name="email" type="email" autocomplete="email" required>')}${fld('Passwort', '<input class="inp" name="pw" type="password" autocomplete="current-password" minlength="8" required>')}
    <div class="row"><button class="btn primary">Anmelden</button><button class="btn" type="button" data-act="sb-signup">Neu registrieren</button></div><p class="faint err" style="margin:0;color:var(--bad)"></p></form></div>`;
}
document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-form="sb-login"]'); if (!f) return;
  e.preventDefault(); e.stopPropagation();
  const d = formData(f), err = f.querySelector('.err');
  try { await sbSignIn(d.email, d.pw); localStorageSet('gundi.sbPending', ''); toast('Angemeldet ✓'); await syncCheckRole(); render(); setTimeout(() => { sbPullSteckbriefe(false); syncStart(); }, 300); }
  catch (x) { err.textContent = /confirm/i.test(x.message) ? 'Bitte erst den Link in der Bestätigungs-Mail antippen.' : /invalid/i.test(x.message) ? 'E-Mail oder Passwort stimmt nicht.' : x.message; }
}, true);
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act="sb-signup"], [data-act="sb-out"], [data-act="sb-pull"], [data-act="sb-reset"]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  if (b.dataset.act === 'sb-out') { sbSignOut(); localStorageSet('gundi.syncRole', ''); localStorageSet('gundi.syncCursor', ''); _outbox = {}; saveOutbox(); _syncErr = ''; render(); return; }
  if (b.dataset.act === 'sb-reset') { localStorageSet('gundi.sbPending', ''); render(); return; }
  if (b.dataset.act === 'sb-pull') { const n = await sbPullSteckbriefe(false); await syncStart(); syncFlush(); if (!n) toast(syncReady() ? 'Alles auf dem neuesten Stand' : 'Keine neuen Steckbriefe'); render(); return; }
  const f = b.closest('form'), d = formData(f), err = f.querySelector('.err');
  if (!d.email || (d.pw || '').length < 8) { err.textContent = 'E-Mail und ein Passwort mit mindestens 8 Zeichen eintragen.'; return; }
  try {
    await sbSignUp(d.email, d.pw);
    // Falls keine Bestätigung nötig ist: gleich anmelden. Sonst Karte auf „Mail-Link antippen“ umstellen.
    try { await sbSignIn(d.email, d.pw); toast('Angemeldet ✓'); await syncCheckRole(); render(); syncStart(); return; } catch (x2) {}
    localStorageSet('gundi.sbPending', d.email); toast('Registriert ✓ – schau in deine Mails'); render();
  }
  catch (x) { err.textContent = /already|registered/i.test(x.message) ? 'Die E-Mail ist schon registriert – einfach anmelden.' : x.message; }
}, true);

// ======================================================================
// Team-Sync (07.12.2026): Projekte, Locations, Kontakte, Bibliothek – für alle im Team gleich.
// Jede Änderung geht in eine Warteschlange und wird hochgeladen; alle 15 s (und beim Öffnen) wird abgeholt.
// Gleiches Dokument auf zwei Geräten geändert → die spätere Änderung gewinnt.
// Bilder liegen als eigene Zeilen (col = 'blob') und werden erst geholt, wenn sie angezeigt werden.
// Nicht geteilt: Zugangscodes und das Beispielprojekt (Tutorial läuft darin).
// ======================================================================
const SYNC_SKIP = new Set(['codes', 'invites']); // Einladungen laufen über die eigene Tabelle "invites"
const syncRole = () => localStorageGet('gundi.syncRole') || '';
const syncReady = () => !!((sbSession() || {}).access_token) && (syncRole() === 'chef' || syncRole() === 'team');
const isDemoProj = p => !!p && (p.demo === true || (p.demo === undefined && /^Beispiel/.test(p.name || '')));
function syncSkip(col, d) {
  if (SYNC_SKIP.has(col) || !d) return true;
  if (col === 'projects') return isDemoProj(d);
  return !!(d.pid && isDemoProj(Store.get('projects', d.pid)));
}
let _outbox; try { _outbox = JSON.parse(localStorageGet('gundi.outbox') || '{}'); } catch (e) { _outbox = {}; }
const saveOutbox = () => localStorageSet('gundi.outbox', JSON.stringify(_outbox));
let _flushT = null, _syncApplying = false;
function syncQueue(col, id, data, deleted) {
  if (_syncApplying || !syncReady()) return;
  _outbox[col + '/' + id] = { col, id, data: deleted ? { id, updatedAt: Date.now() } : data, deleted: !!deleted };
  saveOutbox(); clearTimeout(_flushT); _flushT = setTimeout(syncFlush, 1200);
}
// Store-Änderungen abfangen (Bildschirm-Logik bleibt unverändert)
(function hookStore() {
  const put = Store.put.bind(Store), del = Store.del.bind(Store);
  Store.put = (col, obj, opt = {}) => { const r = put(col, obj, opt); if (!syncSkip(col, r)) syncQueue(col, r.id, r, false); return r; };
  Store.del = (col, id, opt = {}) => { const d = Store.get(col, id); del(col, id, opt); if (d && !syncSkip(col, d)) syncQueue(col, id, null, true); };
})();

// Bild-IDs in einem Dokument finden (nur solche, die es auf diesem Gerät wirklich gibt)
function blobIdsIn(v, out = new Set()) {
  if (typeof v === 'string') { if (/^b[0-9a-z]{9,16}$/.test(v)) out.add(v); }
  else if (Array.isArray(v)) v.forEach(x => blobIdsIn(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach(x => blobIdsIn(x, out));
  return out;
}
let _blobsUp; try { _blobsUp = new Set(JSON.parse(localStorageGet('gundi.blobsUp') || '[]')); } catch (e) { _blobsUp = new Set(); }
async function syncBlobs(rows) {
  const ids = new Set(); rows.forEach(r => !r.deleted && blobIdsIn(r.data, ids));
  for (const id of ids) {
    if (_blobsUp.has(id)) continue;
    const b = await Store.getBlob(id); if (!b) continue;
    if (b.size > 4e6) { _blobsUp.add(id); continue; }
    try {
      const u = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
      await sbRest('docs', { method: 'POST', auth: true, prefer: 'resolution=merge-duplicates,return=minimal', body: [{ col: 'blob', id, data: { u }, updated_at: new Date().toISOString() }] });
      _blobsUp.add(id); localStorageSet('gundi.blobsUp', JSON.stringify([..._blobsUp]));
    } catch (e) { if (/angemeldet|JWT|401/i.test(e.message)) throw e; console.warn('Bild hochladen', id, e); }
  }
}
let _flushing = false;
async function syncFlush() {
  if (_flushing || !syncReady()) return;
  const keys = Object.keys(_outbox); if (!keys.length) return;
  _flushing = true;
  try {
    for (let i = 0; i < keys.length; i += 200) {
      const part = keys.slice(i, i + 200).map(k => [k, _outbox[k]]);
      const rows = part.map(([, r]) => ({ col: r.col, id: r.id, data: r.data, deleted: r.deleted, updated_at: new Date().toISOString() }));
      await syncBlobs(rows);
      await sbRest('docs', { method: 'POST', auth: true, prefer: 'resolution=merge-duplicates,return=minimal', body: rows });
      part.forEach(([k, r]) => { if (_outbox[k] === r) delete _outbox[k]; });
      saveOutbox();
    }
    localStorageSet('gundi.syncAt', String(Date.now())); syncSetErr('');
  } catch (e) { syncSetErr(e); console.warn('Sync hochladen', e); }
  finally { _flushing = false; if (Object.keys(_outbox).length) { clearTimeout(_flushT); _flushT = setTimeout(syncFlush, 15000); } }
}

// Abholen: alles, was seit dem letzten Mal geändert wurde (10 Min. Überlappung gegen falsch gehende Uhren)
let _pulling = false, _pendingEmit = false;
async function syncPull() {
  if (_pulling || !syncReady() || getMode() !== 'team') return;
  if (!Store.idb && Store.persistent) { setTimeout(syncPull, 1000); return; } // Gerätespeicher noch nicht geladen
  _pulling = true;
  try {
    const first = !localStorageGet('gundi.syncCursor');
    const since = first ? '' : new Date(Date.parse(localStorageGet('gundi.syncCursor')) - 600000).toISOString();
    let rows = [], off = 0;
    for (;;) {
      const q = `docs?select=col,id,data,deleted,updated_at&col=neq.blob${since ? '&updated_at=gt.' + encodeURIComponent(since) : ''}&order=updated_at.asc&limit=1000&offset=${off}`;
      const part = await sbRest(q, { auth: true }) || [];
      rows = rows.concat(part); if (part.length < 1000) break; off += 1000;
    }
    let changed = 0, cursor = localStorageGet('gundi.syncCursor') || '';
    const onServer = new Map();
    _syncApplying = true;
    for (const r of rows) {
      const k = r.col + '/' + r.id, loc = Store.docs.get(k), ts = (r.data && r.data.updatedAt) || 0;
      onServer.set(k, ts);
      if (r.updated_at > cursor) cursor = r.updated_at;
      if (_outbox[k]) continue; // eigene, noch nicht hochgeladene Änderung hat Vorrang
      if (r.deleted) { if (loc && (loc.updatedAt || 0) <= ts) { Store.docs.delete(k); Store._write('docs', k, undefined).catch(() => {}); changed++; } continue; }
      if (!loc || ts > (loc.updatedAt || 0)) { Store.docs.set(k, r.data); Store._write('docs', k, r.data).catch(() => {}); changed++; }
    }
    _syncApplying = false;
    if (cursor) localStorageSet('gundi.syncCursor', cursor);
    // Erstes Mal: alles, was nur auf diesem Gerät liegt (oder hier neuer ist), hochladen
    if (first) {
      for (const [k, d] of Store.docs) {
        const col = k.slice(0, k.indexOf('/'));
        if (syncSkip(col, d)) continue;
        if (!onServer.has(k) || (d.updatedAt || 0) > onServer.get(k)) _outbox[k] = { col, id: d.id, data: d, deleted: false };
      }
      saveOutbox(); syncFlush();
      if (rows.length || Object.keys(_outbox).length) toast('Mit dem Team abgeglichen ✓');
    }
    localStorageSet('gundi.syncAt', String(Date.now())); syncSetErr('');
    if (changed) { _pendingEmit = true; syncEmitWhenIdle(); }
  } catch (e) { _syncApplying = false; syncSetErr(e); console.warn('Sync abholen', e); }
  finally { _pulling = false; }
}
// Neu zeichnen erst, wenn gerade niemand tippt (sonst springt der Cursor weg)
function syncEmitWhenIdle() {
  if (!_pendingEmit) return;
  const a = document.activeElement;
  if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || document.querySelector('.sheet')) { setTimeout(syncEmitWhenIdle, 2000); return; }
  _pendingEmit = false; Store.emit('*');
}

// Was zuletzt schiefging – für die Anzeige unter Mehr
let _syncErr = '';
function syncSetErr(e) {
  const m = e ? String(e.message || e) : '';
  const kind = !m ? '' : /angemeldet|JWT|401|expired/i.test(m) ? 'login' : 'netz';
  if (kind === _syncErr) return;
  _syncErr = kind;
  if (kind === 'login') toast('Team-Konto abgemeldet – bitte unter Mehr neu anmelden');
  if (location.hash === '#mehr' && !document.querySelector('.sheet')) render();
}
window.addEventListener('online', () => { if (syncReady()) { syncFlush(); syncPull(); } });

// Bilder vom anderen Gerät erst holen, wenn sie gebraucht werden
(function hookBlobs() {
  const orig = Store.blobUrl.bind(Store), inflight = new Map();
  Store.blobUrl = async id => {
    const u = await orig(id); if (u || !id || !syncReady()) return u;
    if (!inflight.has(id)) inflight.set(id, (async () => {
      try {
        const rows = await sbRest(`docs?select=data&col=eq.blob&id=eq.${encodeURIComponent(id)}`, { auth: true }) || [];
        if (!rows[0] || !rows[0].data || !rows[0].data.u) return '';
        const blob = await (await fetch(rows[0].data.u)).blob();
        await Store._write('blobs', id, blob); _blobsUp.add(id); localStorageSet('gundi.blobsUp', JSON.stringify([..._blobsUp]));
        return orig(id);
      } catch (e) { return ''; } finally { setTimeout(() => inflight.delete(id), 30000); }
    })());
    return inflight.get(id);
  };
})();

// Rolle auf dem Server nachsehen (chef / team / noch nicht freigeschaltet)
async function syncCheckRole() {
  if (!((sbSession() || {}).access_token)) { localStorageSet('gundi.syncRole', ''); return ''; }
  try { const r = await sbRest('rpc/my_role', { method: 'POST', auth: true, body: {} }); localStorageSet('gundi.syncRole', r || ''); return r || ''; }
  catch (e) { return syncRole(); }
}
async function syncStart() { await syncCheckRole(); if (syncReady()) { await syncPull(); syncFlush(); } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && syncReady()) { syncPull(); syncFlush(); } });
setInterval(() => { if (!document.hidden && syncReady()) syncPull(); }, 15000);
setTimeout(syncStart, 1500);

// Freischalten: Chef erstellt einen Code, Mitarbeiter löst ihn nach dem Anmelden ein
async function syncMakeTeamCode() {
  const code = Array.from({ length: 6 }, () => CODE_ALPHA[crypto.getRandomValues(new Uint32Array(1))[0] % CODE_ALPHA.length]).join('');
  await sbRest('access_codes', { method: 'POST', auth: true, prefer: 'return=minimal', body: { code, role: 'team', label: 'Mitarbeiter' } });
  return code;
}
async function syncRedeem(code) {
  await sbRest('rpc/redeem_code', { method: 'POST', auth: true, body: { p_code: String(code || '').trim().toUpperCase() } });
  await syncCheckRole();
  localStorageSet('gundi.syncCursor', ''); // erstes Abgleichen: alles holen + eigenes hochladen
  await syncPull();
}
function syncStatusLine() {
  if (!((sbSession() || {}).access_token)) return '';
  if (!syncReady()) return `<form class="stack" data-form="sync-redeem" style="margin-top:4px"><p class="muted" style="margin:0">Noch nicht fürs Team freigeschaltet. Freddy gibt dir einen Code.</p>
    <div class="row"><input class="inp" name="code" placeholder="Freischalt-Code" autocapitalize="characters" style="flex:1;min-width:140px"><button class="btn primary">Freischalten</button></div><p class="faint err" style="margin:0;color:var(--bad)"></p></form>`;
  const at = +localStorageGet('gundi.syncAt') || 0, open = Object.keys(_outbox).length;
  if (_syncErr === 'login') return `<p style="margin:4px 0 0;color:var(--bad)">Anmeldung abgelaufen – bitte abmelden und neu anmelden. ${open ? open + ' Änderungen warten.' : ''}</p>`;
  if (_syncErr === 'netz' && open) return `<p class="faint" style="margin:4px 0 0">Kein Netz – ${open} Änderungen werden hochgeladen, sobald wieder Empfang da ist.</p>`;
  return `<p class="faint" style="margin:4px 0 0">${ic('check')} Projekte & Locations werden mit dem Team geteilt${at ? ' · zuletzt ' + new Date(at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : ''}${open ? ` · ${open} warten aufs Hochladen` : ''}</p>`;
}
document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-form="sync-redeem"]'); if (!f) return;
  e.preventDefault(); e.stopPropagation();
  const err = f.querySelector('.err');
  try { await syncRedeem(formData(f).code); toast('Freigeschaltet ✓ – du siehst jetzt alle Projekte'); render(); }
  catch (x) { err.textContent = /ungültig/i.test(x.message) ? 'Der Code stimmt nicht.' : x.message; }
}, true);
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act="sync-code"]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  if (!isChef()) return;
  if (!syncReady()) { toast('Erst unter Mehr mit deinem Team-Konto anmelden'); return; }
  try {
    const code = await syncMakeTeamCode();
    openSheet('Freischalt-Code', `<p style="margin:0">Schick Moritz diesen Code. Er meldet sich unter <b>Mehr → Team-Konto</b> an und tippt ihn ein.</p>
      <div class="mono" style="font-size:32px;letter-spacing:6px;text-align:center;padding:14px 0">${code}</div><p class="faint" style="margin:0">Nur an Moritz schicken. Wer den Code hat, kommt ins Team.</p>`,
      `<button class="btn primary" data-close>Fertig</button>`);
  } catch (x) { toast('Code erstellen: ' + x.message); }
}, true);

// ======================================================================
// Einladungen ohne Link (07.12.2026)
// Chef/Team: Jede Person im Projekt, deren Kontakt einen Steckbrief-Schlüssel hat, bekommt automatisch
// eine Einladung in der Tabelle "invites" (contact_id = Schlüssel). Ändert sich etwas, wird sie aktualisiert,
// fliegt die Person raus, wird sie gelöscht.
// Model (ohne Konto): fragt mit dem Schlüssel aus seinem Steckbrief nur die eigenen Einladungen ab.
// ======================================================================
const invKeyOf = x => { const c = x && x.cid ? Store.get('contacts', x.cid) : null; return c && c.key && c.key.length >= 10 ? c.key : ''; };
let _invPushing = false, _invPushT = null;
async function invitesPush() {
  if (_invPushing || !syncReady() || isPreview()) return;
  _invPushing = true;
  try {
    let sent; try { sent = JSON.parse(localStorageGet('gundi.invSent') || '{}'); } catch (e) { sent = {}; }
    const want = {};
    for (const x of Store.all('people')) {
      const p = project(x.pid); if (!p || isDemoProj(p)) continue;
      const key = invKeyOf(x); if (!key) continue;
      const data = buildInvite(x.pid, x.id, true); delete data.sent;
      want['sb-' + x.id] = { id: 'sb-' + x.id, contact_id: key, data };
    }
    // neu oder geändert → hochladen
    const up = Object.values(want).filter(r => sent[r.id] !== JSON.stringify(r.data) + r.contact_id);
    if (up.length) {
      await sbRest('invites', { method: 'POST', auth: true, prefer: 'resolution=merge-duplicates,return=minimal', body: up.map(r => Object.assign({}, r, { updated_at: new Date().toISOString() })) });
      up.forEach(r => { sent[r.id] = JSON.stringify(r.data) + r.contact_id; });
    }
    // Person entfernt oder Projekt gelöscht → Einladung weg (nur, wenn gerade frisch abgeglichen wurde)
    if (Date.now() - (+localStorageGet('gundi.syncAt') || 0) < 60000) {
      const rows = await sbRest('invites?select=id', { auth: true }) || [];
      const gone = rows.map(r => r.id).filter(id => id.startsWith('sb-') && !want[id]);
      if (gone.length) await sbRest('invites?id=in.(' + gone.map(encodeURIComponent).join(',') + ')', { method: 'DELETE', auth: true, prefer: 'return=minimal' });
      gone.forEach(id => delete sent[id]);
    }
    localStorageSet('gundi.invSent', JSON.stringify(sent));
  } catch (e) { console.warn('Einladungen hochladen', e); }
  finally { _invPushing = false; }
}
Store.on(col => { if (['people', 'projects', 'days', 'tasks', 'contacts', 'locations', '*'].includes(col)) { clearTimeout(_invPushT); _invPushT = setTimeout(invitesPush, 2500); } });
setInterval(() => { if (!document.hidden) invitesPush(); }, 30000);

// Model-Seite: eigene Einladungen abholen
let _invPulling = false;
async function invitesPull() {
  if (_invPulling || !isGast()) return;
  const key = (getProfile() || {}).key; if (!key || key.length < 10) return;
  _invPulling = true;
  try {
    const rows = await sbRest('rpc/model_invites', { method: 'POST', body: { p_key: key } }) || [];
    const ids = new Set(rows.map(r => r.id));
    let changed = false;
    for (const r of rows) {
      const old = Store.get('invites', r.id);
      if (old && JSON.stringify(old.data) === JSON.stringify(r.data)) continue;
      // dieselbe Einladung, die früher per Link kam, ersetzen
      Store.all('invites').filter(i => i.id !== r.id && i.src !== 'sb' && i.data && i.data.pid === r.data.pid).forEach(i => Store.del('invites', i.id, { silent: true }));
      Store.put('invites', { id: r.id, data: r.data, src: 'sb', receivedAt: old ? old.receivedAt : Date.now() }, { silent: true });
      changed = true;
      if (!old) toast(`Neu: ${r.data.project}`);
    }
    Store.all('invites').filter(i => i.src === 'sb' && !ids.has(i.id)).forEach(i => { Store.del('invites', i.id, { silent: true }); changed = true; });
    if (changed) render();
  } catch (e) { console.warn('Einladungen abholen', e); }
  finally { _invPulling = false; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) invitesPull(); });
setInterval(() => { if (!document.hidden) invitesPull(); }, 20000);
setTimeout(invitesPull, 2000);
