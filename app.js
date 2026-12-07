/* Gundi – die App. Bereiche: Start, Projekte (Überblick, Shotliste, Setplan, Drehtag, Packliste, Am Set, Moodboard, Location),
   Referenzen, Equipment, Mehr. Daten liegen im Store (store.js). */
'use strict';

// ======================================================================
// Grundlagen
// ======================================================================
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v, d = 0) => Number(v || 0).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });

const SIZES = ['Detail', 'Groß', 'Nah', 'Halbnah', 'Amerikanisch', 'Halbtotale', 'Totale', 'Weit'];
const MOVES = ['Statisch', 'Schwenk', 'Neigen', 'Fahrt', 'Gimbal', 'Handheld', 'Slider', 'Zoom', 'Drohne'];
const SOUNDS = ['Originalton', 'Musik', 'Sprecher', 'Ohne Ton'];
const STATUS = { idee: 'Idee', planung: 'Planung', dreh: 'Dreh', schnitt: 'Schnitt', fertig: 'Fertig' };
const STATUS_PILL = { idee: '', planung: 'petrol', dreh: 'warm', schnitt: 'warn', fertig: 'ok' };
// Status rechnet sich selbst aus – nur „Fertig“ setzt man von Hand (⋯ → Projekt abschließen)
function projStatus(p) {
  if (!p) return 'planung';
  if (p.status === 'fertig') return 'fertig';
  const shots = shotsOf(p.id), days = daysOf(p.id), t = todayIso();
  if (shots.length && shots.every(s => goodTake(p.id, s.id) || s.status === 'gedreht')) return 'schnitt';
  if (takesOf(p.id).length || days.some(d => d.date && d.date <= t)) return 'dreh';
  if (shots.length || days.length || boardOf(p.id).length) return 'planung';
  return 'idee';
}
const TYPES = { exakt: 'Exakt Clothing', kunde: 'Kundenauftrag', brand: 'Personal Brand', privat: 'Privat' };
const TYPE_COLOR = { exakt: 'var(--tungsten)', kunde: 'var(--petrol)', brand: '#8a7bd8', privat: 'var(--ink-3)' };
const FORMATS = { '9:16': 'Hochformat 9:16', '16:9': 'Querformat 16:9', beides: 'Beides' };
const GEAR_CATS = ['Kamera', 'Objektiv', 'Licht', 'Lichtformer', 'Stativ & Grip', 'Ton', 'Strom & Akkus', 'Sonstiges'];
const SECTIONS = ['Look', 'Location', 'Outfit / Produkt', 'Sonstiges'];
const LIGHT_KINDS = { spot: 'Spot (COB)', softbox: 'Softbox', panel: 'Panel', tube: 'Lichtstab', ring: 'Ringlicht', lantern: 'Laterne', bulb: 'Glühbirne' };
const TABS = [['ueberblick', 'Überblick'], ['shots', 'Shotliste'], ['setplan', 'Setplan'], ['drehtag', 'Drehtag'], ['personen', 'Personen'], ['pack', 'Packliste'], ['checks', 'Checks'], ['set', 'Am Set'], ['board', 'Moodboard'], ['location', 'Location']];

const UI = { dayEdit: null, route: { name: 'start' }, shotFilter: 'alle', shotView: 'liste', boardSection: 'Alle', currentShot: {}, projFilter: 'aktiv', refQuery: '', refTag: '', pick: null };

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2300);
}
const todayIso = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
function fmtDate(iso, long = true) {
  if (!iso) return '';
  const d = new Date(iso + 'T12:00:00');
  if (isNaN(d)) return iso;
  return d.toLocaleDateString('de-DE', long ? { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' } : { day: '2-digit', month: '2-digit' });
}
function daysUntil(iso) { if (!iso) return null; return Math.round((new Date(iso + 'T12:00:00') - new Date(todayIso() + 'T12:00:00')) / 86400000); }
function untilText(n) { return n === 0 ? 'heute' : n === 1 ? 'morgen' : n < 0 ? `vor ${-n} Tag${n === -1 ? '' : 'en'}` : `in ${n} Tagen`; }
function fmtSec(s) { s = Math.round(s || 0); return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} min` : `${s} s`; }
function mapsUrl(q) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q); }
function setPath(o, path, v) { const ks = path.split('.'); let t = o; for (let i = 0; i < ks.length - 1; i++) { const k = ks[i]; if (t[k] == null) t[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; t = t[k]; } t[ks[ks.length - 1]] = v; }
function getPath(o, path) { return path.split('.').reduce((t, k) => t == null ? t : t[k], o); }

// ---------- Daten-Abfragen ----------
const projects = () => Store.all('projects');
const project = id => Store.get('projects', id);
const shotsOf = pid => Store.where('shots', 'pid', pid).sort((a, b) => (a.n ?? 0) - (b.n ?? 0));
const daysOf = pid => Store.where('days', 'pid', pid).sort((a, b) => String(a.date).localeCompare(String(b.date)));
const packOf = pid => Store.where('pack', 'pid', pid).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
const takesOf = pid => Store.where('takes', 'pid', pid).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
const boardOf = pid => Store.where('board', 'pid', pid).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
const peopleOf = pid => Store.where('people', 'pid', pid).sort((a, b) => ROLES_ORDER(a) - ROLES_ORDER(b) || String(a.name).localeCompare(String(b.name)));
const ROLES_ORDER = x => ['Model / Darsteller', 'Crew', 'Kunde', 'Location', 'Sonstiges'].indexOf(x.role || 'Sonstiges');
const setplanOf = pid => (Store.get('setplans', pid) || {}).data || null;
const goodTake = (pid, sid) => takesOf(pid).some(t => t.shotId === sid && t.ok === true);
function projDate(p) { const d = daysOf(p.id)[0]; return (d && d.date) || p.date || ''; }
function nextShoot() {
  const t = todayIso();
  const cands = [];
  for (const p of projects()) {
    if (p.status === 'fertig') continue;
    const ds = daysOf(p.id).filter(d => d.date >= t);
    if (ds.length) cands.push({ p, day: ds[0], date: ds[0].date });
    else if (p.date && p.date >= t) cands.push({ p, day: null, date: p.date });
  }
  return cands.sort((a, b) => a.date.localeCompare(b.date))[0] || null;
}

// ======================================================================
// Fenster (Sheets)
// ======================================================================
function openSheet(title, body, foot = '') {
  const root = $('#sheet-root');
  root.innerHTML = `<div class="sheet-bg"><div class="sheet" role="dialog" aria-modal="true" aria-label="${h(title)}"><header><h2>${h(title)}</h2><button class="icon-btn" data-close aria-label="Schließen">✕</button></header><div class="sb">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</div></div>`;
  const bg = root.firstElementChild;
  bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-close]')) closeSheet(); });
  const f = bg.querySelector('input:not([type=file]), textarea, select'); if (f && matchMedia('(hover: hover)').matches) setTimeout(() => f.focus(), 30);
  return bg;
}
// Telefonnummer → internationale Ziffern für wa.me (0179… → 49179…)
function waNum(v) { let n = String(v || '').replace(/[^\d+]/g, ''); if (n.startsWith('00')) n = n.slice(2); else if (n.startsWith('0')) n = '49' + n.slice(1); return n.replace('+', ''); }
// Eigene Nummer für Rückmeldungen – wird bei Bedarf einmal abgefragt
function ensureOwnerPhone() {
  return new Promise(res => {
    const cur = localStorageGet('gundi.ownerPhone'); if (cur && waNum(cur).length >= 10) { res(waNum(cur)); return; }
    const s = openSheet('Deine Handynummer', `<p class="muted" style="margin:0">Damit die Steckbriefe direkt im WhatsApp-Chat mit dir landen. Einmal eintragen, steht dann unter Mehr.</p>${fld('Handynummer', `<input class="inp mono" id="op-in" inputmode="tel" placeholder="0179 …">`)}`, `<button class="btn" data-close>Ohne Nummer</button><button class="btn primary" id="op-ok">Speichern</button>`);
    s.querySelector('#op-ok').onclick = () => { const v = s.querySelector('#op-in').value.trim(); if (waNum(v).length < 10) { toast('Bitte die ganze Nummer eintragen'); return; } localStorageSet('gundi.ownerPhone', v); closeSheet(); res(waNum(v)); };
    s.addEventListener('click', e => { if (e.target.closest('[data-close]')) res(''); });
  });
}
function closeSheet() { $('#sheet-root').innerHTML = ''; UI.pick = null; }
// Solange ein Fenster oder Overlay offen ist, scrollt die Seite dahinter nicht mit (Menü, Shot, Begrüßung, Tutorial, Setplan-Vollbild)
function overlayOpen() { return !!($('#sheet-root') && $('#sheet-root').innerHTML) || !!document.querySelector('.chef-hello, .onb, .coach') || document.body.classList.contains('sp-full'); }
function syncScrollLock() { const on = overlayOpen(); document.documentElement.classList.toggle('no-scroll', on); document.body.classList.toggle('no-scroll', on); }
new MutationObserver(syncScrollLock).observe(document.body, { childList: true, attributes: true, attributeFilter: ['class'] });
document.addEventListener('DOMContentLoaded', () => { const sr = $('#sheet-root'); if (sr) new MutationObserver(syncScrollLock).observe(sr, { childList: true }); });
// iPhone: Wischen auf dem abgedunkelten Hintergrund oder an nicht scrollbaren Stellen nicht an die Seite weitergeben
function canScroll(el) { for (; el && el !== document.body; el = el.parentElement) { const cs = getComputedStyle(el); if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1) return true; } return false; }
document.addEventListener('touchmove', e => { if (overlayOpen() && !document.body.classList.contains('sp-full') && !canScroll(e.target)) e.preventDefault(); }, { passive: false });
function confirmSheet(text, okLabel = 'Löschen') {
  return new Promise(res => {
    const s = openSheet('Sicher?', `<p style="margin:0">${h(text)}</p>`, `<button class="btn" data-close>Abbrechen</button><button class="btn danger" id="cf-ok">${h(okLabel)}</button>`);
    s.querySelector('#cf-ok').onclick = () => { closeSheet(); res(true); };
    s.addEventListener('click', e => { if (e.target === s || e.target.closest('[data-close]')) res(false); });
  });
}
const sel = (name, val, opts, attrs = '') => `<select class="inp" name="${name}" ${attrs}>${opts.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${h(v)}" ${String(v) === String(val ?? '') ? 'selected' : ''}>${h(l)}</option>`; }).join('')}</select>`;
const fld = (label, inner) => `<label class="field"><span>${label}</span>${inner}</label>`;
function formData(root) { const o = {}; root.querySelectorAll('[name]').forEach(el => { if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; return; } o[el.name] = el.type === 'number' ? (el.value === '' ? null : parseFloat(el.value)) : el.type === 'checkbox' ? el.checked : el.value.trim(); }); return o; }

// Bilder nachladen (aus dem Gerätespeicher)
async function hydrate(root = document) {
  for (const el of root.querySelectorAll('[data-blob]')) {
    const u = await Store.blobUrl(el.dataset.blob);
    if (!u) continue;
    if (el.tagName === 'IMG') el.src = u; else { el.style.backgroundImage = `url("${u}")`; el.textContent = ''; }
  }
}

// Datei auswählen → verkleinert speichern → Callback mit Bild-IDs
function pickImages(multiple, cb) {
  const inp = $('#file-pick');
  inp.multiple = multiple;
  inp.onchange = async () => {
    const files = [...inp.files]; inp.value = '';
    if (!files.length) return;
    const ids = [];
    for (const f of files) ids.push(await Store.putBlob(await shrinkImage(f)));
    cb(ids);
  };
  inp.click();
}

// ======================================================================
// Navigation – Struktur nach Phasen eines Drehs
// ======================================================================
const PROJ_NAV = [
  { k: 'plan', label: 'Planen', icon: 'pencil', tabs: [['ueberblick', 'Überblick'], ['board', 'Moodboard'], ['shots', 'Shots'], ['setplan', 'Setplan'], ['location', 'Location']] },
  { k: 'orga', label: 'Organisieren', icon: 'list', tabs: [['drehtag', 'Dispo'], ['personen', 'Personen'], ['aufgaben', 'Aufgaben'], ['pack', 'Packliste'], ['checks', 'Checks']] },
  { k: 'dreh', label: 'Drehen', icon: 'rec', tabs: [['set', 'Dreh-Modus']] },
  { k: 'post', label: 'Danach', icon: 'check', tabs: [['post', 'Schnitt & Lieferung'], ['publish', 'Veröffentlichen'], ['backup', 'Sicherung & Bilanz']] },
];
const phaseOf = tab => PROJ_NAV.find(g => g.tabs.some(t => t[0] === tab)) || PROJ_NAV[0];
UI.lastTab = UI.lastTab || {};

function parseRoute() {
  const p = (location.hash || '#start').slice(1).split('/');
  if (p[0] === 'p' && p[1]) return { name: 'project', id: p[1], tab: p[2] || 'ueberblick' };
  if (p[0] === 'lib') return { name: 'lib', sub: ['ideen', 'kontakte', 'orte', 'refs', 'musik', 'gear'].includes(p[1]) ? p[1] : 'ideen' };
  if (p[0] === 'einladung' && p[1]) return { name: 'invite', id: p[1] };
  if (p[0] === 'refs') return { name: 'lib', sub: 'refs' };
  if (p[0] === 'gear') return { name: 'lib', sub: 'gear' };
  return { name: ['start', 'projekte', 'mehr', 'dreh', 'hilfe', 'zugang', 'auswertung'].includes(p[0]) ? p[0] : 'start' };
}
function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

const NAV = [['start', 'home', 'Start'], ['projekte', 'grid', 'Projekte'], ['dreh', 'rec', 'Dreh'], ['lib', 'library', 'Bibliothek'], ['mehr', 'more', 'Mehr']];
// Welcher Dreh ist „jetzt“? Heute zuerst, sonst der nächste.
function drehTarget() {
  const t = todayIso();
  for (const p of projects()) if (daysOf(p.id).some(d => d.date === t)) return { p, today: true };
  const nx = nextShoot();
  return nx ? { p: nx.p, today: false } : null;
}
function projCounts(p) {
  return {
    shots: shotsOf(p.id).length, board: boardOf(p.id).filter(b => b.section !== 'Location').length,
    drehtag: daysOf(p.id).length, personen: peopleOf(p.id).length, pack: packOf(p.id).filter(i => !i.done).length,
    checks: checksOf(p.id).filter(c => !c.done && c.phase !== 'nach').length, aufgaben: tasksOf(p.id).filter(t => !t.done).length, post: delivsOf(p.id).filter(d => d.status !== 'geliefert').length, publish: postsOf(p.id).filter(x => x.status !== 'online' || needsNumbers(x)).length,
  };
}
function renderNav() {
  const r = UI.route;
  const cur = r.name === 'project' ? 'projekte' : r.name;
  const dt = drehTarget();
  let side = NAV.filter(n => n[0] !== 'dreh').map(([k, i, l]) => `<a class="nav-link ${cur === k ? 'on' : ''}" href="#${k}"><i>${ic(i)}</i>${l}</a>`).join('');
  const miss = postsAll().filter(needsNumbers).length;
  side = side.replace('<a class="nav-link ' + (cur === 'mehr' ? 'on' : '') + '" href="#mehr">', `<a class="nav-link ${cur === 'auswertung' ? 'on' : ''}" href="#auswertung"><i>${ic('chart')}</i>Auswertung${miss ? `<span class="badge">${miss}</span>` : ''}</a><a class="nav-link ${cur === 'mehr' ? 'on' : ''}" href="#mehr">`);
  if (dt && dt.today) side = `<a class="nav-link" href="#dreh" style="color:var(--tungsten);font-weight:700"><i>${ic('rec')}</i>Heute ist Dreh<span class="badge">live</span></a>` + side;
  if (r.name === 'project' && project(r.id)) {
    const p = project(r.id), c = projCounts(p);
    side += `<div class="side-project"><div class="pname">${h(p.name)}</div><div class="faint">${projDate(p) ? fmtDate(projDate(p)) : 'Kein Termin'}</div></div>` +
      projNav(p).map(g => `<div class="side-group ph-${g.k}"><div>${ic(g.icon)} ${g.label}</div>${g.tabs.map(([k, l]) => `<a class="side-tab ${r.tab === k ? 'on' : ''} ${k === 'set' ? 'dreh' : ''}" href="#p/${p.id}/${k}"><span>${l}</span>${c[k] ? `<span class="cnt">${c[k]}</span>` : ''}</a>`).join('')}</div>`).join('');
  } else {
    const act = projects().filter(p => p.status !== 'fertig').sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 10);
    side += `<div class="side-label">Aktive Projekte <a href="#" data-act="new-project">+ Neu</a></div>` +
      (act.length ? act.map(p => `<a class="side-proj" href="#p/${p.id}/${UI.lastTab[p.id] || 'ueberblick'}"><span class="dot" style="background:${TYPE_COLOR[p.type] || 'var(--ink-3)'}"></span><span>${h(p.name)}</span></a>`).join('') : `<div class="faint" style="padding:4px 11px">Noch keine</div>`);
  }
  $('#side').innerHTML = side;
  $('#tabbar').innerHTML = NAV.map(([k, i, l]) => `<a class="${cur === k ? 'on' : ''} ${k === 'dreh' ? 'dreh' : ''}" href="#${k}"><i>${ic(i)}</i>${k === 'dreh' && dt && dt.today ? 'Heute' : l}</a>`).join('');
  let c = '';
  if (r.name === 'project') { const p = project(r.id); c = `<a href="#projekte">Projekte</a><span class="sep">›</span><b>${h(p ? p.name : '')}</b>`; }
  else if (r.name === 'lib') c = `<b>Bibliothek</b>`;
  else if (r.name === 'invite') c = `<b>Einladung</b>`;
  else if (r.name === 'hilfe') c = `<b>Hilfe</b>`;
  else if (r.name === 'zugang') c = `<b>Zugänge</b>`;
  else if (r.name === 'auswertung') c = `<b>Auswertung</b>`;
  else c = `<b>${h((NAV.find(n => n[0] === r.name) || [])[2] || '')}</b>`;
  $('#crumbs').innerHTML = c;
}

function render() {
  if (shouldShowInstall()) {
    document.body.classList.add('locked'); $('#side').innerHTML = ''; $('#tabbar').innerHTML = ''; $('#crumbs').innerHTML = '';
    $('#view').innerHTML = `<div class="wrap narrow">${viewInstall()}</div>`; return;
  }
  if (location.hash.startsWith('#teil=')) { handleInvite(location.hash.slice(6)); return; }
  if (localStorageGet('gundi.pendingTeil')) { handleInvite(localStorageGet('gundi.pendingTeil')); return; }
  if (location.hash.startsWith('#paket=')) {
    if (getMode() === 'team') { localStorageSet('gundi.pendingPaket', ''); handlePaket(location.hash.slice(7)); return; }
    if (getMode() === 'none') { localStorageSet('gundi.pendingPaket', location.hash.slice(7)); setTimeout(() => toast('Erst Code eingeben – das Paket wird danach übernommen'), 400); }
    else toast('Pakete können nur Chef und Mitarbeiter übernehmen');
    location.replace('#start'); return;
  }
  document.body.classList.toggle('locked', getMode() === 'none' || needsProfile());
  document.body.classList.toggle('is-chef', isChef() && !isPreview());
  if (getMode() === 'none') {
    closeSheet(); document.querySelectorAll('.coach, .onb').forEach(x => x.remove());
    $('#side').innerHTML = ''; $('#tabbar').innerHTML = ''; $('#crumbs').innerHTML = '';
    $('#view').innerHTML = `<div class="wrap narrow">${viewLocked()}</div>`; setTimeout(tryPrefillUnlock, 150); return;
  }
  const r = parseRoute();
  const prev = UI.route;
  UI.route = r;
  if (r.name === 'dreh') {
    const t = drehTarget();
    if (t) { location.replace(`#p/${t.p.id}/set`); return; }
  }
  if (isGast()) {
    if (needsProfile()) { $('#side').innerHTML = ''; $('#tabbar').innerHTML = ''; $('#crumbs').innerHTML = ''; $('#view').innerHTML = `<div class="wrap narrow">${viewProfileForm(false)}</div>`; return; }
    if (!['start', 'invite', 'hilfe'].includes(r.name)) { location.replace('#start'); return; }
    renderGastNav();
    const v = $('#view');
    v.innerHTML = `<div class="wrap narrow">${r.name === 'invite' ? viewInvite(r.id) : r.name === 'hilfe' ? viewHelp() : viewGastHome()}</div>`;
    if (r.name === 'invite') inviteManifest(r.id);
    hydrate(v); if (prev.name !== r.name || prev.id !== r.id) window.scrollTo(0, 0);
    return;
  }
  $('#tabbar').classList.remove('two');
  if (r.name === 'project') UI.lastTab[r.id] = r.tab;
  renderNav();
  const v = $('#view');
  // Setplan nicht neu laden, solange man darin arbeitet
  if (r.name === 'project' && r.tab === 'setplan' && prev.name === 'project' && prev.id === r.id && prev.tab === 'setplan' && $('#sp-frame')) return;
  if (r.name === 'project') {
    const p = project(r.id);
    v.innerHTML = p ? viewProject(p, r.tab) : `<div class="wrap"><div class="empty"><h3>Projekt nicht gefunden</h3><a class="btn" href="#projekte">Zu den Projekten</a></div></div>`;
  } else {
    const html = r.name === 'start' ? viewStart() : r.name === 'projekte' ? viewProjects() : r.name === 'lib' ? viewLib(r.sub) : r.name === 'mehr' ? viewMore() : r.name === 'invite' ? viewInvite(r.id) : r.name === 'hilfe' ? viewHelp() : r.name === 'zugang' ? viewAccess() : r.name === 'auswertung' ? viewInsights() : viewNoShoot();
    v.innerHTML = `<div class="wrap ${['mehr', 'hilfe', 'invite'].includes(r.name) ? 'narrow' : ''}">${html}</div>`;
  }
  hydrate(v);
  if (r.name === 'project' && project(r.id)) sbHydrate(v, project(r.id));
  if (prev.name !== r.name || prev.id !== r.id || prev.tab !== r.tab) { window.scrollTo(0, 0); maybeSectionTour(r); }
  if (r.name !== 'project') delete document.body.dataset.phase;
  document.body.classList.toggle('sp-tab', r.name === 'project' && r.tab === 'setplan');
  if (!(r.name === 'project' && r.tab === 'setplan')) document.body.classList.remove('sp-full');
  if (r.name === 'project' && r.tab === 'setplan') { if (innerWidth <= 760) document.body.classList.add('sp-full'); requestAnimationFrame(fitSetplan); }
}
// Handy: Setplan genau bis über die untere Leiste ziehen (sonst verschwinden Knöpfe dahinter)
function fitSetplan() {
  const w = document.querySelector('.sp-wrap'); if (!w) return;
  if (innerWidth > 760) { w.style.height = ''; return; }
  const tab = document.querySelector('#tabbar'), th = tab ? tab.getBoundingClientRect().height : 0;
  w.style.height = Math.max(380, Math.round(innerHeight - (w.getBoundingClientRect().top + scrollY) - th - 6)) + 'px';
}
addEventListener('resize', () => requestAnimationFrame(fitSetplan));
function viewNoShoot() {
  return `<div class="page-head"><h1>Dreh</h1></div><div class="empty"><h3>Kein Dreh geplant</h3><p>Sobald ein Projekt einen Drehtag hat, öffnet dieser Knopf direkt den Dreh-Modus: Zeitplan, Shots, Takes, Notfall.</p><a class="btn primary" href="#projekte">Zu den Projekten</a></div>`;
}

// ======================================================================
// START
// ======================================================================
function isStandalone() { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }
function agendaItems(daysAhead = 30) {
  const t = todayIso(), end = new Date(Date.now() + daysAhead * 864e5).toISOString().slice(0, 10);
  const out = [];
  for (const p of projects()) {
    for (const d of daysOf(p.id)) if (d.date && d.date >= t && d.date <= end) out.push({ date: d.date, kind: 'dreh', title: p.name, sub: `Dreh${d.call ? ' · ' + d.call + ' Uhr' : ''}${d.place ? ' · ' + d.place : ''}`, href: `#p/${p.id}/drehtag`, p });
    for (const x of delivsOf(p.id)) if (x.due && x.status !== 'geliefert' && x.due >= t && x.due <= end) out.push({ date: x.due, kind: 'due', title: x.title || 'Video', sub: `Abgabe · ${p.name}`, href: `#p/${p.id}/post`, p });
    for (const x of postsOf(p.id)) if (x.date && x.status !== 'online' && x.date >= t && x.date <= end) out.push({ date: x.date, kind: 'post', title: x.hook || 'Post', sub: `${x.platform || 'Post'}${x.time ? ' · ' + x.time : ''} · ${p.name}`, href: `#p/${p.id}/publish`, p });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
function calendar(items) {
  const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + (UI.calMonth || 0));
  const y = base.getFullYear(), m = base.getMonth();
  const first = new Date(y, m, 1), startDow = (first.getDay() + 6) % 7;
  const start = new Date(y, m, 1 - startDow);
  const byDate = {};
  items.forEach(i => (byDate[i.date] = byDate[i.date] || []).push(i));
  const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  let rows = '';
  for (let w = 0; w < 6; w++) {
    let tds = '';
    for (let i = 0; i < 7; i++) {
      const d = new Date(start); d.setDate(start.getDate() + w * 7 + i);
      const k = iso(d), ev = byDate[k] || [];
      const cls = ['day', d.getMonth() !== m ? 'out' : '', k === todayIso() ? 'today' : '', ev.length ? 'has' : ''].join(' ');
      const marks = ev.length ? `<span class="marks">${ev.slice(0, 3).map(e => `<i class="${e.kind === 'due' ? 'due' : e.kind === 'post' ? 'post' : ''}"></i>`).join('')}</span>` : '';
      tds += `<td>${ev.length ? `<a class="${cls}" href="${ev[0].href}" title="${h(ev.map(e => e.title + ' – ' + e.sub).join('\n'))}">${d.getDate()}${marks}</a>` : `<span class="${cls}">${d.getDate()}</span>`}</td>`;
    }
    rows += `<tr>${tds}</tr>`;
    const nd = new Date(start); nd.setDate(start.getDate() + (w + 1) * 7);
    if (nd.getMonth() !== m && w >= 3) break;
  }
  return `<div class="row" style="margin-bottom:8px"><h2 style="flex:1">${first.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</h2><button class="icon-btn" data-act="cal" data-v="-1" aria-label="Vormonat">‹</button><button class="icon-btn" data-act="cal" data-v="0" aria-label="Heute">•</button><button class="icon-btn" data-act="cal" data-v="1" aria-label="Nächster Monat">›</button></div>
    <table class="cal"><thead><tr>${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>
    <div class="row faint" style="margin-top:8px;gap:14px"><span><span class="dot" style="background:var(--tungsten)"></span> Dreh</span><span><span class="dot" style="background:var(--ok)"></span> Abgabe</span><span><span class="dot" style="background:#8a7bd8"></span> Post</span></div>`;
}
function viewStart() {
  const ps = projects();
  const hr = new Date().getHours();
  const greet = hr < 11 ? 'Guten Morgen' : hr < 18 ? 'Hallo' : 'Guten Abend';
  let html = `<div class="page-head"><div><div class="eyebrow">${fmtDate(todayIso())}${isChef() ? ' · <span class="chef-tag">Chef</span>' : getRole() === 'team' ? ' · <span class="chef-tag">Team</span>' : ''}</div><h1>${greet}${myName() ? ', ' + h(myName()) : ''}</h1></div><button class="btn primary" data-act="new-project">+ Neues Projekt</button></div>`;
  html += invitesCard();
  if (!ps.length) {
    html += `<div class="empty"><h3>Leg dein erstes Projekt an</h3><p>Ein Projekt ist ein Dreh – von der Idee über Shotliste, Setplan und Dispo bis zum fertigen Video.</p>
      <div class="row" style="justify-content:center"><button class="btn primary" data-act="new-project">Projekt anlegen</button><button class="btn" data-act="demo">Beispiel ansehen</button></div></div>`;
    return html + installCard();
  }
  const nx = nextShoot();
  let left = '';
  if (nx) {
    const n = daysUntil(nx.date);
    const shots = shotsOf(nx.p.id), open = shots.filter(s => !goodTake(nx.p.id, s.id)).length;
    const pack = packOf(nx.p.id), packed = pack.filter(i => i.done).length;
    const checks = checksOf(nx.p.id).filter(c => c.phase === 'vor'), checked = checks.filter(c => c.done).length;
    left += `<a class="hero" href="#p/${nx.p.id}/${n === 0 ? 'set' : 'drehtag'}">
      <div class="count">${n === 0 ? 'Heute' : n === 1 ? 'Morgen' : n}<small>${n > 1 ? 'Tage bis zum Dreh' : 'ist Dreh'}</small></div>
      <div><div class="t">${h(nx.p.name)}</div><div class="s">${fmtDate(nx.date)}${nx.day && nx.day.call ? ' · Treffpunkt ' + h(nx.day.call) : ''}${nx.day && nx.day.place ? ' · ' + h(nx.day.place) : ''}</div></div>
      <div class="go">${n === 0 ? 'Dreh-Modus ›' : 'Zur Dispo ›'}</div>${(() => { const st = phaseState(nx.p); const all = [...Object.values(st.plan), ...Object.values(st.orga)]; const pct = Math.round(all.filter(Boolean).length / all.length * 100); return `<div class="hero-prep"><span>Vorbereitung ${pct} %</span><div class="hp-bar"><i style="width:${pct}%"></i></div></div>`; })()}</a>
      <div class="tiles three" style="margin-top:12px">
        ${[['shots', 'Shots offen', open, shots.length, 'pencil', 'plan'], ['pack', 'Eingepackt', packed, pack.length, 'box', 'orga'], ['checks', 'Checks', checked, checks.length, 'check', 'orga']].map(([t, k, n, all, icn, phk]) => `<a class="tile ph-${phk} ${all && (t === 'shots' ? n === 0 : n === all) ? 'ok' : ''}" href="#p/${nx.p.id}/${t}"><span class="tile-ic">${ic(icn)}</span><div class="k">${k}</div><div class="v">${all ? `${n}<span class="faint"> / ${all}</span>` : '<span class="faint" style="font-size:15px">noch leer</span>'}</div></a>`).join('')}
      </div>`;
  }
  const ag = agendaItems(30);
  left += `<div class="card" style="margin-top:18px"><div class="sec-head"><h2>Demnächst</h2><span class="faint">30 Tage</span></div>
    ${ag.length ? `<div class="agenda">${ag.slice(0, 8).map(i => { const d = new Date(i.date + 'T12:00:00'); return `<a href="${i.href}"><div class="d"><b>${d.getDate()}</b><small>${d.toLocaleDateString('de-DE', { weekday: 'short' })}</small></div><div class="w"><b>${h(i.title)}</b><span class="faint">${h(i.sub)}</span></div><span class="pill ${i.kind === 'due' ? 'ok' : i.kind === 'post' ? 'petrol' : 'warm'}">${untilText(daysUntil(i.date))}</span></a>`; }).join('')}</div>`
      : '<p class="faint">Keine Drehs und Abgaben in den nächsten 30 Tagen.</p>'}</div>`;
  const lb = +(localStorageGet('gundi.lastBackup') || 0), lbDays = lb ? Math.floor((Date.now() - lb) / 864e5) : null;
  if (canManage() && (lbDays == null || lbDays >= 7)) left += `<a class="card" href="#mehr" style="display:flex;gap:12px;align-items:center;margin-top:18px;text-decoration:none;color:inherit"><b style="font-size:22px">⤓</b><span style="flex:1"><b>Sicherung machen</b><br><span class="faint">${lbDays == null ? 'Noch nie gesichert' : `Letzte vor ${lbDays} Tagen`} – bis zum Sync liegen deine Daten nur auf diesem Gerät</span></span><span>›</span></a>`;
  const missN = postsAll().filter(needsNumbers);
  if (missN.length) left += `<a class="card" href="#auswertung" style="display:flex;gap:12px;align-items:center;margin-top:18px;text-decoration:none;color:inherit;border-color:var(--bad)"><b style="font-family:var(--mono);font-size:24px;color:var(--bad)">${missN.length}</b><span style="flex:1"><b>Zahlen eintragen</b><br><span class="faint">Posts sind 2+ Tage online – Aufrufe nachtragen</span></span><span>›</span></a>`;
  const mine = myOpenTasks();
  if (mine.length) left += `<div class="card" style="margin-top:18px"><div class="sec-head"><h2>Deine Aufgaben</h2><span class="faint">${mine.length} offen</span></div><div class="agenda">${mine.slice(0, 6).map(t => `<a href="#p/${t.p.id}/aufgaben"><div class="d">${t.due ? `<b>${new Date(t.due + 'T12:00:00').getDate()}</b><small>${new Date(t.due + 'T12:00:00').toLocaleDateString('de-DE', { month: 'short' })}</small>` : '<b>○</b>'}</div><div class="w"><b>${h(t.text)}</b><span class="faint">${h(t.p.name)}</span></div>${t.due ? `<span class="pill ${daysUntil(t.due) < 0 ? 'bad' : ''}">${untilText(daysUntil(t.due))}</span>` : ''}</a>`).join('')}</div></div>`;
  left += `<form class="card row" data-fxform="idea-add" style="margin-top:18px"><input class="inp" name="text" placeholder="Idee schnell festhalten …" style="flex:1;min-width:180px"><input type="hidden" name="url" value=""><button class="btn">+ Idee</button></form>`;
  const recent = ps.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 4);
  const right = `<div class="card">${calendar(agendaItems(400))}</div>
    <div class="card" style="margin-top:18px"><div class="sec-head"><h2>Zuletzt bearbeitet</h2><a class="btn small ghost" href="#projekte">Alle</a></div>
      <div class="stack" style="gap:6px">${recent.map(p => `<a class="side-proj" style="padding:9px 6px" href="#p/${p.id}/${UI.lastTab[p.id] || 'ueberblick'}"><span class="dot" style="background:${TYPE_COLOR[p.type]}"></span><span>${h(p.name)}</span></a>`).join('')}</div></div>`;
  return html + `<div class="split"><div>${left}</div><div>${right}</div></div>` + installCard();
}
function installCard() {
  if (isStandalone()) return '';
  return `<div class="card flat" style="margin-top:24px"><h3>EXAKT Planer als App aufs Handy und in den Dock</h3>
    <p class="muted" style="margin-top:6px"><b>iPhone:</b> in Safari öffnen → Teilen-Symbol → „Zum Home-Bildschirm“ → „Als Web-App öffnen“ an.<br><b>Mac:</b> in Safari öffnen → Menü „Ablage“ → „Zum Dock hinzufügen“.</p></div>`;
}

// ======================================================================
// PROJEKTE
// ======================================================================
function projCard(p) {
  const shots = shotsOf(p.id), d = projDate(p);
  const done = shots.filter(s => goodTake(p.id, s.id)).length;
  const n = d ? daysUntil(d) : null;
  return `<a class="proj-card" href="#p/${p.id}/${UI.lastTab[p.id] || 'ueberblick'}">
    <div class="row" style="gap:6px"><span class="faint">${artLabel(p)} · ${h(FORMATS[p.format] || '')}</span><span class="spacer"></span><span class="pill ${STATUS_PILL[projStatus(p)] || ''}">${h(STATUS[projStatus(p)])}</span></div>
    <div class="name">${h(p.name)}</div>
    <div class="meta">${d ? `<span>${fmtDate(d)}</span>${n != null && n >= 0 && n <= 14 ? `<span class="pill warm">${untilText(n)}</span>` : ''}` : '<span>Kein Termin</span>'}<span class="spacer"></span><span class="mono">${done}/${shots.length} ${W(p).shots}</span></div>
    ${shots.length ? `<div class="bar"><span style="width:${done / shots.length * 100}%"></span></div>` : ''}</a>`;
}
function viewProjects() {
  const f = UI.projFilter;
  let ps = projects();
  ps = f === 'fertig' ? ps.filter(p => p.status === 'fertig') : ps.filter(p => p.status !== 'fertig');
  ps.sort((a, b) => (projDate(a) || '9999').localeCompare(projDate(b) || '9999'));
  const chips = [['aktiv', 'Aktiv'], ['fertig', 'Fertig']];
  return `<div class="page-head"><h1>Projekte</h1><button class="btn primary" data-act="new-project">+ Neues Projekt</button></div>
    <div class="chips" style="margin-bottom:18px">${chips.map(([k, l]) => `<button class="chip ${f === k ? 'on' : ''}" data-act="proj-filter" data-v="${k}">${l}</button>`).join('')}</div>
    ${ps.length ? `<div class="proj-grid">${ps.map(projCard).join('')}</div>` : `<div class="empty"><h3>Keine Projekte in dieser Ansicht</h3><button class="btn primary" data-act="new-project">Projekt anlegen</button></div>`}`;
}
function projFinish(p) {
  if (!p) return;
  if (p.status === 'fertig') { p.status = 'planung'; Store.put('projects', p); toast('Wieder offen'); return; }
  p.status = 'fertig'; Store.put('projects', p); toast('Abgeschlossen ✓ – unter Projekte → Fertig'); go('#projekte');
}
function newProjectSheet() {
  let art = '';
  const s = openSheet('Neues Projekt', `
    <div class="field"><span>Was wird gemacht?</span>${artPick('')}</div>
    ${fld('Name', `<input class="inp" name="name" placeholder="z.B. Januar-Drop, Hoodie-Shooting">`)}
    <div class="form-grid">${fld('Termin', `<input class="inp" type="date" name="date">`)}${fld('Format', sel('format', '9:16', Object.entries(FORMATS)))}</div>
    ${stammortField()}
    <label class="row" style="gap:10px"><input type="checkbox" name="tpl" class="chk" checked>Grundcheck-Liste gleich anlegen</label>`,
    `<button class="btn" data-close>Abbrechen</button><button class="btn primary" id="np-ok">Anlegen</button>`);
  wireArtPick(s, a => art = a);
  s.querySelector('#np-ok').onclick = () => {
    const d = formData(s);
    if (!art) { s.querySelector('.art-pick').classList.add('need'); toast('Erst wählen: Video, Fotos oder Beides'); return; }
    if (!d.name) { s.querySelector('[name=name]').focus(); toast('Gib dem Projekt einen Namen'); return; }
    const p = Store.put('projects', { name: d.name, type: 'exakt', art, date: d.date, format: d.format, status: 'planung', idea: '', notes: '', loc: {} }, { silent: true });
    if (d.date) Store.put('days', { pid: p.id, date: d.date, call: '', wrap: '', place: '', address: '', schedule: [], contacts: [], notes: '' }, { silent: true });
    if (d.tpl && typeof CHECK_TEMPLATES !== 'undefined') { let i = 0; for (const [ph, list] of Object.entries(checkItemsFor(art, CHECK_TEMPLATES.grund.items))) for (const text of list) Store.put('checks', { pid: p.id, phase: ph, text, done: false, n: i++ }, { silent: true }); }
    const lid = (s.querySelector('[name=_loc]:checked') || {}).value || (s.querySelector('[name=_loc2]') || {}).value;
    if (lid) applyLocation(p.id, lid);
    Store.emit('*'); closeSheet(); go(`#p/${p.id}/ueberblick`);
  };
}

function viewProject(p, tab) {
  const ph = projNav(p).find(g => g.tabs.some(t => t[0] === tab)) || projNav(p)[0];
  const c = projCounts(p);
  const head = `<div class="proj-head"><div class="t"><div class="eyebrow"><button class="art-chip" data-act="art-change" data-pid="${p.id}">${artLabel(p)}</button> ${projDate(p) ? fmtDate(projDate(p)) : 'Noch kein Termin'}${p.format ? ' · ' + h(FORMATS[p.format] || '') : ''}</div><h1>${h(p.name)}</h1></div>
    <div class="row" style="gap:6px;flex:none">${infoBtn(tab)}<button class="icon-btn" data-act="proj-menu" data-id="${p.id}" aria-label="Projekt umbenennen, duplizieren oder löschen">${ic('more')}</button></div></div>
    <nav class="phase-switch">${projNav(p).map(g => { const t = g.tabs.some(x => x[0] === (UI.lastTab['ph_' + p.id + g.k])) ? UI.lastTab['ph_' + p.id + g.k] : g.tabs[0][0]; return `<a class="ph-${g.k} ${g.k === ph.k ? 'on' : ''} ${g.k === 'dreh' ? 'dreh' : ''}" href="#p/${p.id}/${t}"><i>${ic(g.icon)}</i>${g.label}</a>`; }).join('')}</nav>
    ${ph.tabs.length > 1 ? `<nav class="sub-chips">${ph.tabs.map(([k, l]) => `<a class="chip ${tab === k ? 'on' : ''}" href="#p/${p.id}/${k}">${l}${c[k] ? ` <span class="mono" style="opacity:.6">${c[k]}</span>` : ''}</a>`).join('')}</nav>` : ''}`;
  UI.lastTab['ph_' + p.id + ph.k] = tab;
  const body = {
    ueberblick: tabOverview, shots: tabShots, setplan: tabSetplan, drehtag: tabDays, personen: tabPeople, checks: tabChecks, pack: tabPack,
    set: tabSet, board: tabBoard, location: tabLocation, post: tabPost, backup: tabBackup, aufgaben: tabTasks, publish: tabPublish,
  }[tab] || tabOverview;
  document.body.dataset.phase = ph.k;
  if (tab === 'setplan') return head + body(p);
  const intro = tipFor(p, tab) ? `<div class="sec-intro"><i>${ic(ph.icon)}</i><span>${tipFor(p, tab)}</span></div>` : '';
  return head + `<div class="proj-body">${intro}${body(p)}</div>`;
}

// ---------- Überblick ----------
function nextSteps(p) {
  const s = [], L = (t, href, why, act) => s.push({ t, href, why, act });
  const shots = shotsOf(p.id), days = daysOf(p.id), ppl = peopleOf(p.id), pack = packOf(p.id), d0 = days[0];
  if (!p.idea) L('Idee und Ziel aufschreiben', `#p/${p.id}/ueberblick`, 'Tippen – das Feld öffnet sich', 'open-idea');
  if (!boardOf(p.id).some(c => c.section !== 'Location')) L('Moodboard füllen', `#p/${p.id}/board`, 'Look, Referenzen, Farben sammeln');
  if (!shots.length) L(W(p).list + ' anlegen', `#p/${p.id}/shots`, { foto: 'Welche Bilder brauchst du?', beides: 'Welche Videos und Bilder braucht ihr?' }[artOf(p)] || 'Welche Einstellungen braucht das Video?');
  if (!days.length) L('Drehtag anlegen', `#p/${p.id}/drehtag`, 'Datum, Treffpunkt, Ablauf');
  else if (d0 && !d0.address) L('Adresse in die Dispo', `#p/${p.id}/drehtag`, 'Für Route, Wetter und Krankenhaus');
  else if (d0 && !hospOf(p, d0).name) L('Nächstes Krankenhaus eintragen', `#p/${p.id}/drehtag`, 'Ein Knopf in der Dispo');
  if (!ppl.length) L('Personen eintragen', `#p/${p.id}/personen`, 'Models und Crew mit Telefon');
  const noSb = ppl.filter(x => x.role === 'Model / Darsteller' && !hasSteckbrief(x));
  if (noSb.length) L(`Steckbrief fehlt (${noSb.length})`, `#p/${p.id}/personen`, noSb.map(x => x.name).join(', ') + (noSb.some(x => !x.invited) ? ' – noch einladen' : ' – eingeladen'));
  const miss = ppl.filter(x => x.role === 'Model / Darsteller' && x.release === 'offen');
  if (miss.length) L(`Einverständnis fehlt (${miss.length})`, `#p/${p.id}/personen`, miss.map(x => x.name).join(', '));
  const nd = d0 && d0.date ? daysUntil(d0.date) : null;
  if (!pack.length) L('Packliste anlegen', `#p/${p.id}/pack`, 'Aus Setplan oder Equipment übernehmen');
  else if (nd != null && nd >= 0 && nd <= 3 && pack.some(i => !i.done)) L(`Packliste: ${pack.filter(i => !i.done).length} Teile noch nicht eingepackt`, `#p/${p.id}/pack`, nd === 0 ? 'Dreh ist heute' : `Dreh ${untilText(nd)}`);
  const allChecks = checksOf(p.id);
  const openChecks = allChecks.filter(c => c.phase === 'vor' && !c.done).length;
  if (!allChecks.length) L('Checkliste anlegen', `#p/${p.id}/checks`, 'Vorlage „Grundcheck“ mit einem Klick');
  else if (openChecks) L(`${openChecks} Punkte vor dem Dreh offen`, `#p/${p.id}/checks`, 'Checkliste');
  if (shots.length && projStatus(p) === 'schnitt' && !delivsOf(p.id).length) L(artOf(p) === 'foto' ? 'Bildpakete für die Abgabe anlegen' : 'Abgaben anlegen', `#p/${p.id}/post`, artOf(p) === 'foto' ? 'Auswahl, Bearbeitung, Feedback' : 'Schnitt-Status und Feedback');
  const dl = delivsOf(p.id);
  if (p.status !== 'fertig' && dl.length && dl.every(x => x.status === 'geliefert')) L('Projekt abschließen', `#p/${p.id}/ueberblick`, 'Alles geliefert – kommt dann unter „Fertig“', 'proj-finish');
  return s;
}
function phaseState(p) {
  const shots = shotsOf(p.id), days = daysOf(p.id), d0 = days[0] || {}, ppl = peopleOf(p.id), pack = packOf(p.id);
  const chk = checksOf(p.id).filter(c => c.phase !== 'nach'), tasks = tasksOf(p.id), del = delivsOf(p.id), cards = cardsOf(p.id);
  const good = shots.filter(s => goodTake(p.id, s.id)).length;
  return {
    plan: { ueberblick: !!p.idea, board: boardOf(p.id).some(c => c.section !== 'Location'), shots: shots.length > 0, setplan: !!setplanOf(p.id), location: !!((p.loc || {}).address || d0.address) },
    orga: { drehtag: !!(d0.date && d0.call && d0.address), personen: ppl.length > 0, aufgaben: tasks.every(t => t.done), pack: pack.length > 0 && pack.every(i => i.done), checks: chk.length > 0 && chk.every(c => c.done) },
    dreh: { set: shots.length > 0 && good === shots.length },
    post: { post: del.length > 0 && del.every(d => d.status === 'geliefert'), publish: postsOf(p.id).length > 0 && postsOf(p.id).every(x => x.status === 'online' && !needsNumbers(x)), backup: cards.length > 0 && cards.every(c => c.intenso && c.drive) },
    good, shotsN: shots.length,
  };
}
function tabOverview(p) {
  const st = phaseState(p), steps = nextSteps(p);
  let nowSet = false;
  const road = projNav(p).map(g => {
    const m = st[g.k], keys = Object.keys(m), done = keys.filter(k => m[k]).length, all = done === keys.length;
    const isNow = !all && !nowSet; if (isNow) nowSet = true;
    const label = g.k === 'dreh' ? `${st.good}/${st.shotsN} Shots` : `${done}/${keys.length}`;
    return `<div class="road-card ph-${g.k} ${all ? 'done' : isNow ? 'now' : ''}"><a class="rc-head" href="#p/${p.id}/${g.tabs[0][0]}"><span class="rc-icon">${ic(all ? 'check' : g.icon)}</span><b>${g.label}</b><span class="spacer"></span><span class="mono faint">${label}</span></a><div class="rc-bar"><span style="width:${Math.round(done / keys.length * 100)}%"></span></div>
      <div class="rc-list">${g.tabs.map(([k, l]) => `<a href="#p/${p.id}/${k}"><span class="rc-dot ${m[k] ? 'ok' : ''}"></span>${l}<span class="spacer"></span>›</a>`).join('')}</div></div>`;
  }).join('');
  const b = (f, ph = '') => `data-bind="projects|${p.id}|${f}" placeholder="${h(ph)}"`;
  return `${steps.length ? `<div class="card next-up"><div class="eyebrow">Als Nächstes</div><div class="agenda">${steps.slice(0, 3).map(x => `<a href="${x.href}"${x.act ? ` data-act="${x.act}"` : ''}><div class="d"><b>→</b></div><div class="w"><b>${h(x.t)}</b><span class="faint">${h(x.why)}</span></div><span class="faint">›</span></a>`).join('')}</div></div>` : `<div class="card flat next-up"><b>Alles vorbereitet.</b> <span class="muted">Am Drehtag: Dreh-Knopf.</span></div>`}
    <div class="road">${road}</div>
    ${timeCard(p, false)}
    <details class="more card" style="margin-top:18px"><summary>Projekt-Details: Name, Termin, Idee, Links</summary><div class="stack" style="margin-top:14px">
      <div class="grid2"><div class="stack">
        ${fld('Name', `<input class="inp" ${b('name')} value="${h(p.name)}" data-rerender="nav">`)}
        <div class="form-grid">${fld('Drehtermin (geplant)', `<input class="inp" type="date" ${b('date')} value="${h(p.date)}">`)}${fld('Format', `<select class="inp" ${b('format')}>${Object.entries(FORMATS).map(([k, l]) => `<option value="${k}" ${p.format === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`)}</div>
      </div><div class="stack">
        ${fld('Idee & Ziel', `<textarea class="inp" ${b('idea', 'Produkt, Hook, Stimmung, wo es laufen soll …')}>${h(p.idea)}</textarea>`)}
        ${fld('Notizen', `<textarea class="inp" ${b('notes', 'Absprachen, offene Fragen …')}>${h(p.notes)}</textarea>`)}
      </div></div>
      ${linksCard(p)}
    </div></details>`;
}
// ---------- Shotliste ----------
function tabShots(p) {
  const all = shotsOf(p.id);
  const f = UI.shotFilter;
  const shots = all.filter(s => f === 'alle' ? true : f === 'offen' ? !goodTake(p.id, s.id) && s.status !== 'gedreht' : (goodTake(p.id, s.id) || s.status === 'gedreht'));
  const dur = all.reduce((a, s) => a + (s.dur || 0), 0);
  const vert = p.format === '9:16';
  const w = W(p), art = artOf(p), nVid = all.filter(s => shotKind(s, p) === 'video').length, nFoto = all.length - nVid;
  const pics = all.filter(s => shotKind(s, p) === 'foto').reduce((a, s) => a + (+s.count || 1), 0);
  const sum = [nVid ? 'ca. ' + fmtSec(dur) + ' Video' : '', nFoto ? `ca. ${pics} Bilder` : ''].filter(Boolean).join(' · ');
  const cntTxt = art === 'foto' ? `${all.length} Motiv${all.length === 1 ? '' : 'e'}` : art === 'beides' ? `${nVid} Shot${nVid === 1 ? '' : 's'} · ${nFoto} Motiv${nFoto === 1 ? '' : 'e'}` : `${all.length} Shot${all.length === 1 ? '' : 's'}`;
  let html = `<div class="sec-head"><h2>${cntTxt} <span class="faint" style="font-family:var(--body);font-weight:500">${h(FORMATS[p.format] || '')}${sum ? ' · ' + sum : ''}</span></h2><button class="btn primary" data-act="new-shot" data-pid="${p.id}">${w.add}</button></div>
    <div class="row" style="margin:-4px 0 14px;gap:8px">
    <div class="seg">${[['alle', 'Alle'], ['offen', 'Offen'], ['gedreht', w.done[0].toUpperCase() + w.done.slice(1)]].map(([k, l]) => `<button class="${f === k ? 'on' : ''}" data-act="shot-filter" data-v="${k}">${l}</button>`).join('')}</div>
    <span class="spacer"></span>
    <div class="seg">${[['liste', '☰ Liste'], ['board', '▦ Storyboard']].map(([k, l]) => `<button class="${UI.shotView === k ? 'on' : ''}" data-act="shot-view" data-v="${k}">${l}</button>`).join('')}</div></div>`;
  if (!all.length) return html + `<div class="empty"><h3>Noch keine ${w.shots}</h3><p>${art === 'foto' ? 'Jedes Motiv: Pose, Outfit, wie viele Bilder. Am Set hakst du es ab.' : art === 'beides' ? 'Videos und Fotos in einer Liste. Am Set hakst du alles ab.' : 'Jeder Shot: Einstellung, Bewegung, Dauer. Am Set hakst du ihn ab.'}</p><button class="btn primary" data-act="new-shot" data-pid="${p.id}">Los geht’s</button></div>`;
  if (!shots.length) return html + `<div class="empty"><h3>Nichts in dieser Ansicht</h3></div>`;
  const isDone = s => goodTake(p.id, s.id) || s.status === 'gedreht';
  const meta = s => shotKind(s, p) === 'foto' ? [s.size, s.outfit, (+s.count || 1) + ' Bild' + ((+s.count || 1) === 1 ? '' : 'er')].filter(Boolean).join(' · ') : [s.size, s.focal ? s.focal + ' mm' : '', s.move, s.setup ? (/^aufbau/i.test(s.setup) ? s.setup : 'Aufbau ' + s.setup) : ''].filter(Boolean).join(' · ');
  const tag = s => art === 'beides' ? (shotKind(s, p) === 'foto' ? '📷' : '🎬') : shotKind(s, p) === 'foto' ? 'MOTIV' : 'SHOT';
  if (UI.shotView === 'board') {
    return html + `<div class="row" style="margin:-4px 0 14px"><span class="faint">Weißer Pfeil im Bild = Motiv bewegt sich · Schwarzer Pfeil außen = Kamera bewegt sich</span><span class="spacer"></span><button class="btn small" data-act="sb-pdf" data-pid="${p.id}">Als PDF</button></div>
      <div class="sb-grid">${shots.map(s => `<div class="sb-frame" data-act="edit-shot" data-id="${s.id}"><div class="sk" data-sketch="${s.id}"></div>
      <div class="txt"><b><span class="n">${s.n}</span>${h(s.title || 'Shot')}</b><span class="muted">${h(shotKind(s, p) === 'foto' ? meta(s) : [s.size, s.dur ? 'ca. ' + fmtSec(s.dur) : ''].filter(Boolean).join(' · '))}</span>${s.desc ? `<span class="faint">${h(s.desc)}</span>` : ''}</div></div>`).join('')}</div>`;
  }
  return html + `<div class="shot-list">${shots.map(s => `<div class="shot ${isDone(s) ? 'done' : ''}" data-act="edit-shot" data-id="${s.id}">
      <div class="slate"><small>${tag(s)}</small>${s.n}</div>
      <div class="thumb sk ${sbOf(s, p).orient === '9:16' ? 'v' : ''}" data-sketch="${s.id}" data-bare="1"></div>
      <div style="min-width:0"><div class="title">${h(s.title || 'Shot ohne Titel')}</div><div class="sub">${h(meta(s))}${s.dur && shotKind(s, p) !== 'foto' ? ' · ' + fmtSec(s.dur) : ''}</div></div>
      <div class="side"><button class="pill ${isDone(s) ? 'ok' : 'warn'}" data-act="toggle-shot" data-id="${s.id}">${isDone(s) ? (shotKind(s, p) === 'foto' ? 'fotografiert' : 'gedreht') : 'offen'}</button>
      <div class="order-btns"><button data-act="shot-up" data-id="${s.id}" aria-label="Nach oben">▲</button><button data-act="shot-down" data-id="${s.id}" aria-label="Nach unten">▼</button></div></div></div>`).join('')}</div>`;
}
function setupNames(pid) { const sp = setplanOf(pid); return sp && Array.isArray(sp.setups) ? sp.setups.map(s => s.name) : []; }
function shotSheet(pid, id) {
  const s = id ? Store.get('shots', id) : null;
  const p = project(pid);
  const d = JSON.parse(JSON.stringify(s || { title: '', desc: '', size: 'Halbnah', focal: 35, move: '', dur: 3, sound: 'Musik', setup: '', status: 'offen', blob: null, kind: artOf(p) === 'foto' ? 'foto' : 'video', count: 3, outfit: '' }));
  d.kind = shotKind(d, p);
  d.id = d.id || 'neu' + Date.now();
  d.sb = sbOf(d, p);
  UI.pick = d.blob || null;
  const setups = setupNames(pid);
  const chips = (key, opts) => `<div class="chips pick" data-sbk="${key}">${opts.map(([v, l]) => `<button type="button" class="chip ${String(key === 'size' ? d.size : d.sb[key]) === String(v) ? 'on' : ''}" data-v="${h(v)}">${l}</button>`).join('')}</div>`;
  const sh = openSheet(s ? `${d.kind === 'foto' ? 'Motiv' : 'Shot'} ${s.n}` : (artOf(p) === 'foto' ? 'Neues Motiv' : artOf(p) === 'beides' ? 'Neu: Video oder Foto?' : 'Neuer Shot'), `
    ${artOf(p) === 'beides' ? `<div class="seg kind-seg" style="align-self:flex-start"><button type="button" class="${d.kind === 'video' ? 'on' : ''}" data-kind="video">🎬 Video</button><button type="button" class="${d.kind === 'foto' ? 'on' : ''}" data-kind="foto">📷 Foto</button></div>` : ''}
    ${fld('<span class="k-vid">Was passiert im Shot?</span><span class="k-foto">Was ist auf dem Bild?</span>', `<input class="inp" name="title" value="${h(d.title)}" placeholder="z.B. Pia zieht den Hoodie über">`)}
    <div class="sb-editor">
      <div class="sb-stage" id="sb-stage"><div class="sb-prev" id="sb-prev"></div></div>
      <div class="sb-draw row" style="gap:6px;flex-wrap:wrap">
        <button type="button" class="btn small" id="sb-pen">✎ Selbst zeichnen</button>
        <span class="sb-pentools" hidden><button type="button" class="dot-btn on" data-pc="#1d1c1a" aria-label="Schwarz"></button><button type="button" class="dot-btn" data-pc="#e8572a" aria-label="Orange"></button><button type="button" class="btn small ghost" id="sb-undo">↶</button><button type="button" class="btn small ghost" id="sb-clear">Striche löschen</button></span>
        <span class="spacer"></span>
        <button type="button" class="btn small ghost" id="shot-img">${d.blob ? 'Foto ändern' : '+ Foto'}</button>${d.blob ? '<button type="button" class="btn small ghost" id="shot-img-x">Foto weg</button>' : ''}
      </div>
    </div>
    <div class="sb-q"><span>Einstellungsgröße</span>${chips('size', SB_SIZES.map(x => [x, x]))}</div>
    <div class="sb-q"><span>Wer ist im Bild?</span>${chips('persons', [['0', 'niemand'], ['1', '1 Person'], ['2', '2'], ['3', '3']])}</div>
    <div class="sb-q sb-pers"><span>Haltung</span>${chips('pose', SB_POSES)}</div>
    <div class="sb-q sb-pers"><span>Wo im Bild?</span>${chips('pos', SB_POS)}</div>
    <div class="sb-q k-vid"><span>Bewegt sich etwas im Bild? <em>weißer Pfeil</em></span>${chips('motion', SB_MOTION)}</div>
    <div class="sb-q k-vid"><span>Bewegt sich die Kamera? <em>schwarzer Pfeil außen</em></span>${chips('cam', SB_CAM)}</div>
    <div class="sb-q k-vid"><span>Kamera</span>${chips('rig', SB_RIGS.map(x => [x, x]))}</div>
    <div class="k-foto">${fld('Outfit / Produkt', `<input class="inp" name="outfit" value="${h(d.outfit || '')}" placeholder="z.B. Hoodie schwarz, Größe M">`)}</div>
    <div class="sb-q k-foto"><span>Wie viele Bilder?</span><div class="chips pick" data-cnt="1">${[1, 3, 5, 10].map(n => `<button type="button" class="chip ${(+d.count || 1) === n ? 'on' : ''}" data-n="${n}">${n}</button>`).join('')}</div></div>
    <div class="form-grid"><div class="k-vid">${fld('Dauer (Sekunden)', `<input class="inp" type="number" name="dur" value="${h(d.dur)}" min="0" step="0.5">`)}</div>${fld('Format der Skizze', `<div class="chips pick" data-sbk="orient"><button type="button" class="chip ${d.sb.orient === '16:9' ? 'on' : ''}" data-v="16:9">▭ quer</button><button type="button" class="chip ${d.sb.orient === '9:16' ? 'on' : ''}" data-v="9:16">▯ hochkant</button></div>`)}</div>
    <details class="more"><summary>Mehr: Perspektive, Brennweite<span class="k-vid">, Ton</span>, Notizen</summary><div class="stack">
    <div class="sb-q"><span>Perspektive</span>${chips('angle', SB_ANGLE)}</div>
    <label class="row" style="gap:10px"><input type="checkbox" class="chk" id="sb-product" ${d.sb.product ? 'checked' : ''}>EXAKT-Druck auf dem Hoodie zeigen</label>
    <label class="row" style="gap:10px"><input type="checkbox" class="chk" id="sb-own" ${d.sb.own ? 'checked' : ''}>Nur meine Zeichnung (keine Figur)</label>
    ${fld('Notizen', `<textarea class="inp" name="desc" placeholder="Text im Bild, Schnitt-Idee, Requisiten …">${h(d.desc)}</textarea>`)}
    <div class="form-grid">${fld('Brennweite (mm)', `<input class="inp" type="number" name="focal" value="${h(d.focal)}" min="8" max="600" step="1">`)}<div class="k-vid">${fld('Ton', sel('sound', d.sound, SOUNDS))}</div></div>
    ${fld('Aufbau im Setplan', setups.length ? sel('setup', d.setup, [['', '–'], ...setups]) : `<input class="inp" name="setup" value="${h(d.setup)}" placeholder="z.B. Aufbau A">`)}
    </div></details>`,
    `${s ? `<button class="btn danger left" id="sh-del">Löschen</button><button class="btn" id="sh-dup">Duplizieren</button>` : ''}<button class="btn" data-close>Abbrechen</button><button class="btn primary" id="sh-ok">Speichern</button>`);
  const prev = sh.querySelector('#sb-prev');
  let photoUrl = null;
  const draw = () => {
    const shot = Object.assign({}, d, { title: sh.querySelector('[name=title]').value, blobUrl: UI.pick && photoUrl ? photoUrl : null });
    if (d.kind === 'foto') shot.sb = Object.assign({}, d.sb, { motion: '', cam: '' });
    prev.innerHTML = sketchSVG(shot, p, { uid: 'ed' });
    sh.querySelectorAll('.sb-pers').forEach(x => x.style.display = String(d.sb.persons) === '0' ? 'none' : '');
    sh.classList.toggle('is-foto', d.kind === 'foto');
  };
  sh.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => { d.kind = b.dataset.kind; sh.querySelectorAll('[data-kind]').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  sh.querySelectorAll('[data-cnt] [data-n]').forEach(b => b.onclick = () => { d.count = +b.dataset.n; b.parentElement.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b)); });
  const loadPhoto = async () => { photoUrl = UI.pick ? await Store.blobUrl(UI.pick) : null; draw(); };
  loadPhoto();
  sh.addEventListener('click', e => {
    const b = e.target.closest('[data-sbk] [data-v]'); if (!b) return;
    const key = b.parentElement.dataset.sbk, v = b.dataset.v;
    if (key === 'size') d.size = v; else d.sb[key] = (key === 'persons') ? +v : v;
    b.parentElement.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b));
    draw();
  });
  sh.querySelector('#sb-product').onchange = e => { d.sb.product = e.target.checked; draw(); };
  sh.querySelector('#sb-own').onchange = e => { d.sb.own = e.target.checked; draw(); };
  const stage = sh.querySelector('#sb-stage');
  const pad = sbPad(stage, () => d, draw);
  sh.querySelector('#sb-pen').onclick = () => { const on = !stage.classList.contains('drawing'); stage.classList.toggle('drawing', on); sh.querySelector('#sb-pen').classList.toggle('primary', on); sh.querySelector('#sb-pen').textContent = on ? '✓ Fertig gezeichnet' : '✎ Selbst zeichnen'; sh.querySelector('.sb-pentools').hidden = !on; };
  sh.querySelectorAll('[data-pc]').forEach(b => b.onclick = () => { pad.setColor(b.dataset.pc); sh.querySelectorAll('[data-pc]').forEach(x => x.classList.toggle('on', x === b)); });
  sh.querySelector('#sb-undo').onclick = () => { d.sb.strokes.pop(); draw(); };
  sh.querySelector('#sb-clear').onclick = () => { d.sb.strokes = []; draw(); };
  sh.querySelector('[name=title]').addEventListener('input', draw);
  sh.querySelector('#shot-img').onclick = () => pickImages(false, ids => { UI.pick = ids[0]; loadPhoto(); });
  const x = sh.querySelector('#shot-img-x'); if (x) x.onclick = () => { UI.pick = null; photoUrl = null; x.remove(); draw(); };
  sh.querySelector('#sh-ok').onclick = () => {
    const f = formData(sh);
    const doc = s || { pid, n: shotsOf(pid).length + 1, status: 'offen' };
    const oldBlob = doc.blob;
    const camL = (SB_CAM.find(m => m[0] === d.sb.cam) || ['', ''])[1];
    Object.assign(doc, f, { size: d.size, sb: d.sb, blob: UI.pick || null, kind: d.kind, count: d.count, move: [d.sb.rig, camL && camL !== 'keine' ? camL : ''].filter(Boolean).join(' · ') });
    if (d.kind === 'foto') { doc.sb = Object.assign({}, d.sb, { motion: '', cam: '' }); doc.move = ''; doc.dur = 0; }
    Store.put('shots', doc);
    if (oldBlob && oldBlob !== doc.blob) Store.delBlob(oldBlob);
    const nm = d.kind === 'foto' ? 'Motiv' : 'Shot';
    closeSheet(); toast(s ? `${nm} gespeichert` : `${nm} ${doc.n} angelegt`);
  };
  if (s) {
    sh.querySelector('#sh-del').onclick = async () => { closeSheet(); if (await confirmSheet(`Shot ${s.n} „${s.title || ''}“ löschen?`)) { Store.del('shots', s.id, { silent: true }); renumber(pid); } };
    sh.querySelector('#sh-dup').onclick = () => {
      const c = { ...s, id: null, createdAt: null, n: s.n + 0.5, status: 'offen', title: (s.title || '') + ' (Kopie)' };
      delete c.id; Store.put('shots', c, { silent: true }); renumber(pid); closeSheet();
    };
  }
}
function renumber(pid) { shotsOf(pid).forEach((s, i) => { if (s.n !== i + 1) { s.n = i + 1; Store.put('shots', s, { silent: true }); } }); Store.emit('shots'); }
function moveShot(id, dir) {
  const s = Store.get('shots', id); const list = shotsOf(s.pid); const i = list.findIndex(x => x.id === id), j = i + dir;
  if (j < 0 || j >= list.length) return;
  [list[i].n, list[j].n] = [list[j].n, list[i].n];
  Store.put('shots', list[i], { silent: true }); Store.put('shots', list[j]);
}

// ---------- Setplan (eingebettet) ----------
function tabSetplan(p) {
  return `<div class="sp-wrap"><button class="sp-full-btn" data-act="sp-full" aria-label="Vollbild">⤢ Vollbild</button><iframe id="sp-frame" aria-label="Setplan" src="setplan/index.html?embed=1&v=6"></iframe></div>`;
}
function gearPresets() {
  return Store.all('gear').filter(g => g.cat === 'Licht' && g.lux).map(g => ({ preset: g.name, kind: g.kind || 'spot', mod: 'ohne', spread: g.spread || 55, lux: g.lux, cct: g.cct || 5600, len: g.len || 0 }));
}
function themeIsDark() {
  const t = document.documentElement.dataset.theme;
  return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
}
window.addEventListener('message', e => {
  const fr = $('#sp-frame');
  if (!fr || e.source !== fr.contentWindow || !e.data) return;
  const r = UI.route; if (r.name !== 'project') return;
  const p = project(r.id); if (!p) return;
  if (e.data.type === 'sp-ready') {
    fr.contentWindow.postMessage({ type: 'sp-load', project: setplanOf(p.id), name: p.name, theme: themeIsDark() ? 'dunkel' : 'hell', presets: gearPresets() }, '*');
  }
  if (e.data.type === 'sp-exit') { document.body.classList.remove('sp-full'); go(`#p/${p.id}/ueberblick`); return; }
  if (e.data.type === 'sp-save' && e.data.project) {
    Store.put('setplans', { id: p.id, pid: p.id, data: e.data.project }, { silent: true });
  }
});

// Equipment aus dem Setplan ableiten (Höchstbedarf über alle Aufbauten)
function spGear(sp) {
  if (!sp || !Array.isArray(sp.setups)) return [];
  const MODS = { softbox: 'Softbox', octa: 'Octabox', laterne: 'Laterne', schirm: 'Schirm', wabe: 'Softbox + Wabe', fresnel: 'Fresnel', spot: 'Spotvorsatz' };
  const max = {};
  for (const s of sp.setups) {
    const c = {};
    const add = (name, cat) => { const k = cat + '|' + name; c[k] = (c[k] || 0) + 1; };
    for (const i of s.items || []) {
      if (i.type === 'light') { add(i.preset || 'Lampe', 'Licht'); if (i.mod && MODS[i.mod]) add(MODS[i.mod] + (i.len ? ` ${i.len} cm` : ''), 'Lichtformer'); if (i.kind !== 'bulb') add('Lampenstativ', 'Stativ & Grip'); }
      if (i.type === 'grip') { add(i.kind === 'reflektor' ? `Reflektor ${i.surface || ''} ${i.w} cm` : i.kind === 'diffusion' ? `Diffusionsrahmen ${i.w} cm` : `Negativ ${i.w} cm`, 'Lichtformer'); add('C-Stand / Halter', 'Stativ & Grip'); }
      if (i.type === 'backdrop') { add(`Hintergrund ${i.w} cm`, 'Sonstiges'); add('Hintergrundsystem', 'Stativ & Grip'); }
      if (i.type === 'camera') add(`Kamera (${i.focal} mm)`, 'Kamera');
    }
    for (const [k, n] of Object.entries(c)) max[k] = Math.max(max[k] || 0, n);
  }
  return Object.entries(max).map(([k, qty]) => { const [cat, name] = k.split('|'); return { name, cat, qty }; });
}

// ---------- Drehtag (Dispo) ----------
// Ansicht: lesbare Tagesdispo fürs Handy am Set. Bearbeiten: Formular.
const WMO = c => c == null ? '' : c === 0 ? 'Klar ☀️' : c <= 2 ? 'Leicht bewölkt 🌤' : c === 3 ? 'Bedeckt ☁️' : c <= 48 ? 'Nebel 🌫' : c <= 57 ? 'Nieselregen 🌦' : c <= 67 ? 'Regen 🌧' : c <= 77 ? 'Schnee 🌨' : c <= 82 ? 'Schauer 🌦' : 'Gewitter ⛈';
const hhmm = iso => iso ? iso.slice(11, 16) : '';
function addMin(t, m) { if (!t) return ''; const [hh, mm] = t.split(':').map(Number); const x = hh * 60 + mm + m; return `${String(Math.floor(((x % 1440) + 1440) % 1440 / 60)).padStart(2, '0')}:${String(((x % 60) + 60) % 60).padStart(2, '0')}`; }
const telLink = ph => ph ? `<a href="tel:${h(String(ph).replace(/[^\d+]/g, ''))}" class="mono">${h(ph)}</a>` : '';

function tabDays(p) {
  const days = daysOf(p.id);
  let html = `<div class="row" style="margin-bottom:14px"><h2>Drehtag${days.length === 1 ? '' : 'e'}</h2><span class="spacer"></span><button class="btn primary" data-act="new-day" data-pid="${p.id}">+ Drehtag</button></div>`;
  if (!days.length) return html + `<div class="empty"><h3>Noch kein Drehtag</h3><p>Die Tagesdispo: Treffpunkt, Ablauf, alle Personen mit Telefonnummer, Wetter, Sonnenzeiten und das nächste Krankenhaus – auf dem Handy immer dabei.</p><button class="btn primary" data-act="new-day" data-pid="${p.id}">Drehtag anlegen</button></div>`;
  return html + days.map(d => UI.dayEdit === d.id ? dayForm(d) : dayView(p, d)).join('');
}

function dayView(p, d) {
  const n = daysUntil(d.date);
  const w = d.weather && d.weather.date === d.date ? d.weather : null;
  const people = peopleOf(p.id);
  const hosp = hospOf(p, d);
  const sch = (d.schedule || []).filter(r => r.t || r.title);
  const missingRelease = people.filter(x => x.role === 'Model / Darsteller' && x.release !== 'unterschrieben' && x.release !== 'nicht nötig');
  return `<article class="dispo">
    <div class="dispo-top">
      <div class="dispo-date"><div class="eyebrow">Tagesdispo · ${h(p.name)}</div><h2>${d.date ? fmtDate(d.date) : 'Datum fehlt'}</h2>${d.date ? `<span class="pill ${n >= 0 && n <= 3 ? 'warm' : ''}">${untilText(n)}</span>` : ''}</div>
      <div class="dispo-times"><div><small>Treffpunkt</small><b>${h(d.call || '--:--')}</b></div><div><small>Drehschluss</small><b>${h(d.wrap || '--:--')}</b></div></div>
    </div>
    ${missingRelease.length ? `<div class="alert">⚠︎ Einverständnis fehlt noch: ${missingRelease.map(x => h(x.name)).join(', ')}</div>` : ''}
    <div class="dispo-grid">
      <section><h3>Ort</h3>${d.place ? `<b>${h(d.place)}</b>` : ''}${d.address ? `<div class="muted">${h(d.address)}</div><a class="btn small" href="${mapsUrl(d.address)}" target="_blank" rel="noopener">Route in Google Maps ↗</a>` : '<div class="faint">Noch keine Adresse – unter „Bearbeiten“ eintragen.</div>'}${(p.loc || {}).parking ? `<div style="margin-top:6px"><b>Zugang & Parken:</b> ${h(p.loc.parking)}</div>` : ''}${(p.loc || {}).contact ? `<div><b>Vor Ort:</b> ${phoneLinks(p.loc.contact)}</div>` : ''}${(p.loc || {}).guest ? `<div class="faint" style="margin-top:4px">${h(p.loc.guest)}</div>` : ''}</section>
      <section><h3>Wetter & Licht</h3>${w ? `<div class="wx"><b>${WMO(w.code)}</b><span class="mono">${num(w.tmin)}–${num(w.tmax)} °C</span></div>
        <div class="muted">Regen ${w.rain ?? '–'} % · Wind bis ${num(w.wind)} km/h</div>
        <div class="sun"><span>☀︎ Aufgang <b class="mono">${hhmm(w.sunrise)}</b></span><span>Untergang <b class="mono">${hhmm(w.sunset)}</b></span></div>
        <div class="faint">Goldene Stunde ca. ${addMin(hhmm(w.sunset), -60)}–${hhmm(w.sunset)} · Blaue Stunde ca. bis ${addMin(hhmm(w.sunset), 30)}</div>${d.geo ? sunTable(d) : ''}`
        : `<div class="faint">${d.address ? 'Wettervorhersage gibt es frühestens 16 Tage vorher.' : 'Erst Adresse eintragen.'}</div>`}
        ${d.address && d.date ? `<button class="btn small" data-act="day-weather" data-id="${d.id}">${w ? 'Wetter aktualisieren' : 'Wetter laden'}</button>` : ''}</section>
      <section class="sos"><h3>Nächstes Krankenhaus</h3>
        ${hosp.name ? `<div><b>${h(hosp.name)}</b>${hosp.dist ? ` <span class="faint">· ${num(hosp.dist, 1)} km Luftlinie</span>` : ''}</div>${hosp.address ? `<div class="muted">${h(hosp.address)}</div>` : ''}${hosp.phone ? `<div>${telLink(hosp.phone)}</div>` : ''}${hosp.info ? `<div class="faint">${h(hosp.info)}</div>` : ''}${hosp.address || hosp.name ? `<a class="btn small" href="${mapsUrl((hosp.name || '') + ' ' + (hosp.address || ''))}" target="_blank" rel="noopener">Route zum Krankenhaus ↗</a>` : ''}`
          : `<div class="faint">Nächstes Krankenhaus noch nicht eingetragen.</div>`}
        ${d.address ? `<button class="btn small" data-act="day-hospital" data-id="${d.id}">${hosp.name ? 'Anderes suchen' : 'Nächstes Krankenhaus suchen'}</button>` : ''}</section>
    </div>
    ${sch.length ? `<section><h3>Ablauf</h3><div class="timeline">${sch.map(r => `<div><span class="mono">${h(r.t || '--:--')}</span><span>${h(r.title || '')}</span></div>`).join('')}</div></section>` : ''}
    <section><h3>Personen am Set</h3>
      ${people.length ? `<div class="ppl">${people.map(x => `<div class="person"><div><b>${h(x.name)}</b><div class="faint">${h(x.role || '')}${x.task ? ' · ' + h(x.task) : ''}</div></div><div class="ppl-r">${telLink(x.phone)}${x.role === 'Model / Darsteller' ? `<span class="pill ${x.release === 'unterschrieben' ? 'ok' : x.release === 'nicht nötig' ? '' : 'bad'}">${x.release === 'unterschrieben' ? 'Einverständnis ✓' : x.release === 'nicht nötig' ? 'nicht nötig' : 'Einverständnis fehlt'}</span>` : ''}</div></div>`).join('')}</div>`
        : `<div class="faint">Noch niemand eingetragen.</div>`}
      <a class="btn small" href="#p/${p.id}/personen">Personen verwalten</a></section>
    ${(d.contacts || []).some(c => c.name || c.phone) ? `<section><h3>Weitere Kontakte</h3>${d.contacts.filter(c => c.name || c.phone).map(c => `<div class="person"><div><b>${h(c.name)}</b><div class="faint">${h(c.role || '')}</div></div>${telLink(c.phone)}</div>`).join('')}</section>` : ''}
    ${d.notes ? `<section><h3>Info für alle</h3><p style="margin:0;white-space:pre-wrap">${h(d.notes)}</p></section>` : ''}
    <div class="row"><button class="btn primary" data-act="day-edit" data-id="${d.id}">Bearbeiten</button><button class="btn" data-act="copy-dispo" data-id="${d.id}">Als Text für WhatsApp kopieren</button></div>
  </article>`;
}

function dayForm(d) {
  const b = f => `data-bind="days|${d.id}|${f}"`;
  const hp = d.hospital || {};
  return `<div class="card stack" style="margin-bottom:18px">
    <div class="row"><h2 style="flex:1">Drehtag bearbeiten</h2><button class="btn primary" data-act="day-done">Fertig</button></div>
    <div class="form-grid">
      ${fld('Datum', `<input class="inp" type="date" ${b('date')} value="${h(d.date)}">`)}
      ${fld('Treffpunkt (Uhrzeit)', `<input class="inp mono" type="time" ${b('call')} value="${h(d.call)}">`)}
      ${fld('Drehschluss', `<input class="inp mono" type="time" ${b('wrap')} value="${h(d.wrap)}">`)}
    </div>
    <div class="form-grid">
      ${fld('Ort', `<input class="inp" ${b('place')} value="${h(d.place)}" placeholder="z.B. Studio, Werkstatt">`)}
      ${fld('Adresse', `<input class="inp" ${b('address')} value="${h(d.address)}" placeholder="Straße Nr., PLZ Ort">`)}
    </div>
    <div><h3 style="margin-bottom:6px">Ablauf</h3>
      <table class="sched"><tbody>${(d.schedule || []).map((r, i) => `<tr>
        <td class="time"><input class="inline-inp mono" type="time" data-bind="days|${d.id}|schedule.${i}.t" value="${h(r.t)}"></td>
        <td><input class="inline-inp" data-bind="days|${d.id}|schedule.${i}.title" value="${h(r.title)}" placeholder="Aufbau, Shot 1–3, Mittagessen …"></td>
        <td class="del"><button class="icon-btn" data-act="del-row" data-id="${d.id}" data-list="schedule" data-i="${i}" aria-label="Zeile löschen">✕</button></td></tr>`).join('')}</tbody></table>
      <button class="btn small ghost" data-act="add-row" data-id="${d.id}" data-list="schedule">+ Zeile</button></div>
    <div class="card flat stack"><h3>Nächstes Krankenhaus</h3>
      <div class="form-grid">${fld('Name', `<input class="inp" ${b('hospital.name')} value="${h(hp.name)}">`)}${fld('Telefon', `<input class="inp mono" ${b('hospital.phone')} value="${h(hp.phone)}" inputmode="tel">`)}</div>
      ${fld('Adresse', `<input class="inp" ${b('hospital.address')} value="${h(hp.address)}">`)}
      <p class="faint" style="margin:0">Oder in der Dispo-Ansicht „Nächstes Krankenhaus suchen“ – sucht über OpenStreetMap. Bitte immer kurz gegenprüfen.</p></div>
    ${fld('Info für alle', `<textarea class="inp" ${b('notes')} placeholder="Mitbringen, Parken, Outfits, Verpflegung …">${h(d.notes)}</textarea>`)}
    <div class="row"><button class="btn primary" data-act="day-done">Fertig</button><span class="spacer"></span><button class="btn danger" data-act="del-day" data-id="${d.id}">Drehtag löschen</button></div>
  </div>`;
}

function dispoText(d) {
  const p = project(d.pid);
  const shots = shotsOf(d.pid);
  let t = `🎬 ${p.name}\n📅 ${fmtDate(d.date)}${d.call ? `\n⏰ Treffpunkt ${d.call} Uhr` : ''}${d.wrap ? ` · Drehschluss ${d.wrap} Uhr` : ''}`;
  if (d.place || d.address) t += `\n📍 ${[d.place, d.address].filter(Boolean).join(', ')}`;
  if (d.address) t += `\n${mapsUrl(d.address)}`;
  const L = p.loc || {};
  if (L.parking) t += `\n🚗 ${L.parking}`;
  if (L.contact) t += `\n📞 Vor Ort: ${L.contact}`;
  if (L.guest) t += `\nℹ️ ${L.guest}`;
  const w = d.weather && d.weather.date === d.date ? d.weather : null;
  if (w) t += `\n🌤 ${WMO(w.code).replace(/\s\S+$/, '')}, ${num(w.tmin)}–${num(w.tmax)} °C, Regen ${w.rain ?? '–'} % · Sonnenuntergang ${hhmm(w.sunset)}`;
  const sch = (d.schedule || []).filter(r => r.t || r.title);
  if (sch.length) t += `\n\nABLAUF\n` + sch.map(r => `${r.t || '--:--'}  ${r.title || ''}`).join('\n');
  if (shots.length) t += `\n\nSHOTS\n` + shots.map(s => `${s.n}. ${s.title || 'Shot'}${s.size ? ` (${s.size})` : ''}`).join('\n');
  const ppl = peopleOf(d.pid);
  const con = [...ppl.map(x => ({ name: x.name, role: x.role, phone: x.phone })), ...(d.contacts || [])].filter(c => c.name || c.phone);
  if (con.length) t += `\n\nPERSONEN\n` + con.map(c => `${c.name}${c.role ? ` (${c.role})` : ''}${c.phone ? `: ${c.phone}` : ''}`).join('\n');
  const hp = hospOf(project(d.pid), d);
  if (hp.name) t += `\n\nNÄCHSTES KRANKENHAUS\n${hp.name}${hp.address ? ', ' + hp.address : ''}${hp.phone ? ', ' + hp.phone : ''}`;
  if (d.notes) t += `\n\nINFO\n${d.notes}`;
  return t;
}

// ---------- Sonnenstand (Formeln wie SunCalc/NOAA, Näherung auf wenige Grad) ----------
function sunPosition(date, lat, lon) {
  const rad = Math.PI / 180, d = date.valueOf() / 864e5 - 0.5 + 2440588 - 2451545, e = rad * 23.4397;
  const M = rad * (357.5291 + 0.98560028 * d);
  const L = M + rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + rad * 102.9372 + Math.PI;
  const dec = Math.asin(Math.sin(L) * Math.sin(e)), ra = Math.atan2(Math.sin(L) * Math.cos(e), Math.cos(L));
  const H = rad * (280.16 + 360.9856235 * d) - rad * -lon - ra, phi = rad * lat;
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi));
  const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  return { az: ((az / rad) + 180 + 360) % 360, alt: alt / rad };
}
const COMPASS = ['Nord', 'Nordost', 'Ost', 'Südost', 'Süd', 'Südwest', 'West', 'Nordwest'];
function sunTable(d) {
  if (!d.date || !d.geo) return '';
  const from = minutesOf(d.call) ?? 9 * 60, to = minutesOf(d.wrap) ?? from + 6 * 60;
  const times = []; for (let m = from; m <= Math.max(from, to); m += 120) times.push(m); if (times[times.length - 1] !== to && to > from) times.push(to);
  const rows = times.slice(0, 6).map(m => {
    const t = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const s = sunPosition(new Date(`${d.date}T${t}:00`), d.geo.lat, d.geo.lon);
    return `<div><span class="mono">${t}</span><span>${s.alt < 0 ? 'unter dem Horizont' : `${COMPASS[Math.round(s.az / 45) % 8]} · ${Math.round(s.alt)}° hoch`}</span></div>`;
  }).join('');
  return `<div style="margin-top:8px;width:100%"><div class="faint" style="margin-bottom:2px">Sonnenstand (Richtung, aus der das Licht kommt)</div><div class="timeline sun-tl">${rows}</div></div>`;
}

// ---------- Ort suchen, Krankenhaus, Wetter (OpenStreetMap / Open-Meteo, kostenlos, ohne Konto) ----------
async function geocode(address) {
  const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=de,at,ch&q=' + encodeURIComponent(address), { headers: { 'Accept-Language': 'de' } });
  const j = await r.json();
  if (!j.length) throw new Error('Adresse nicht gefunden');
  return { lat: +j[0].lat, lon: +j[0].lon };
}
async function dayGeo(d) {
  if (d.geo && d.geo.q === d.address) return d.geo;
  const g = await geocode(d.address);
  d.geo = { ...g, q: d.address };
  Store.put('days', d, { silent: true });
  return d.geo;
}
function kmBetween(a, b) {
  const R = 6371, dLa = (b.lat - a.lat) * DEG_, dLo = (b.lon - a.lon) * DEG_;
  const x = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * DEG_) * Math.cos(b.lat * DEG_) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
const DEG_ = Math.PI / 180;
async function findHospitals(geo) {
  const q = `[out:json][timeout:25];(node(around:30000,${geo.lat},${geo.lon})["amenity"="hospital"];way(around:30000,${geo.lat},${geo.lon})["amenity"="hospital"];relation(around:30000,${geo.lat},${geo.lon})["amenity"="hospital"];);out center tags;`;
  // Mehrere öffentliche Server, weil einzelne oft überlastet sind
  const servers = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
  let j = null;
  for (const url of servers) {
    try {
      const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
      if (!r.ok) continue;
      j = await r.json(); break;
    } catch (e) { /* nächster Server */ }
  }
  if (!j) {
    // Notlösung: Nominatim-Suche im Umkreis (ca. 25 km)
    const vb = [geo.lon - 0.35, geo.lat + 0.22, geo.lon + 0.35, geo.lat - 0.22].join(',');
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=Krankenhaus&viewbox=${vb}&bounded=1&limit=15&addressdetails=1&extratags=1`, { headers: { 'Accept-Language': 'de' } });
    const list = await r.json();
    return list.map(x => {
      const a = x.address || {}, t = x.extratags || {};
      const addr = [[a.road, a.house_number].filter(Boolean).join(' '), [a.postcode, a.city || a.town || a.village].filter(Boolean).join(' ')].filter(Boolean).join(', ');
      return { name: x.name || (x.display_name || '').split(',')[0], address: addr, phone: t.phone || t['contact:phone'] || '', emergency: t.emergency === 'yes', dist: kmBetween(geo, { lat: +x.lat, lon: +x.lon }) };
    }).sort((a, b) => (b.emergency - a.emergency) || (a.dist - b.dist)).slice(0, 6);
  }
  return (j.elements || []).map(e => {
    const t = e.tags || {}, c = e.center || e;
    const addr = [[t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' '), [t['addr:postcode'], t['addr:city']].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    return { name: t.name || 'Krankenhaus', address: addr, phone: t.phone || t['contact:phone'] || '', emergency: t.emergency === 'yes', dist: kmBetween(geo, { lat: c.lat, lon: c.lon }) };
  }).filter(x => x.name).sort((a, b) => (b.emergency - a.emergency) || (a.dist - b.dist)).slice(0, 6);
}
async function fetchWeather(geo, date) {
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${geo.lat}&longitude=${geo.lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset&timezone=Europe%2FBerlin&start_date=${date}&end_date=${date}`;
  const r = await fetch(u);
  const j = await r.json();
  if (!j.daily || !j.daily.time || !j.daily.time.length) throw new Error(j.reason || 'keine Vorhersage für diesen Tag');
  const D = j.daily;
  return { date, code: D.weather_code[0], tmax: D.temperature_2m_max[0], tmin: D.temperature_2m_min[0], rain: D.precipitation_probability_max[0], wind: D.wind_speed_10m_max[0], sunrise: D.sunrise[0], sunset: D.sunset[0], fetchedAt: Date.now() };
}

// ---------- Personen ----------
const ROLES = ['Model / Darsteller', 'Crew', 'Location', 'Sonstiges'];
const RELEASE = [['offen', 'Einverständnis offen'], ['unterschrieben', 'Einverständnis unterschrieben'], ['nicht nötig', 'Nicht nötig']];
function tabPeople(p) {
  const ppl = peopleOf(p.id);
  let html = `<div class="sec-head"><h2>Personen</h2><div class="row" style="gap:8px"><button class="btn" data-act="person-new" data-pid="${p.id}">+ Neu</button><button class="btn primary" data-fx="contacts-pick" data-pid="${p.id}">Aus Kontakten</button></div></div>`;
  if (!ppl.length) return html + `<div class="empty"><h3>Noch niemand eingetragen</h3><p>Wähle Leute aus deinen Kontakten oder leg sie neu an – sie landen dann automatisch in den Kontakten.</p><div class="row"><button class="btn primary" data-fx="contacts-pick" data-pid="${p.id}">Aus Kontakten wählen</button><button class="btn" data-act="person-new" data-pid="${p.id}">Neue Person</button></div></div>`;
  return html + foodCard(ppl) + ROLES.filter(r => ppl.some(x => (x.role || 'Sonstiges') === r)).map(r => `<div class="gear-group"><div class="eyebrow">${h(r)}</div>${ppl.filter(x => (x.role || 'Sonstiges') === r).map(x => `
    <div class="gear-row person-row" data-act="person-edit" data-id="${x.id}" style="grid-template-columns:minmax(0,1fr) auto"><div style="min-width:0"><b>${h(x.name)}</b><div class="faint">${[x.task, x.phone, x.email].filter(Boolean).map(h).join(' · ')}</div>${x.emergency ? `<div class="faint">Notfallkontakt: ${h(x.emergency)}</div>` : ''}</div>
    <div class="row" style="gap:6px">${x.role === 'Model / Darsteller' ? steckbriefPill(x) : ''}${x.role === 'Model / Darsteller' && hasSteckbrief(x) ? '' : `<button class="btn small ${x.role === 'Model / Darsteller' && !x.invited ? 'primary' : ''}" data-fx="invite" data-id="${x.id}">${x.invited ? 'Nochmal einladen' : 'Einladen'}</button>`}${x.role === 'Model / Darsteller' && x.release !== 'nicht nötig' ? (x.releaseDoc ? `<button class="btn small" data-fx="release-view" data-id="${x.id}">Einverständnis ansehen</button>` : `<button class="btn small warm" data-fx="release" data-id="${x.id}">Unterschreiben lassen</button>`) : ''}${x.role === 'Model / Darsteller' ? `<span class="pill ${x.release === 'unterschrieben' ? 'ok' : x.release === 'nicht nötig' ? '' : 'bad'}">${x.release === 'unterschrieben' ? 'Einverständnis ✓' : x.release === 'nicht nötig' ? 'nicht nötig' : 'Einverständnis fehlt'}</span>` : ''}</div></div>`).join('')}</div>`).join('');
}
const hasSteckbrief = x => !!(x.cid && (Store.get('contacts', x.cid) || {}).steckbrief);
function steckbriefPill(x) { return hasSteckbrief(x) ? '<span class="pill ok">Steckbrief ✓</span>' : `<span class="pill ${x.invited ? 'warm' : 'bad'}">${x.invited ? 'eingeladen' : 'Steckbrief fehlt'}</span>`; }
// Essen am Set: aus den Steckbriefen der Kontakte
function foodCard(ppl) {
  const rows = ppl.map(x => { const c = x.cid ? Store.get('contacts', x.cid) || {} : {}; return { name: x.name, diet: x.diet || c.diet || '', allergies: x.allergies || c.allergies || '' }; });
  const cnt = k => rows.filter(r => r.diet === k).length, open = rows.filter(r => !r.diet).length;
  const al = rows.filter(r => r.allergies && !/^(keine?|nein|-|–)$/i.test(r.allergies.trim()));
  const parts = [['alles', 'Allesesser'], ['vegetarisch', 'vegetarisch'], ['vegan', 'vegan']].filter(([k]) => cnt(k)).map(([k, l]) => `${cnt(k)}× ${l}`);
  if (open) parts.push(`${open}× noch unbekannt`);
  return `<div class="card flat food-card"><div class="eyebrow">Essen am Set</div><div><b>${parts.join(' · ')}</b></div>${al.length ? `<div class="alert" style="margin:0">Allergien: ${al.map(r => `${h(firstName(r.name))} (${h(r.allergies)})`).join(', ')}</div>` : ''}</div>`;
}
// Steckbrief einer Person: alles auf einen Blick (aus Projekt-Eintrag + Kontakt)
function personCard(id) {
  const x = Store.get('people', id); if (!x) return;
  const c = x.cid ? Store.get('contacts', x.cid) || {} : {};
  const v = k => x[k] || c[k] || '';
  const DIET = { alles: 'Allesesser', vegetarisch: 'Vegetarisch', vegan: 'Vegan' };
  const tel = v('phone'), wa = tel ? waNum(tel) : '';
  const allerg = v('allergies'), noAll = !allerg || /^(keine?|nein|-|–)$/i.test(allerg.trim());
  const isModel = x.role === 'Model / Darsteller';
  const row = (k, val, cls = '') => `<div class="pc-row ${cls}"><span>${k}</span><b>${val || '<span class="faint">noch offen</span>'}</b></div>`;
  const tasks = tasksOf(x.pid).filter(t => t.who === x.id);
  const s = openSheet(x.name || 'Person', `
    <div class="pc-head"><div class="pc-av">${h((x.name || '?').trim().charAt(0).toUpperCase())}</div><div><b>${h(x.name)}</b><div class="faint">${h([x.role, x.task].filter(Boolean).join(' · '))}</div></div><span class="spacer"></span>${isModel ? steckbriefPill(x) : ''}</div>
    ${tel ? `<div class="row" style="gap:8px"><a class="btn" href="tel:${h(tel.replace(/\s+/g, ''))}">Anrufen</a><a class="btn" href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a></div>` : ''}
    <div class="pc-grid">
      ${row('Telefon', tel ? `<span class="mono">${h(tel)}</span>` : '')}
      ${row('E-Mail', h(v('email')))}
      ${isModel ? row('Volljährig', v('adult') === 'ja' ? 'Ja, 18+' : v('adult') === 'nein' ? '<span style="color:var(--bad)">Nein – Eltern müssen unterschreiben</span>' : '') : ''}
      ${row('Essen', h(DIET[v('diet')] || ''))}
      ${row('Allergien', noAll ? (allerg ? 'keine' : '') : `<span style="color:var(--bad)">${h(allerg)}</span>`, noAll ? '' : 'warn')}
      ${row('Notfallkontakt', h(v('emergency')))}
      ${isModel ? row('Einverständnis', h(x.release === 'unterschrieben' ? 'unterschrieben ✓' : x.release === 'nicht nötig' ? 'nicht nötig' : 'fehlt noch')) : ''}
      ${tasks.length ? row('Aufgaben', tasks.map(t => (t.done ? '✓ ' : '') + h(t.text)).join('<br>')) : ''}
      ${v('note') ? row('Notiz', h(v('note'))) : ''}
    </div>
    ${isModel && !hasSteckbrief(x) ? '<p class="faint" style="margin:0">Sobald der Steckbrief zurückkommt, füllt sich diese Karte von selbst.</p>' : ''}`,
    `<button class="btn" data-act="person-edit-form" data-id="${x.id}">Bearbeiten</button><button class="btn" data-fx="invite" data-id="${x.id}">${x.invited ? 'Nochmal einladen' : 'Einladen'}</button><button class="btn primary" data-close>Fertig</button>`);
  return s;
}
function personSheet(pid, id) {
  const x = id ? Store.get('people', id) : { name: '', role: 'Model / Darsteller', task: '', phone: '', email: '', emergency: '', release: 'offen', note: '' };
  const s = openSheet(id ? x.name : 'Neue Person', `
    ${fld('Name', `<input class="inp" name="name" value="${h(x.name)}" placeholder="${id ? 'Vor- und Nachname' : 'Vorname reicht – den Rest füllt das Model selbst aus'}">`)}
    <div class="form-grid">${fld('Rolle', sel('role', x.role, ROLES))}${fld('Aufgabe', `<input class="inp" name="task" value="${h(x.task)}" placeholder="z.B. Kamera B, Styling, Hauptdarsteller">`)}</div>
    ${id ? `<div class="form-grid">${fld('Telefon', `<input class="inp mono" name="phone" value="${h(x.phone)}" inputmode="tel" placeholder="+49 …">`)}${fld('E-Mail', `<input class="inp" name="email" type="email" value="${h(x.email)}">`)}</div>` : '<p class="faint" style="margin:0">Telefon, E-Mail, Essen, Allergien und Notfallkontakt trägt das Model selbst im Steckbrief ein.</p>'}
    <details class="more"><summary>${id ? 'Mehr Optionen' : 'Doch selbst eintragen (Telefon, E-Mail …)'}</summary><div class="stack">
    ${id ? '' : `<div class="form-grid">${fld('Telefon', `<input class="inp mono" name="phone" value="" inputmode="tel" placeholder="+49 …">`)}${fld('E-Mail', `<input class="inp" name="email" type="email" value="">`)}</div>`}
    ${fld('Notfallkontakt (Name + Telefon)', `<input class="inp" name="emergency" value="${h(x.emergency)}" placeholder="z.B. Mutter, 0171 …">`)}
    ${fld('Einverständnis / Model Release', sel('release', x.release, RELEASE))}
    ${fld('Notiz', `<input class="inp" name="note" value="${h(x.note)}" placeholder="Größe, Outfit, Anreise …">`)}
    ${!id ? '<label class="row" style="gap:10px"><input type="checkbox" class="chk" name="_save" checked>Auch in den Kontakten speichern</label>' : ''}
    <p class="faint" style="margin:0">Gesundheitsdaten nur mit Zustimmung eintragen.</p></div></details>`,
    `${id ? '<button class="btn danger left" id="ps-del">Löschen</button>' : ''}<button class="btn" data-close>Abbrechen</button><button class="btn primary" id="ps-ok">Speichern</button>`);
  s.querySelector('#ps-ok').onclick = () => {
    const d = formData(s); if (!d.name) { toast('Gib einen Namen ein'); return; }
    const save = d._save; delete d._save;
    Object.assign(x, d, { pid: x.pid || pid });
    if (!id && save) { const c = Store.put('contacts', { name: x.name, role: x.role, task: x.task, phone: x.phone, email: x.email, emergency: x.emergency, note: x.note, insta: '' }, { silent: true }); x.cid = c.id; }
    const isNewModel = !id && x.role === 'Model / Darsteller';
    if (id && x.cid) { const c = Store.get('contacts', x.cid); if (c) { Object.assign(c, { name: x.name, phone: x.phone, email: x.email, emergency: x.emergency }); Store.put('contacts', c, { silent: true }); } }
    Store.put('people', x); closeSheet();
    if (isNewModel) setTimeout(() => inviteSheet(x.id), 250);
  };
  const del = s.querySelector('#ps-del');
  if (del) del.onclick = async () => { closeSheet(); if (await confirmSheet(`${x.name} aus dem Projekt löschen?`)) Store.del('people', x.id); };
}

// ---------- Packliste ----------
function tabPack(p) {
  const items = packOf(p.id);
  const done = items.filter(i => i.done).length;
  let html = `<div class="row" style="margin-bottom:10px"><h2>Packliste</h2><span class="mono faint">${done} / ${items.length} eingepackt</span><span class="spacer"></span>
    <button class="btn" data-act="pack-from-sp" data-pid="${p.id}">Aus Setplan</button><button class="btn" data-act="pack-from-gear" data-pid="${p.id}">Aus Equipment</button></div>
    ${items.length ? `<div class="bar" style="margin-bottom:16px"><span style="width:${items.length ? done / items.length * 100 : 0}%"></span></div>` : ''}
    <form class="row" data-form="pack-add" data-pid="${p.id}" style="margin-bottom:8px"><input class="inp" name="name" placeholder="Was muss mit? (z.B. NP-F Akkus)" style="flex:3;min-width:180px"><input class="inp mono" name="qty" type="number" min="1" value="1" style="width:76px" aria-label="Anzahl">${sel('cat', 'Sonstiges', GEAR_CATS, 'style="flex:1;min-width:130px" aria-label="Kategorie"')}<button class="btn primary">Hinzufügen</button></form>`;
  if (!items.length) return html + `<div class="empty" style="margin-top:12px"><h3>Packliste ist leer</h3><p>Trag Sachen ein oder übernimm sie aus dem Setplan bzw. deinem Equipment.</p></div>`;
  const groups = {};
  items.forEach(i => (groups[i.cat || 'Sonstiges'] = groups[i.cat || 'Sonstiges'] || []).push(i));
  html += GEAR_CATS.filter(c => groups[c]).map(c => `<div class="pack-group"><h3>${h(c)}</h3>${groups[c].map(i => `
    <div class="pack-item ${i.done ? 'done' : ''}"><input type="checkbox" ${i.done ? 'checked' : ''} data-act="pack-toggle" data-id="${i.id}" aria-label="Eingepackt">
    <input class="inline-inp" data-bind="pack|${i.id}|name" value="${h(i.name)}">
    <input class="inline-inp mono" type="number" min="1" data-bind="pack|${i.id}|qty" value="${h(i.qty || 1)}" aria-label="Anzahl">
    <button class="icon-btn" data-act="pack-del" data-id="${i.id}" aria-label="Entfernen">✕</button></div>`).join('')}</div>`).join('');
  return html + `<div class="row" style="margin-top:16px"><button class="btn ghost" data-act="pack-reset" data-pid="${p.id}">Alle Haken entfernen</button></div>`;
}

// ---------- Dreh-Modus ----------
// Alles, was man am Set braucht, auf einem Bildschirm: Uhr, Ampel, aktueller Shot mit Take-Knöpfen,
// nächste Shots, Ablauf, Personen zum Anrufen, Notfall.
const clockNow = () => new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
function tabSet(p) {
  const shots = shotsOf(p.id);
  const t = todayIso();
  const day = daysOf(p.id).find(d => d.date === t) || daysOf(p.id).find(d => d.date >= t) || daysOf(p.id)[0];
  const hosp = day ? hospOf(p, day) : hospOf(p, {});
  const top = `<div class="dm-top"><div class="dm-clock"><small>Jetzt</small><b id="dm-clock">${clockNow()}</b></div>${paceCard(p)}
    <div class="dm-quick"><a class="btn" href="#p/${p.id}/drehtag">Dispo</a></div></div>`;
  const w = W(p);
  if (!shots.length) return top + `<div class="empty"><h3>Erst ${w.shots} anlegen</h3><p>Hier hakst du am Set alles ab – mit Notiz.</p><a class="btn primary" href="#p/${p.id}/shots">Zur ${w.list}</a></div>`;
  let cur = Store.get('shots', UI.currentShot[p.id]);
  if (!cur || cur.pid !== p.id) cur = shots.find(s => !goodTake(p.id, s.id)) || shots[0];
  UI.currentShot[p.id] = cur.id;
  const takes = takesOf(p.id).filter(x => x.shotId === cur.id);
  const open = shots.filter(s => !goodTake(p.id, s.id));
  const idx = shots.indexOf(cur);
  const vert = p.format === '9:16';
  const running = UI.timer && UI.timer.sid === cur.id;
  const isF = shotKind(cur, p) === 'foto', nm = isF ? 'Motiv' : 'Shot';
  const meta = isF ? [cur.size, cur.outfit, (+cur.count || 1) + ' Bilder'].filter(Boolean).join(' · ') : [cur.size, cur.focal ? cur.focal + ' mm' : '', cur.move, cur.dur ? 'ca. ' + fmtSec(cur.dur) : '', cur.setup ? (/^aufbau/i.test(cur.setup) ? cur.setup : 'Aufbau ' + cur.setup) : ''].filter(Boolean).join(' · ');
  const left = `
    <div class="shot-strip">${shots.map(s => `<button class="${s.id === cur.id ? 'on' : ''} ${goodTake(p.id, s.id) ? 'ok' : ''}" data-act="set-shot" data-pid="${p.id}" data-id="${s.id}">${s.n}${goodTake(p.id, s.id) ? ' ✓' : ''}</button>`).join('')}</div>
    <div class="cur-shot">
      <div class="head"><div class="slate"><small>${isF ? 'MOTIV' : 'SHOT'}</small>${cur.n}</div><div style="flex:1;min-width:0"><h2>${h(cur.title || 'Shot')}</h2><div class="muted">${h(meta)}</div></div>${goodTake(p.id, cur.id) ? '<span class="pill ok">im Kasten</span>' : ''}</div>
      <div class="sk dm-sk" data-sketch="${cur.id}"></div>
      ${cur.desc ? `<p class="muted">${h(cur.desc)}</p>` : ''}
      ${isF ? '' : `<div class="take-now"><small>JETZT</small><b>Take ${takes.length + 1}</b>${takes.length ? `<span class="faint">${takes.filter(x => x.ok).map(x => 'Take ' + x.n + ' ✓').join(' · ') || takes.length + '× nochmal'}</span>` : ''}</div>`}
      <input class="inp" id="take-note" placeholder="${isF ? 'Notiz (optional)' : `Notiz zu Take ${takes.length + 1} (optional)`}">
      <div class="take-dock"><div class="take-btns"><button class="take-good" data-act="take" data-ok="1" data-pid="${p.id}" data-id="${cur.id}">${isF ? '✓ Im Kasten' : '✓ Take gut'}</button><button class="take-bad" data-act="take" data-ok="0" data-pid="${p.id}" data-id="${cur.id}">↻ Nochmal</button></div></div>
      <div class="row between"><button class="btn small" data-act="set-shot" data-pid="${p.id}" data-id="${(shots[idx - 1] || cur).id}" ${idx === 0 ? 'disabled' : ''}>‹ Shot ${idx > 0 ? shots[idx - 1].n : ''}</button><button class="btn small" data-act="set-shot" data-pid="${p.id}" data-id="${(shots[idx + 1] || cur).id}" ${idx === shots.length - 1 ? 'disabled' : ''}>Shot ${idx < shots.length - 1 ? shots[idx + 1].n : ''} ›</button></div>
    </div>
    <div class="card stack"><h3>${isF ? 'Versuche' : 'Takes'} von ${nm} ${cur.n}</h3>
      ${takes.length ? takes.slice().reverse().map(x => `<div class="take ${x.ok ? 'good' : ''}"><span class="tn">T${x.n}</span><input class="inline-inp" data-bind="takes|${x.id}|note" value="${h(x.note)}" placeholder="Notiz"><span class="faint mono">${x.dur ? fmtClock(x.dur) : ''}</span><button class="btn small ghost" data-act="take-flip" data-id="${x.id}" aria-label="Bewertung ändern">${x.ok ? '👍' : '👎'}</button><button class="icon-btn" data-act="take-del" data-id="${x.id}" aria-label="Take löschen">✕</button></div>`).join('') : '<p class="faint">Noch kein Take.</p>'}
    </div>`;
  const sch = day ? (day.schedule || []).filter(r => r.t || r.title).sort((a, b) => String(a.t).localeCompare(String(b.t))) : [];
  const nowM = new Date().getHours() * 60 + new Date().getMinutes();
  const curRowIdx = day && day.date === t ? sch.map(r => minutesOf(r.t)).reduce((acc, m, i) => (m != null && m <= nowM ? i : acc), -1) : -1;
  const ppl = peopleOf(p.id);
  const right = `
    <div class="card stack"><div class="row"><h3 style="flex:1">Noch offen</h3><span class="mono faint">${open.length} / ${shots.length}</span></div>
      ${open.length ? `<div class="next-shots">${open.filter(s => s.id !== cur.id).slice(0, 5).map(s => `<button data-act="set-shot" data-pid="${p.id}" data-id="${s.id}"><span class="n">${s.n}</span><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${h(s.title || 'Shot')}</span><span class="faint">${h(s.size || '')}</span></button>`).join('') || '<p class="faint">Nur noch dieser Shot.</p>'}</div>` : `<p style="color:var(--ok);font-weight:700">Alles im Kasten. ${artOf(p) === 'foto' ? 'Shooting' : 'Dreh'}schluss!</p>`}</div>
    ${sch.length ? `<div class="card stack"><h3>Ablauf${day.date === t ? ' heute' : ' · ' + fmtDate(day.date)}</h3><div class="timeline">${sch.map((r, i) => `<div class="${i === curRowIdx ? 'now' : ''}"><span class="mono">${h(r.t || '--:--')}</span><span>${h(r.title || '')}</span></div>`).join('')}</div></div>` : ''}
    ${ppl.length ? `<div class="card stack"><h3>Personen</h3><div class="ppl">${ppl.map(x => `<div class="person"><div><b>${h(x.name)}</b><div class="faint">${h(x.task || x.role || '')}</div></div>${telLink(x.phone)}</div>`).join('')}</div></div>` : ''}
    <div class="card stack sos"><h3>Nächstes Krankenhaus</h3>
      ${hosp.name ? `<div><b>${h(hosp.name)}</b>${hosp.address ? `<div class="muted">${h(hosp.address)}</div>` : ''}${hosp.phone ? telLink(hosp.phone) : ''}${hosp.info ? `<div class="faint">${h(hosp.info)}</div>` : ''}</div><a class="btn small" href="${mapsUrl((hosp.name || '') + ' ' + (hosp.address || ''))}" target="_blank" rel="noopener">Route ↗</a>` : `<a class="btn small" href="#p/${p.id}/drehtag">Krankenhaus in der Dispo eintragen</a>`}</div>`;
  return top + `<div class="split"><div class="stack">${left}</div><div class="stack">${right}</div></div>`;
}
function fmtClock(s) { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }

// ---------- Moodboard & Location ----------
function boardCards(cards) {
  return `<div class="masonry">${cards.map(c => {
    const x = `<button class="x" data-act="board-del" data-id="${c.id}" aria-label="Entfernen">✕</button>`;
    if (c.kind === 'bild') return `<div class="mcard clickable" data-act="board-view" data-id="${c.id}"><img alt="${h(c.text || 'Bild')}" data-blob="${c.blob}">${c.text ? `<div class="body">${h(c.text)}</div>` : ''}${x}</div>`;
    if (c.kind === 'link') { let host = ''; try { host = new URL(c.url).hostname.replace(/^www\./, ''); } catch (e) { } return `<div class="mcard"><a class="body" style="display:block;text-decoration:none;color:inherit" href="${/^https?:\/\//.test(c.url) ? h(c.url) : '#'}" target="_blank" rel="noopener"><b>${h(c.text || host || 'Link')}</b><div class="faint">${h(host)} ↗</div></a>${x}</div>`; }
    if (c.kind === 'farbe') return `<div class="mcard"><div class="swatch" style="background:${/^#[0-9a-f]{3,8}$/i.test(c.color) ? c.color : '#888'}"></div><div class="body mono">${h(c.color)}${c.text ? ' · ' + h(c.text) : ''}</div>${x}</div>`;
    return `<div class="mcard"><div class="body note">${h(c.text)}</div>${x}</div>`;
  }).join('')}</div>`;
}
function tabBoard(p) {
  const sec = UI.boardSection;
  const all = boardOf(p.id);
  const cards = sec === 'Alle' ? all : all.filter(c => (c.section || 'Sonstiges') === sec);
  return `<div class="row" style="margin-bottom:14px"><div class="chips">${['Alle', ...SECTIONS].map(s => `<button class="chip ${sec === s ? 'on' : ''}" data-act="board-sec" data-v="${h(s)}">${h(s)}</button>`).join('')}</div><span class="spacer"></span>
    <button class="btn" data-act="board-add" data-kind="bild" data-pid="${p.id}">+ Bilder</button><button class="btn" data-act="board-add" data-kind="link" data-pid="${p.id}">+ Link</button><button class="btn" data-act="board-add" data-kind="notiz" data-pid="${p.id}">+ Notiz</button><button class="btn" data-act="board-add" data-kind="farbe" data-pid="${p.id}">+ Farbe</button></div>
    ${cards.length ? boardCards(cards) : `<div class="empty"><h3>Sammle hier den Look</h3><p>Bilder, Links zu Referenz-Videos, Notizen und Farben – sortiert nach Look, Location und Outfit.</p></div>`}`;
}
function boardAddSheet(pid, kind, fixedSection) {
  const section = fixedSection || (UI.boardSection === 'Alle' ? 'Look' : UI.boardSection);
  if (kind === 'bild') { pickImages(true, ids => { ids.forEach(b => Store.put('board', { pid, kind: 'bild', blob: b, section, text: '' }, { silent: true })); Store.emit('board'); toast(`${ids.length} Bild${ids.length === 1 ? '' : 'er'} hinzugefügt`); }); return; }
  const secSel = fixedSection ? '' : fld('Bereich', sel('section', section, SECTIONS));
  const body = kind === 'link' ? fld('Link (TikTok, Instagram, YouTube …)', `<input class="inp" name="url" type="url" placeholder="https://…">`) + fld('Titel', `<input class="inp" name="text" placeholder="Was ist daran gut?">`)
    : kind === 'farbe' ? `<div class="form-grid">${fld('Farbe', `<input class="inp" name="color" type="color" value="#c9781d" style="padding:2px;height:44px">`)}${fld('Name', `<input class="inp" name="text" placeholder="Hoodie-Grün">`)}</div>`
      : fld('Notiz', `<textarea class="inp" name="text" placeholder="Stimmung, Idee, Satz …"></textarea>`);
  const s = openSheet({ link: 'Link hinzufügen', farbe: 'Farbe hinzufügen', notiz: 'Notiz hinzufügen' }[kind], body + secSel, `<button class="btn" data-close>Abbrechen</button><button class="btn primary" id="ba-ok">Hinzufügen</button>`);
  s.querySelector('#ba-ok').onclick = () => {
    const d = formData(s);
    if (kind === 'link' && !/^https?:\/\//.test(d.url || '')) { toast('Link muss mit https:// beginnen'); return; }
    if (kind === 'notiz' && !d.text) { toast('Schreib etwas in die Notiz'); return; }
    Store.put('board', { pid, kind, section: d.section || section, text: d.text || '', url: d.url || '', color: d.color || '' });
    closeSheet();
  };
}
function tabLocation(p) {
  const l = p.loc || {};
  const b = f => `data-bind="projects|${p.id}|loc.${f}"`;
  const photos = boardOf(p.id).filter(c => c.section === 'Location');
  return locationPickerCard(p) + `<div class="grid2">
    <div class="card stack"><h2>Ort</h2>
      ${fld('Adresse', `<input class="inp" ${b('address')} value="${h(l.address)}" placeholder="Straße, Ort">`)}
      ${l.address ? `<div><a class="btn small" href="${mapsUrl(l.address)}" target="_blank" rel="noopener">In Google Maps öffnen ↗</a></div>` : ''}
      ${fld('Ansprechpartner vor Ort', `<input class="inp" ${b('contact')} value="${h(l.contact)}" placeholder="Name, Telefon">`)}
      ${fld('Zugang & Parken', `<input class="inp" ${b('parking')} value="${h(l.parking)}">`)}
      ${fld('Hinweise für Models & Helfer', `<input class="inp" ${b('guest')} value="${h(l.guest)}" placeholder="z.B. keine Heizung – warm anziehen">`)}
    </div>
    <div class="card stack"><h2>Technik vor Ort</h2>
      ${fld('Strom & Steckdosen', `<input class="inp" ${b('power')} value="${h(l.power)}" placeholder="z.B. 2 Steckdosen an der Fensterwand">`)}
      ${fld('Licht & Sonne', `<input class="inp" ${b('light')} value="${h(l.light)}" placeholder="Fenster nach Westen, ab 15 Uhr Sonne">`)}
      ${fld('Maße & Notizen', `<textarea class="inp" ${b('notes')} placeholder="Raum 5,00 × 4,00 m, Decke 2,60 m …">${h(l.notes)}</textarea>`)}
    </div></div>
    <div class="row" style="margin:22px 0 12px"><h2>Fotos vom Ort</h2><span class="spacer"></span><button class="btn" data-act="loc-photo" data-pid="${p.id}">+ Fotos</button></div>
    ${photos.length ? boardCards(photos) : `<div class="empty"><h3>Noch keine Fotos</h3><p>Beim Location-Check abfotografieren: Wände, Fenster, Steckdosen, Ecken.</p></div>`}`;
}

// ======================================================================
// REFERENZEN
// ======================================================================
const LIB = [['ideen', 'Ideen'], ['kontakte', 'Kontakte'], ['orte', 'Locations'], ['refs', 'Referenzen'], ['musik', 'Musik'], ['gear', 'Equipment']];
function viewLib(sub) {
  const body = { ideen: viewIdeas, kontakte: viewContacts, orte: viewLocations, refs: viewRefs, musik: viewMusic, gear: viewGear }[sub] || viewIdeas;
  return `<div class="page-head"><div><div class="eyebrow">Für alle Projekte</div><h1>Bibliothek</h1></div>${infoBtn(sub)}</div>
    <div class="chips" style="margin:-8px 0 20px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none">${LIB.map(([k, l]) => `<a class="chip ${sub === k ? 'on' : ''}" href="#lib/${k}" style="text-decoration:none">${l}</a>`).join('')}</div>` + body();
}
function viewRefs() {
  const all = Store.all('refs').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const tags = [...new Set(all.flatMap(r => r.tags || []))].sort();
  const q = UI.refQuery.toLowerCase(), t = UI.refTag;
  const list = all.filter(r => (!t || (r.tags || []).includes(t)) && (!q || (r.title + ' ' + (r.tags || []).join(' ') + ' ' + (r.note || '')).toLowerCase().includes(q)));
  return `<div class="sec-head"><h2>Referenzen</h2><button class="btn primary" data-act="ref-add">+ Bilder</button></div>
    <div class="row" style="margin-bottom:12px"><input class="inp" id="ref-q" placeholder="Suchen: Gegenlicht, Neon, Low Key …" value="${h(UI.refQuery)}" style="max-width:360px"></div>
    ${tags.length ? `<div class="chips" style="margin-bottom:16px"><button class="chip ${!t ? 'on' : ''}" data-act="ref-tag" data-v="">Alle</button>${tags.map(x => `<button class="chip ${t === x ? 'on' : ''}" data-act="ref-tag" data-v="${h(x)}">${h(x)}</button>`).join('')}</div>` : ''}
    ${list.length ? `<div class="masonry">${list.map(r => `<div class="mcard clickable" data-act="ref-edit" data-id="${r.id}"><img alt="${h(r.title || 'Referenz')}" data-blob="${r.blob}">${r.title ? `<div class="body"><b>${h(r.title)}</b></div>` : ''}${(r.tags || []).length ? `<div class="tagline">${r.tags.map(x => `<span class="pill">${h(x)}</span>`).join('')}</div>` : ''}</div>`).join('')}</div>`
      : `<div class="empty"><h3>${all.length ? 'Nichts gefunden' : 'Noch keine Referenzen'}</h3>${all.length ? '' : '<p>Screenshots aus Filmen, Reels oder eigene Fotos hochladen und mit Schlagworten versehen.</p><button class="btn primary" data-act="ref-add">Bilder hinzufügen</button>'}</div>`}`;
}
function refSheet(id) {
  const r = Store.get('refs', id); if (!r) return;
  const ps = projects().filter(p => p.status !== 'fertig');
  const s = openSheet('Referenz', `<img data-blob="${r.blob}" alt="" style="width:100%;border-radius:8px;background:var(--surface-2);min-height:120px">
    ${fld('Titel', `<input class="inp" name="title" value="${h(r.title)}" placeholder="Film / Account / was ist gut daran">`)}
    ${fld('Schlagworte (mit Komma trennen)', `<input class="inp" name="tags" value="${h((r.tags || []).join(', '))}" placeholder="Gegenlicht, Neon, Nah">`)}
    ${fld('Notiz', `<textarea class="inp" name="note">${h(r.note)}</textarea>`)}
    ${ps.length ? `<div class="card flat stack"><h3>In ein Moodboard legen</h3><div class="form-grid">${fld('Projekt', sel('_pid', ps[0].id, ps.map(p => [p.id, p.name])))}${fld('Bereich', sel('_sec', 'Look', SECTIONS))}</div><div><button class="btn small" id="ref-to-board" type="button">Hinzufügen</button></div></div>` : ''}`,
    `<button class="btn danger left" id="ref-del">Löschen</button><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="ref-ok">Speichern</button>`);
  hydrate(s);
  s.querySelector('#ref-ok').onclick = () => { const d = formData(s); Object.assign(r, { title: d.title, note: d.note, tags: d.tags.split(',').map(x => x.trim()).filter(Boolean) }); Store.put('refs', r); closeSheet(); };
  const tb = s.querySelector('#ref-to-board');
  if (tb) tb.onclick = () => { const d = formData(s); Store.put('board', { pid: d._pid, kind: 'bild', blob: r.blob, section: d._sec, text: d.title || r.title || '' }, { silent: true }); toast('Ins Moodboard gelegt'); };
  s.querySelector('#ref-del').onclick = async () => { closeSheet(); if (await confirmSheet('Diese Referenz löschen?')) Store.del('refs', r.id); };
}

// ======================================================================
// EQUIPMENT
// ======================================================================
function viewGear() {
  const all = Store.all('gear');
  const lent = all.filter(g => g.lentTo);
  const groups = {};
  all.forEach(g => (groups[g.cat || 'Sonstiges'] = groups[g.cat || 'Sonstiges'] || []).push(g));
  return `<div class="sec-head"><h2>Equipment</h2><button class="btn primary" data-act="gear-new">+ Teil</button></div>${lent.length ? `<div class="alert" style="margin-bottom:14px">Verliehen: ${lent.map(g => h(g.name) + ' → ' + h(g.lentTo)).join(', ')}</div>` : ''}
    ${all.length ? GEAR_CATS.filter(c => groups[c]).map(c => `<div class="gear-group"><div class="eyebrow">${h(c)} · ${groups[c].length}</div>${groups[c].sort((a, b) => a.name.localeCompare(b.name)).map(g => `
      <div class="gear-row" data-act="gear-edit" data-id="${g.id}"><span class="qty">${g.qty || 1}×</span><div style="min-width:0"><b>${h(g.name)}</b>${g.note ? `<div class="faint">${h(g.note)}</div>` : ''}</div>
      <div class="row" style="gap:6px">${g.lentTo ? `<span class="pill bad">verliehen an ${h(g.lentTo)}${g.lentSince ? ' seit ' + fmtDate(g.lentSince, false) : ''}</span>` : ''}${g.cat === 'Licht' && g.lux ? `<span class="pill warm">${num(g.lux)} lx @ 1 m</span>` : ''}${g.cat === 'Licht' && g.kind ? `<span class="pill">${h(LIGHT_KINDS[g.kind] || '')}</span>` : ''}</div></div>`).join('')}</div>`).join('')
      : `<div class="empty"><h3>Dein Equipment fehlt noch</h3><p>Sobald deine Fotos da sind, trage ich hier alles ein. Du kannst auch selbst anfangen.</p><button class="btn primary" data-act="gear-new">Erstes Teil eintragen</button></div>`}`;
}
function gearSheet(id) {
  const g = id ? Store.get('gear', id) : { name: '', cat: 'Licht', qty: 1, note: '', kind: 'spot', spread: 55, lux: null, cct: 5600, len: 0 };
  const s = openSheet(id ? g.name : 'Neues Equipment', `
    ${fld('Name / Modell', `<input class="inp" name="name" value="${h(g.name)}" placeholder="Sony A6700, Amaran 200d …">`)}
    <div class="form-grid">${fld('Kategorie', sel('cat', g.cat, GEAR_CATS, 'id="g-cat"'))}${fld('Anzahl', `<input class="inp" type="number" name="qty" min="1" value="${h(g.qty || 1)}">`)}</div>
    <div class="card flat stack" id="g-light" ${g.cat === 'Licht' ? '' : 'hidden'}><h3>Lichtwerte (für den Setplan)</h3>
      <div class="form-grid">${fld('Bauform', sel('kind', g.kind || 'spot', Object.entries(LIGHT_KINDS)))}${fld('Lux auf 1 m', `<input class="inp" type="number" name="lux" min="0" step="10" value="${h(g.lux ?? '')}" placeholder="aus dem Datenblatt">`)}</div>
      <div class="form-grid">${fld('Abstrahlwinkel (°)', `<input class="inp" type="number" name="spread" min="5" max="360" value="${h(g.spread || 55)}">`)}${fld('Farbtemperatur (K)', `<input class="inp" type="number" name="cct" min="2000" max="10000" step="100" value="${h(g.cct || 5600)}">`)}</div>
      ${fld('Größe (Softbox/Panel/Stab, cm)', `<input class="inp" type="number" name="len" min="0" value="${h(g.len || 0)}">`)}
    </div>
    <div class="form-grid">${fld('Verliehen an', `<input class="inp" name="lentTo" value="${h(g.lentTo)}" placeholder="leer = bei dir">`)}${fld('Seit', `<input class="inp" type="date" name="lentSince" value="${h(g.lentSince)}">`)}</div>
    ${fld('Notiz', `<input class="inp" name="note" value="${h(g.note)}" placeholder="Seriennummer, Zustand, geliehen von …">`)}`,
    `${id ? '<button class="btn danger left" id="g-del">Löschen</button>' : ''}<button class="btn" data-close>Abbrechen</button><button class="btn primary" id="g-ok">Speichern</button>`);
  s.querySelector('#g-cat').onchange = e => { s.querySelector('#g-light').hidden = e.target.value !== 'Licht'; };
  s.querySelector('#g-ok').onclick = () => {
    const d = formData(s);
    if (!d.name) { toast('Gib einen Namen ein'); return; }
    Object.assign(g, d); Store.put('gear', g); closeSheet();
  };
  const del = s.querySelector('#g-del');
  if (del) del.onclick = async () => { closeSheet(); if (await confirmSheet(`„${g.name}“ löschen?`)) Store.del('gear', g.id); };
}

// ======================================================================
// MEHR
// ======================================================================
function viewMore() {
  const th = localStorageGet('gundi.theme') || 'system';
  const owner = localStorageGet('gundi.owner') || '', phone = localStorageGet('gundi.ownerPhone') || '';
  const angaben = `<div class="form-grid">${fld('Absender', `<input class="inp" data-ls="gundi.owner" value="${h(owner)}" placeholder="Exakt Clothing">`)}${fld('Telefon (für Rückfragen der Models)', `<input class="inp mono" data-ls="gundi.ownerPhone" value="${h(phone)}" inputmode="tel" placeholder="0179 …">`)}</div>`;
  const last = localStorageGet('gundi.lastBackup');
  return `<div class="page-head"><h1>Mehr</h1></div><div class="stack" style="max-width:720px">
    ${canManage() ? sbAccountCard() : ''}
    ${owner && phone
      ? `<details class="card more-fold angaben"><summary><b>Deine Angaben</b><span class="faint">${h(owner)} · ${h(phone)}</span></summary><div style="margin-top:12px">${angaben}</div></details>`
      : `<div class="card stack angaben"><h2>Deine Angaben</h2><p class="faint" style="margin:0">Stehen in jeder Einladung an Models.</p>${angaben}</div>`}
    <div class="card stack"><h2>Hilfe</h2><div class="row"><a class="btn" href="#hilfe">Fragen & Antworten</a><button class="btn" data-fx="tour" data-v="team">▶ Tutorial</button><button class="btn" data-act="tips-toggle">${localStorageGet('gundi.tips') === 'off' ? 'Kurz-Tipps an' : 'Kurz-Tipps neu zeigen'}</button></div></div>
    ${canManage() ? `<div class="card stack"><h2>Zugänge</h2><div class="row"><a class="btn" href="#zugang">Codes für Moritz & Models</a><button class="btn" data-fx="preview-model">Als Model ansehen</button>${isChef() && syncReady() ? '<button class="btn" data-act="sync-code">Moritz freischalten</button>' : ''}</div></div>` : ''}
    <div class="card stack"><h2>Sichern</h2><p class="faint" style="margin:0">${syncReady() ? 'Projekte liegen zusätzlich im Team-Speicher.' : 'Projekte liegen nur auf diesem Gerät.'} Letzte Sicherung: <b>${last ? new Date(+last).toLocaleDateString('de-DE') : 'noch nie'}</b></p><div class="row"><button class="btn primary" data-act="backup">Jetzt sichern</button><button class="btn ghost" data-act="restore">Sicherung öffnen …</button></div><p class="faint" id="storage-info" style="margin:0"></p></div>
    <details class="card more-fold"><summary><b>Weitere Einstellungen</b><span class="faint">Darstellung, Link einfügen</span></summary><div class="stack" style="margin-top:12px">
      <div><h3 style="margin:0 0 6px">Darstellung</h3><div class="seg">${[['system', 'Wie das Gerät'], ['light', 'Hell'], ['dark', 'Dunkel']].map(([k, l]) => `<button class="${th === k ? 'on' : ''}" data-act="theme" data-v="${k}">${l}</button>`).join('')}</div></div>
      <div><h3 style="margin:0 0 6px">Link einfügen</h3><p class="faint" style="margin:0 0 6px">Falls sich ein Link in Safari statt in der App geöffnet hat.</p><form class="row" data-form="paste-link"><input class="inp" name="link" placeholder="https://…gundi/#…" style="flex:1;min-width:200px"><button class="btn">Öffnen</button></form></div>
    </div></details>
    ${installCard()}
    <p class="faint">Angemeldet als ${canManage() ? `<b>${ROLE_LABEL[getRole()]}${myName() ? ' (' + h(myName()) + ')' : ''}</b>${isChef() ? ' · <a href="#" data-fx="upgrade">Code eingeben</a>' : ' · <a href="#" data-act="my-name">Name ändern</a>'}` : ROLE_LABEL[getRole()] || '–'}</p>
    <div class="row"><span class="faint">Version ${APP_VERSION}${Store.persistent ? '' : ' · <b style="color:var(--danger,#c33)">Speicher nicht verfügbar</b>'}</span><button class="btn small ghost" data-act="update-now">Nach Update suchen</button></div></div>`;
}
function localStorageGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function localStorageSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
function applyTheme() {
  const t = localStorageGet('gundi.theme') || 'system';
  if (t === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  const fr = $('#sp-frame'); if (fr && fr.contentWindow) fr.contentWindow.postMessage({ type: 'sp-theme', theme: themeIsDark() ? 'dunkel' : 'hell' }, '*');
}
// Datei speichern: auf iPhone/iPad über das Teilen-Menü (In Dateien sichern, AirDrop …), sonst normaler Download
async function download(name, blob) {
  const touch = matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare) {
    try {
      const file = new File([blob], name, { type: blob.type || 'application/octet-stream' });
      if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return true; }
    } catch (e) { if (e && e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  return true;
}

// ======================================================================
// Beispielprojekt
// ======================================================================
function loadDemo() {
  const d = new Date(); d.setDate(d.getDate() + 6);
  const date = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const p = Store.put('projects', { name: 'Beispiel: Hoodie-Drop', demo: true, type: 'exakt', date, format: '9:16', status: 'planung', idea: 'Beispielprojekt zum Ausprobieren – kann gelöscht werden.', notes: '', loc: { address: '', power: '2 Steckdosen an der Fensterwand', light: 'Fenster nach Westen' } }, { silent: true });
  [['Hoodie fliegt ins Bild', 'Nah', 35, 'Statisch', 2], ['Anziehen vor dem Spiegel', 'Halbnah', 24, 'Gimbal', 4], ['Detail Stick auf der Brust', 'Detail', 90, 'Slider', 1.5], ['Laufen Richtung Kamera', 'Totale', 18, 'Handheld', 3]]
    .forEach(([title, size, focal, move, dur], i) => Store.put('shots', { pid: p.id, n: i + 1, title, size, focal, move, dur, sound: 'Musik', setup: i < 2 ? 'Aufbau A' : 'Aufbau B', status: 'offen', desc: '',
      sb: [{ persons: 1, pose: 'steht', pos: 'mitte', motion: 'runter', cam: '', rig: 'Stativ' }, { persons: 1, pose: 'steht', pos: 'links', motion: '', cam: 'ran', rig: 'Gimbal' }, { persons: 1, pose: 'steht', pos: 'mitte', motion: '', cam: 'zoom-rein', rig: 'Slider' }, { persons: 1, pose: 'geht', pos: 'mitte', motion: 'hin', cam: 'raus', rig: 'Hand' }][i] }, { silent: true }));
  Store.put('days', { pid: p.id, date, call: '10:00', wrap: '15:00', place: 'Studio', address: '', schedule: [{ t: '10:00', title: 'Ankommen, Aufbau A' }, { t: '10:45', title: 'Shot 1 und 2' }, { t: '12:30', title: 'Umbau auf Aufbau B, Pause' }, { t: '13:30', title: 'Shot 3 und 4' }], contacts: [], notes: 'Outfits in Tüten mitbringen, keine Logos außer Exakt.' }, { silent: true });
  Store.put('people', { pid: p.id, name: 'Model (Beispiel)', role: 'Model / Darsteller', task: 'Hauptdarsteller', phone: '', email: '', emergency: '', release: 'offen', note: '' }, { silent: true });
  Store.put('people', { pid: p.id, name: 'Kamera (Beispiel)', role: 'Crew', task: 'Kamera, Licht, Schnitt', phone: '', email: '', emergency: '', release: 'nicht nötig', note: '' }, { silent: true });
  [['Sony A6700', 'Kamera'], ['NP-F Akkus', 'Strom & Akkus'], ['Gimbal', 'Stativ & Grip'], ['Hoodies (3 Farben)', 'Sonstiges']].forEach(([name, cat]) => Store.put('pack', { pid: p.id, name, cat, qty: 1, done: false }, { silent: true }));
  Store.put('board', { pid: p.id, kind: 'notiz', section: 'Look', text: 'Warmes Kunstlicht gegen kühles Fensterlicht.' }, { silent: true });
  Store.put('board', { pid: p.id, kind: 'farbe', section: 'Look', color: '#c9781d', text: 'Tungsten' }, { silent: true });
  Store.emit('*');
  go(`#p/${p.id}/ueberblick`);
}

// ======================================================================
// Ereignisse
// ======================================================================
const bindTimers = new Map();
function bindValue(el) {
  const [col, id, path] = el.dataset.bind.split('|');
  const doc = Store.get(col, id); if (!doc) return;
  let v = el.type === 'number' ? (el.value === '' ? null : parseFloat(el.value)) : el.type === 'checkbox' ? el.checked : el.value;
  if (getPath(doc, path) === v) return;
  setPath(doc, path, v);
  Store.put(col, doc, { silent: true });
  return doc;
}
function onInput(e) {
  const el = e.target;
  if (el.id === 'ref-q') { UI.refQuery = el.value; clearTimeout(bindTimers.get('refq')); bindTimers.set('refq', setTimeout(() => { const pos = el.selectionStart; render(); const n = $('#ref-q'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 250)); return; }
  if (!el.dataset.bind || el.tagName === 'SELECT' || el.type === 'date' || el.type === 'checkbox') return;
  clearTimeout(bindTimers.get(el)); bindTimers.set(el, setTimeout(() => bindValue(el), 400));
}
function onChange(e) {
  const el = e.target;
  if (!el.dataset.bind) return;
  clearTimeout(bindTimers.get(el));
  bindValue(el);
  if (el.dataset.rerender === 'nav') renderNav();
  else if (el.dataset.rerender) render();
}

async function onClick(e) {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const a = b.dataset.act, id = b.dataset.id, pid = b.dataset.pid;
  if (b.tagName !== 'INPUT') e.preventDefault();
  switch (a) {
    case 'new-project': newProjectSheet(); break;
    case 'sp-full': { const on = !document.body.classList.contains('sp-full'); document.body.classList.toggle('sp-full', on); b.textContent = on ? '✕ Schließen' : '⤢ Vollbild'; setTimeout(() => { const f = document.querySelector('#sp-frame'); if (f) f.contentWindow.dispatchEvent(new Event('resize')); }, 60); break; }
    case 'sb-pdf': storyboardPdf(project(pid)); break;
    case 'proj-finish': { e.preventDefault(); const m = (b.getAttribute('href') || '').match(/#p\/([^/]+)/); if (m) projFinish(project(m[1])); break; }
    case 'open-idea': {
      if (!location.hash.endsWith('/ueberblick')) { go(b.getAttribute('href')); await new Promise(r => setTimeout(r, 200)); }
      const d = document.querySelector('details.more'); if (d) d.open = true;
      const ta = document.querySelector('[data-bind$="|idea"]'); if (ta) { ta.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => ta.focus(), 250); }
      break;
    }
    case 'demo': loadDemo(); break;
    case 'proj-filter': UI.projFilter = b.dataset.v; render(); break;
    case 'cal': UI.calMonth = b.dataset.v === '0' ? 0 : (UI.calMonth || 0) + Number(b.dataset.v); render(); break;
    case 'lib': go('#lib/' + b.dataset.v); break;
    case 'step': go(b.dataset.v); break;
    case 'proj-menu': {
      const p = project(id); if (!p) break;
      const s = openSheet(p.name, `<div class="stack" style="gap:10px">
        <button class="btn" id="pm-ren" style="justify-content:flex-start">✎ Umbenennen</button>
        <button class="btn" id="pm-dup" style="justify-content:flex-start">⧉ Duplizieren</button>
        <button class="btn" id="pm-fin" style="justify-content:flex-start">${p.status === 'fertig' ? '↺ Wieder öffnen' : '✓ Projekt abschließen'}</button>
        <button class="btn danger" id="pm-del" style="justify-content:flex-start">🗑 Projekt löschen</button></div>`, `<button class="btn" data-close>Schließen</button>`);
      s.querySelector('#pm-ren').onclick = () => {
        closeSheet();
        const r = openSheet('Umbenennen', fld('Name', `<input class="inp" name="name" value="${h(p.name)}">`), `<button class="btn" data-close>Abbrechen</button><button class="btn primary" id="pm-ok">Speichern</button>`);
        const inp = r.querySelector('[name=name]'); setTimeout(() => { inp.focus(); inp.select(); }, 50);
        const save = () => { const v = inp.value.trim(); if (!v) { toast('Gib dem Projekt einen Namen'); return; } p.name = v; Store.put('projects', p); closeSheet(); toast('Umbenannt'); };
        r.querySelector('#pm-ok').onclick = save; inp.onkeydown = e2 => { if (e2.key === 'Enter') save(); };
      };
      s.querySelector('#pm-fin').onclick = () => { closeSheet(); projFinish(p); };
      s.querySelector('#pm-dup').onclick = () => { closeSheet(); const fake = document.createElement('button'); fake.dataset.act = 'dup-project'; fake.dataset.id = id; document.body.appendChild(fake); fake.click(); fake.remove(); };
      s.querySelector('#pm-del').onclick = () => { closeSheet(); const fake = document.createElement('button'); fake.dataset.act = 'del-project'; fake.dataset.id = id; document.body.appendChild(fake); fake.click(); fake.remove(); };
      break;
    }
    case 'del-project': {
      const p = project(id);
      if (!(await confirmSheet(`„${p.name}“ mit allen Shots, Drehtagen, Packliste, Takes und Moodboard löschen? Das lässt sich nicht rückgängig machen.`))) break;
      for (const col of ['shots', 'days', 'pack', 'takes', 'board', 'people', 'checks', 'cards', 'deliv', 'tasks', 'posts', 'time']) Store.where(col, 'pid', id).forEach(d => Store.del(col, d.id, { silent: true }));
      Store.del('setplans', id, { silent: true }); Store.del('projects', id, { silent: true });
      go('#projekte'); toast('Projekt gelöscht'); break;
    }
    case 'dup-project': {
      const p = project(id); const np = Store.put('projects', { ...p, id: null, createdAt: null, name: p.name + ' (Kopie)', status: 'planung' }, { silent: true });
      shotsOf(id).forEach(s => Store.put('shots', { ...s, id: null, createdAt: null, pid: np.id, status: 'offen' }, { silent: true }));
      daysOf(id).forEach(d => Store.put('days', { ...deepClone(d), id: null, createdAt: null, pid: np.id }, { silent: true }));
      packOf(id).forEach(i => Store.put('pack', { ...i, id: null, createdAt: null, pid: np.id, done: false }, { silent: true }));
      boardOf(id).forEach(c => Store.put('board', { ...c, id: null, createdAt: null, pid: np.id }, { silent: true }));
      peopleOf(id).forEach(x => Store.put('people', { ...x, id: null, createdAt: null, pid: np.id, release: x.release === 'nicht nötig' ? x.release : 'offen', releaseDoc: null }, { silent: true }));
      checksOf(id).forEach(c => Store.put('checks', { ...c, id: null, createdAt: null, pid: np.id, done: false }, { silent: true }));
      const sp = setplanOf(id); if (sp) Store.put('setplans', { id: np.id, pid: np.id, data: deepClone(sp) }, { silent: true });
      Store.emit('*'); go(`#p/${np.id}/ueberblick`); toast('Projekt dupliziert'); break;
    }
    case 'shot-filter': UI.shotFilter = b.dataset.v; render(); break;
    case 'shot-view': UI.shotView = b.dataset.v; render(); break;
    case 'new-shot': shotSheet(pid); break;
    case 'edit-shot': if (!e.target.closest('[data-act="toggle-shot"], .order-btns')) shotSheet(Store.get('shots', id).pid, id); break;
    case 'toggle-shot': { e.stopPropagation(); const s = Store.get('shots', id); const done = goodTake(s.pid, s.id) || s.status === 'gedreht'; if (done && goodTake(s.pid, s.id)) { toast('Hat einen guten Take – im Bereich „Am Set“ ändern'); break; } s.status = done ? 'offen' : 'gedreht'; Store.put('shots', s); break; }
    case 'shot-up': e.stopPropagation(); moveShot(id, -1); break;
    case 'shot-down': e.stopPropagation(); moveShot(id, 1); break;
    case 'new-day': { const p = project(pid); const nd = Store.put('days', { pid, date: daysOf(pid).length ? '' : (p.date || ''), call: '', wrap: '', place: (p.loc || {}).address ? '' : '', address: (p.loc || {}).address || '', schedule: [{ t: '', title: '' }], contacts: [], notes: '' }, { silent: true }); UI.dayEdit = nd.id; render(); break; }
    case 'day-edit': UI.dayEdit = id; render(); break;
    case 'day-done': UI.dayEdit = null; render(); break;
    case 'person-new': personSheet(pid, null); break;
    case 'person-edit': personCard(id); break;
    case 'person-edit-form': closeSheet(); setTimeout(() => personSheet(null, id), 50); break;
    case 'day-weather': {
      const d = Store.get('days', id); b.disabled = true; b.textContent = 'Lade Wetter …';
      try { const g = await dayGeo(d); d.weather = await fetchWeather(g, d.date); Store.put('days', d); toast('Wetter geladen'); }
      catch (err) { toast('Wetter nicht verfügbar: ' + err.message); b.disabled = false; b.textContent = 'Wetter laden'; }
      break;
    }
    case 'day-hospital': {
      const d = Store.get('days', id); b.disabled = true; b.textContent = 'Suche …';
      try {
        const g = await dayGeo(d); const list = await findHospitals(g);
        if (!list.length) { toast('Kein Krankenhaus im Umkreis von 30 km gefunden'); b.disabled = false; b.textContent = 'Nächstes Krankenhaus suchen'; break; }
        const s = openSheet('Nächstes Krankenhaus', `<p class="muted" style="margin:0">Aus OpenStreetMap, sortiert: Notaufnahme zuerst, dann Entfernung (Luftlinie). Bitte kurz gegenprüfen.</p>` + list.map((x, i) => `<button class="gear-row" style="width:100%;text-align:left;grid-template-columns:minmax(0,1fr) auto" data-pick="${i}"><div style="min-width:0"><b>${h(x.name)}</b><div class="faint">${h(x.address || 'Adresse fehlt in OSM')}${x.phone ? ' · ' + h(x.phone) : ''}</div></div><div class="row" style="gap:6px">${x.emergency ? '<span class="pill bad">Notaufnahme</span>' : ''}<span class="pill">${num(x.dist, 1)} km</span></div></button>`).join(''));
        s.querySelectorAll('[data-pick]').forEach(btn => btn.onclick = () => { const x = list[+btn.dataset.pick]; d.hospital = { name: x.name, address: x.address, phone: x.phone, dist: x.dist }; Store.put('days', d); closeSheet(); toast('Krankenhaus eingetragen'); });
      } catch (err) { toast('Suche fehlgeschlagen: ' + err.message); b.disabled = false; b.textContent = 'Nächstes Krankenhaus suchen'; }
      break;
    }
    case 'del-day': if (await confirmSheet('Diesen Drehtag löschen?')) Store.del('days', id); break;
    case 'add-row': { const d = Store.get('days', id); (d[b.dataset.list] = d[b.dataset.list] || []).push(b.dataset.list === 'schedule' ? { t: '', title: '' } : { name: '', role: '', phone: '' }); Store.put('days', d); break; }
    case 'del-row': { const d = Store.get('days', id); d[b.dataset.list].splice(+b.dataset.i, 1); Store.put('days', d); break; }
    case 'copy-dispo': {
      const txt = dispoText(Store.get('days', id));
      try { await navigator.clipboard.writeText(txt); toast('Tagesdispo kopiert – in WhatsApp einfügen'); }
      catch (err) { openSheet('Tagesdispo', `<textarea class="inp" style="min-height:300px" readonly>${h(txt)}</textarea><p class="faint" style="margin:0">Text markieren und kopieren.</p>`); }
      break;
    }
    case 'pack-toggle': { const i = Store.get('pack', id); i.done = !i.done; Store.put('pack', i); break; }
    case 'pack-del': Store.del('pack', id); break;
    case 'pack-reset': packOf(pid).forEach(i => { if (i.done) { i.done = false; Store.put('pack', i, { silent: true }); } }); Store.emit('pack'); break;
    case 'pack-from-sp': {
      const list = spGear(setplanOf(pid));
      if (!list.length) { toast('Im Setplan steht noch nichts'); break; }
      const have = new Set(packOf(pid).map(i => i.name.toLowerCase()));
      let n = 0; list.forEach(g => { if (!have.has(g.name.toLowerCase())) { Store.put('pack', { pid, name: g.name, cat: g.cat, qty: g.qty, done: false }, { silent: true }); n++; } });
      Store.emit('pack'); toast(n ? `${n} Teile aus dem Setplan übernommen` : 'Alles aus dem Setplan steht schon drin'); break;
    }
    case 'pack-from-gear': {
      const gear = Store.all('gear').sort((x, y) => x.name.localeCompare(y.name));
      if (!gear.length) { toast('Trag erst dein Equipment ein'); break; }
      const have = new Set(packOf(pid).map(i => i.name.toLowerCase()));
      const s = openSheet('Aus Equipment übernehmen', GEAR_CATS.filter(c => gear.some(g => g.cat === c)).map(c => `<div><div class="eyebrow">${h(c)}</div>${gear.filter(g => g.cat === c).map(g => `<label class="row" style="padding:5px 0;gap:10px"><input type="checkbox" value="${g.id}" ${have.has(g.name.toLowerCase()) ? 'disabled checked' : ''} style="width:20px;height:20px">${h(g.name)}<span class="faint">${g.qty || 1}×</span></label>`).join('')}</div>`).join(''),
        `<button class="btn" data-close>Abbrechen</button><button class="btn primary" id="pg-ok">Übernehmen</button>`);
      s.querySelector('#pg-ok').onclick = () => {
        [...s.querySelectorAll('input[type=checkbox]:checked:not(:disabled)')].forEach(cb => { const g = Store.get('gear', cb.value); Store.put('pack', { pid, name: g.name, cat: g.cat, qty: g.qty || 1, done: false }, { silent: true }); });
        Store.emit('pack'); closeSheet();
      };
      break;
    }
    case 'set-shot': UI.currentShot[pid] = id; render(); break;
    case 'take': {
      const n = takesOf(pid).filter(t => t.shotId === id).length + 1;
      const note = ($('#take-note') || {}).value || '';
      const dur = UI.timer && UI.timer.sid === id ? Math.round((Date.now() - UI.timer.start) / 1000) : null; UI.timer = null;
      Store.put('takes', { pid, shotId: id, n, ok: b.dataset.ok === '1', note, dur });
      if (b.dataset.ok === '1') {
        const s = Store.get('shots', id); s.status = 'gedreht'; Store.put('shots', s, { silent: true });
        const next = shotsOf(pid).find(x => !goodTake(pid, x.id));
        toast(`${shotKind(s, project(pid)) === 'foto' ? 'Motiv' : 'Shot'} ${s.n} im Kasten`);
        if (next) { UI.currentShot[pid] = next.id; render(); }
      }
      break;
    }
    case 'take-flip': { const t = Store.get('takes', id); t.ok = !t.ok; Store.put('takes', t); break; }
    case 'take-del': Store.del('takes', id); break;
    case 'board-sec': UI.boardSection = b.dataset.v; render(); break;
    case 'board-add': boardAddSheet(pid, b.dataset.kind); break;
    case 'board-del': e.stopPropagation(); Store.del('board', id); break;
    case 'board-view': { if (e.target.closest('.x')) break; const c = Store.get('board', id); const s = openSheet(c.text || 'Bild', `<img data-blob="${c.blob}" alt="" style="width:100%;border-radius:8px">${fld('Beschriftung', `<input class="inp" name="text" value="${h(c.text)}">`)}${fld('Bereich', sel('section', c.section, SECTIONS))}`, `<button class="btn" data-close>Schließen</button><button class="btn primary" id="bv-ok">Speichern</button>`); hydrate(s); s.querySelector('#bv-ok').onclick = () => { Object.assign(c, formData(s)); Store.put('board', c); closeSheet(); }; break; }
    case 'loc-photo': boardAddSheet(pid, 'bild', 'Location'); break;
    case 'ref-add': pickImages(true, ids => { const docs = ids.map(bl => Store.put('refs', { blob: bl, title: '', tags: [], note: '' }, { silent: true })); Store.emit('refs'); if (docs.length === 1) refSheet(docs[0].id); else toast(`${docs.length} Referenzen hinzugefügt`); }); break;
    case 'ref-tag': UI.refTag = b.dataset.v; render(); break;
    case 'ref-edit': refSheet(id); break;
    case 'gear-new': gearSheet(null); break;
    case 'gear-edit': gearSheet(id); break;
    case 'theme': localStorageSet('gundi.theme', b.dataset.v); applyTheme(); render(); break;
    case 'backup': {
      toast('Sicherung wird erstellt …');
      const data = await Store.exportAll();
      if (await download(`EXAKT-Planer-Sicherung_${todayIso()}.json`, new Blob([JSON.stringify(data)], { type: 'application/json' })) !== false) { localStorageSet('gundi.lastBackup', String(Date.now())); render(); }
      break;
    }
    case 'restore': $('#file-backup').click(); break;
    case 'update-now': checkUpdateNow(b); break;
    case 'chef-hello': chefHello(true); break;
    case 'my-name': localStorageSet('gundi.myName', ''); chefHello(true); break;
    case 'tips-toggle': resetSectionTours(); toast('Kurz-Tipps kommen beim nächsten Öffnen der Bereiche wieder'); render(); break;
  }
}
function deepClone(o) { return JSON.parse(JSON.stringify(o)); }

function onSubmit(e) {
  const f = e.target.closest('[data-form]'); if (!f) return;
  e.preventDefault();
  if (f.dataset.form === 'paste-link') {
    const v = (f.querySelector('[name=link]').value || '').trim();
    const m = v.match(/#(paket|teil)=([\w-]+)/);
    if (!m) { toast('Das ist kein EXAKT-Planer-Link'); return; }
    location.hash = '#' + m[1] + '=' + m[2]; return;
  }
  if (f.dataset.form === 'pack-add') {
    const d = formData(f);
    if (!d.name) { f.querySelector('[name=name]').focus(); return; }
    Store.put('pack', { pid: f.dataset.pid, name: d.name, qty: d.qty || 1, cat: d.cat, done: false });
    setTimeout(() => { const n = document.querySelector('[data-form=pack-add] [name=name]'); if (n) n.focus(); }, 0);
  }
}

// ======================================================================
// Start
// ======================================================================
// ======================================================================
// Automatische Updates: beim Öffnen und bei jeder Rückkehr in die App nach neuer Version schauen
// ======================================================================
const APP_VERSION = '6.6';
let swReg = null;
function setupUpdates() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  navigator.serviceWorker.register('sw.js').then(reg => {
    swReg = reg;
    const check = () => reg.update().catch(() => { });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
    window.addEventListener('focus', check);
    setInterval(check, 20 * 60 * 1000);
  }).catch(() => { });
  let hadController = !!navigator.serviceWorker.controller, reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) { hadController = true; return; } // erste Installation: nichts tun
    if (reloading) return;
    const busy = $('#sheet-root').innerHTML || (document.activeElement && document.activeElement.matches('input, textarea, select'));
    if (busy) { toast('Neue Version geladen – beim nächsten Öffnen aktiv'); return; }
    reloading = true; location.reload();
  });
}
async function checkUpdateNow(btn) {
  if (!swReg) { location.reload(); return; }
  btn.disabled = true; btn.textContent = 'Suche …';
  try { await swReg.update(); } catch (e) { }
  setTimeout(() => location.reload(), 800);
}

async function boot() {
  if (new URLSearchParams(location.search).get('frame') === 'phone') document.documentElement.classList.add('fake-notch');
  applyTheme();
  await Store.init();
  Store.on(col => {
    const r = UI.route;
    if (r.name === 'project' && r.tab === 'setplan') { renderNav(); return; }
    if ($('#sheet-root').innerHTML && col !== '*') { renderNav(); }
    render();
  });
  window.addEventListener('hashchange', render);
  document.addEventListener('click', onClick);
  document.addEventListener('input', onInput);
  document.addEventListener('change', onChange);
  document.addEventListener('submit', onSubmit);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#sheet-root').innerHTML) closeSheet(); });
  $('#btn-menu').onclick = () => openMenu();
  $('#btn-theme').onclick = () => { const cur = localStorageGet('gundi.theme') || 'system'; const next = themeIsDark() ? 'light' : 'dark'; void cur; localStorageSet('gundi.theme', next); applyTheme(); render(); };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  $('#file-backup').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const data = JSON.parse(await f.text()); await Store.importAll(data, false); toast('Sicherung übernommen'); }
    catch (err) { toast('Datei lässt sich nicht öffnen: ' + err.message); }
  });
  render();
  setTimeout(maybeOnboard, 300);
  setTimeout(() => { if (getMode() === 'team' && !shouldShowInstall() && localStorageGet('gundi.tour.team') && !document.querySelector('.coach')) chefHello(false); }, 500);
  if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(s => { const el = $('#storage-info'); if (el) el.textContent = `Belegt: ${num(s.usage / 1e6, 1)} MB`; }).catch(() => { });
  setupUpdates();
}
boot();
