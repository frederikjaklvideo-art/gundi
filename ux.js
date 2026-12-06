/* Gundi – Zurechtfinden: Rollen (Team / Gast), Menü mit allem auf einen Blick, Tutorial beim ersten Start,
   Hilfe-Seite, ⓘ-Tipps statt langer Texte. Gäste (Models, Helfer) sehen nur ihre Einladungen. */
'use strict';

// ---------- Rolle ----------
function getMode() {
  const r = getRole();
  if (r === 'none') return 'none';
  return (r === 'model' || isPreview()) ? 'gast' : 'team';
}
function setMode(m) { localStorageSet('gundi.mode', m); }
const isGast = () => getMode() === 'gast';

// ---------- ⓘ-Tipps: 1–2 Sätze statt Textwüste ----------
const TIPS = {
  ueberblick: 'Dein Fahrplan: 4 Phasen von der Idee bis zum fertigen Video. Die farbig umrandete Phase ist jetzt dran.',
  board: 'Sammle den Look: Bilder, Links zu Referenz-Videos, Notizen, Farben.',
  shots: 'Jeder Shot mit Skizze: antippen, was passiert – die Zeichnung entsteht von selbst. Am Set hakst du ab.',
  setplan: 'Kulisse, Licht und Kamera von oben planen. Jede Lampe hat ihre eigene Farbe.',
  location: 'Wo gedreht wird. Wähl eine gespeicherte Location oder trag den Ort neu ein.',
  drehtag: 'Die Tagesdispo: Zeiten, Ort, Ablauf, Wetter, Notfall. Als Text oder Link an alle.',
  personen: 'Wer dabei ist. „Einladen“ schickt den Link mit Code – der Steckbrief kommt von selbst zurück.',
  aufgaben: 'Wer macht was bis wann. Aufgaben von Models stehen auch in ihrem Link.',
  pack: 'Was mit muss. Aus Setplan oder Equipment übernehmen und beim Einladen abhaken.',
  checks: 'Checklisten vor dem Dreh und am Set. Vorlagen mit einem Tipp.',
  set: 'Alles für den Drehtag auf einem Bildschirm: Shot, Takes, Zeitplan, Notfall.',
  post: 'Jedes fertige Video: Status, Versionen, Feedback mit Zeitcode, Abgabe.',
  backup: 'Speicherkarten erst formatieren, wenn alles doppelt gesichert ist.',
  publish: 'Wann geht welches Video online, mit Hook und Caption. Nach 2 Tagen Zahlen eintragen.',
  ideen: 'Ideen sammeln. Wenn eine reif ist: „Projekt daraus“.',
  kontakte: 'Models und Helfer – einmal anlegen, im Projekt nur noch antippen.',
  orte: 'Drehorte mit allen Infos. ★ = Stammort, beim Planen schnell auswählbar.',
  refs: 'Gute Bilder als Vorlage, mit Schlagworten wiederfinden.',
  gear: 'Dein Equipment. Lampen mit Lux-Wert erscheinen im Setplan.',
  musik: 'Sounds und Tracks mit Link, Stimmung und Lizenz – für den Schnitt griffbereit.',
};
const infoBtn = k => TIPS[k] ? `<button class="info-btn" data-fx="tip" data-k="${k}" aria-label="Was ist das?">i</button>` : '';

// ---------- Menü: alles auf einen Blick ----------
function openMenu() {
  if (getMode() === 'none') return;
  if (isGast()) {
    const s = openSheet('Menü', `<div class="menu-grid">
      <a class="menu-tile" href="#start" data-close><i>${ic('star')}</i><b>Meine Drehs</b></a>
      <a class="menu-tile" href="#hilfe" data-close><i>${ic('help')}</i><b>Hilfe</b></a>
      <button class="menu-tile" data-fx="paste-invite"><i>${ic('paste')}</i><b>Link einfügen</b></button>
      <button class="menu-tile" data-fx="tour" data-v="gast"><i>${ic('play')}</i><b>Tutorial</b></button>
      <button class="menu-tile" data-fx="profile-edit"><i>${ic('user')}</i><b>Mein Steckbrief</b></button></div>
      ${isPreview() ? '<button class="btn small" data-fx="preview-end" style="align-self:center">Zurück zur Planer-Ansicht</button>' : '<button class="btn ghost small" data-fx="upgrade" style="align-self:center">Mitarbeiter-Code eingeben</button>'}`);
    return s;
  }
  const r = UI.route, p = r.name === 'project' ? project(r.id) : null;
  const tile = (href, icon, label, sub = '') => `<a class="menu-tile" href="${href}" data-close><i>${ic(icon)}</i><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</a>`;
  const btn = (fx, icon, label, extra = '') => `<button class="menu-tile" data-fx="${fx}" ${extra}><i>${ic(icon)}</i><b>${label}</b></button>`;
  const s = openSheet('Alles im EXAKT Planer', `
    <div class="menu-sec">Neu</div><div class="menu-grid four">
      ${btn('m-new-project', 'plus', 'Projekt')}${btn('m-new-idea', 'idea', 'Idee')}${btn('contact-new', 'user', 'Kontakt')}${btn('loc-new', 'pin', 'Location')}</div>
    ${p ? `<div class="menu-sec">${h(p.name)}</div>${PROJ_NAV.map(g => `<div class="menu-row"><span>${ic(g.icon)} ${g.label}</span><div class="chips">${g.tabs.map(([k, l]) => `<a class="chip ${r.tab === k ? 'on' : ''}" href="#p/${p.id}/${k}" data-close style="text-decoration:none">${l}</a>`).join('')}</div></div>`).join('')}` : ''}
    <div class="menu-sec">Bereiche</div><div class="menu-grid">
      ${tile('#start', 'home', 'Start', 'Kalender, Demnächst')}${tile('#projekte', 'grid', 'Projekte')}${tile('#dreh', 'rec', 'Dreh-Modus', 'heute / nächster')}${tile('#lib/ideen', 'idea', 'Ideen')}
      ${tile('#lib/kontakte', 'users', 'Kontakte')}${tile('#lib/orte', 'pin', 'Locations')}${tile('#lib/refs', 'image', 'Referenzen')}${tile('#lib/musik', 'music', 'Musik')}${tile('#lib/gear', 'camera', 'Equipment')}${tile('#auswertung', 'chart', 'Auswertung', 'Was funktioniert')}</div>
    <div class="menu-sec">Werkzeuge & Hilfe</div><div class="menu-grid">
      ${btn('viewfinder', 'frame', 'Sucher')}${tile('#hilfe', 'help', 'Hilfe')}${btn('tour', 'play', 'Tutorial', 'data-v="team"')}${tile('#mehr', 'gear', 'Einstellungen', 'Sicherung, Darstellung')}${canManage() ? tile('#zugang', 'key', 'Zugänge', 'Codes vergeben') + btn('preview-model', 'eye', 'Als Model ansehen') : ''}</div>`);
  return s;
}

// ---------- Tutorial (zum Durchklicken) ----------
const TOURS = {
  team: [
    { i: '▦', t: 'Ein Projekt = ein Dreh', d: 'Von der Idee bis zum fertigen Video – alles an einem Ort.' },
    { i: '✎ ☰ ● ✓', t: '4 Phasen', d: 'Planen → Organisieren → Drehen → Danach. Oben im Projekt umschalten.' },
    { i: '☺ ⌖', t: 'Einmal anlegen, immer antippen', d: 'Kontakte und Locations liegen in der Bibliothek und sind in jedem Projekt mit einem Tipp drin.' },
    { i: '➚', t: 'Models bekommen einen Link', d: 'Unter Personen → „Link senden“. Sie sehen nur ihren Dreh und ihre Bilder.' },
    { i: '☰', t: 'Alles im Menü', d: 'Das ☰ oben links zeigt dir jederzeit alles, was der EXAKT Planer kann.' },
  ],
  gast: [
    { i: '✦', t: 'Willkommen bei EXAKT Planer', d: 'Hier findest du alles zu deinem Dreh – immer griffbereit.' },
    { i: '⏰ ⌖', t: 'Zeit, Ort, Ablauf', d: 'Wann, wo und was passiert. Mit Route und Notfallnummern.' },
    { i: '◩', t: 'Nach dem Dreh: deine Bilder', d: 'Sobald sie fertig sind, findest du hier den Link zum Ordner.' },
  ],
};
function showTour(role, then) {
  const steps = TOURS[role]; let i = 0;
  const root = document.createElement('div'); root.className = 'onb';
  const draw = () => {
    const s = steps[i];
    root.innerHTML = `<div class="onb-card">
      <button class="onb-skip" data-o="skip">Überspringen</button>
      <div class="onb-icon">${s.i}</div><h2>${h(s.t)}</h2><p>${h(s.d)}</p>
      <div class="onb-dots">${steps.map((_, k) => `<span class="${k === i ? 'on' : ''}"></span>`).join('')}</div>
      <div class="row" style="justify-content:center">${i > 0 ? '<button class="btn" data-o="back">Zurück</button>' : ''}<button class="btn primary" data-o="next">${i === steps.length - 1 ? 'Los geht\'s' : 'Weiter'}</button></div></div>`;
  };
  const done = () => { localStorageSet('gundi.tour.' + role, '1'); root.remove(); if (then) then(); };
  root.addEventListener('click', e => {
    const o = e.target.dataset.o; if (!o) return;
    if (o === 'skip') done(); else if (o === 'back') { i--; draw(); } else if (i < steps.length - 1) { i++; draw(); } else done();
  });
  draw(); document.body.appendChild(root);
}
function showRoleChoice() {
  const root = document.createElement('div'); root.className = 'onb';
  root.innerHTML = `<div class="onb-card"><div class="onb-icon"><img src="icons/icon-192.png" alt="" width="72" height="72" style="border-radius:16px"></div><h2>Willkommen bei EXAKT Planer</h2><p>Wie nutzt du die App?</p>
    <div class="stack" style="width:100%"><button class="btn primary" data-r="team" style="min-height:52px">Ich plane Drehs</button><button class="btn" data-r="gast" style="min-height:52px">Ich wurde zu einem Dreh eingeladen</button></div></div>`;
  root.addEventListener('click', e => { const r = e.target.dataset.r; if (!r) return; setMode(r); root.remove(); render(); showTour(r); });
  document.body.appendChild(root);
}
function maybeOnboard() {
  if (location.hash.startsWith('#teil=') || location.hash.startsWith('#paket=')) return;
  if (getMode() === 'none') return;
  if (localStorageGet('gundi.mode') !== null || getRole() !== 'none') { const mm = getMode(); if (!localStorageGet('gundi.tour.' + mm)) showTour(mm); return; }
  const m = localStorageGet('gundi.mode');
  if (!m) {
    if (Store.all('projects').length) { setMode('team'); if (!localStorageGet('gundi.tour.team')) showTour('team'); }
    else if (Store.all('invites').length) { setMode('gast'); if (!localStorageGet('gundi.tour.gast')) showTour('gast'); }
    else showRoleChoice();
    return;
  }
  if (!localStorageGet('gundi.tour.' + m)) showTour(m);
}

// ---------- Hilfe ----------
const FAQ = {
  team: [
    ['Wie plane ich einen Dreh?', 'Projekt anlegen → unter „Planen“ Idee, Shots und Location, unter „Organisieren“ Dispo, Personen, Packliste. Der Überblick zeigt immer den nächsten Schritt.'],
    ['Wie bekommt ein Model die Infos?', 'Projekt → Organisieren → Personen → „Link senden“. Das Model tippt auf den Link und sieht nur seinen Dreh.'],
    ['Wie nutze ich den Planer am Drehtag?', 'Der runde Knopf unten (Handy) bzw. „Heute ist Dreh“ (Mac) öffnet den Dreh-Modus: Shot, Takes, Zeitplan, Notfall.'],
    ['Wo sind Kontakte und Locations?', 'In der Bibliothek. Im Projekt wählst du sie mit „Aus Kontakten“ bzw. bei Location aus.'],
    ['Wie kommen Daten aufs andere Gerät?', 'Bis zum Team-Sync: Mehr → Sicherung speichern, auf dem anderen Gerät „Sicherung öffnen“.'],
    ['Ein Link öffnet Safari statt im Planer?', 'Link kopieren → Planer öffnen → Menü ☰ → Einstellungen → „Link einfügen“.'],
  ],
  gast: [
    ['Wo finde ich meinen Dreh?', 'Auf der Startseite unter „Meine Drehs“. Tipp drauf für Zeit, Ort, Ablauf und Notfall.'],
    ['Wo sind meine Bilder?', 'In deinem Dreh unter „Deine Bilder“, sobald sie fertig sind. Du bekommst dann einen neuen Link.'],
    ['Der Link öffnet Safari statt im Planer?', 'Link kopieren → Planer öffnen → „Link einfügen“.'],
    ['Wen rufe ich an, wenn ich mich verspäte?', 'In deinem Dreh unter „Vor Ort“ bzw. „Wer ist dabei“ – einfach auf die Nummer tippen.'],
  ],
};
function viewHelp() {
  const role = getMode();
  return `<div class="page-head"><div><div class="eyebrow">Hilfe</div><h1>So geht's</h1></div><button class="btn" data-fx="tour" data-v="${role}">▶ Tutorial</button></div>
    <div class="stack">${FAQ[role].map(([q, a]) => `<details class="faq"><summary>${h(q)}</summary><p>${h(a)}</p></details>`).join('')}</div>
    <p class="faint" style="margin-top:24px">Angemeldet als ${ROLE_LABEL[getRole()] || '–'}${isPreview() ? ' · Model-Vorschau' : ''}</p>`;
}

// ---------- Gast-Oberfläche ----------
function viewGastHome() {
  const list = invitesAll();
  const hr = new Date().getHours();
  const greet = hr < 11 ? 'Guten Morgen' : hr < 18 ? 'Hallo' : 'Guten Abend';
  const me = firstName((getProfile() || {}).name);
  return `<div class="page-head"><div><div class="eyebrow">EXAKT Planer</div><h1>${greet}${me ? ' ' + h(me) : ''}!</h1></div><button class="btn small" data-fx="profile-edit">${ic('user')} Steckbrief</button></div>
    ${profileCard()}
    ${list.length ? `<div class="stack">${list.map(i => {
      const d0 = i.data.days[0] || {}, n = d0.date ? daysUntil(d0.date) : null;
      return `<a class="gast-card" href="#einladung/${i.id}"><div class="gc-top"><span class="pill ${n != null && n >= 0 && n <= 3 ? 'warm' : ''}">${n == null ? 'Termin folgt' : n < 0 ? 'Vorbei' : untilText(n)}</span>${(i.data.links || []).length ? '<span class="pill ok">Bilder da</span>' : ''}</div>
        <b>${h(i.data.project)}</b><span>${d0.date ? fmtDate(d0.date) : ''}${d0.call ? ' · ' + h(d0.call) + ' Uhr' : ''}</span><span class="faint">${h(d0.place || d0.address || '')}</span></a>`;
    }).join('')}</div>`
      : `<div class="empty"><h3>Noch keine Einladung</h3><p>Du bekommst einen Link per WhatsApp. Tipp drauf – oder füge ihn hier ein.</p><button class="btn primary" data-fx="paste-invite">Link einfügen</button></div>`}
    <div class="row" style="margin-top:22px;justify-content:center"><button class="btn ghost small" data-fx="paste-invite">Link einfügen</button><a class="btn ghost small" href="#hilfe">Hilfe</a></div>`;
}
function renderGastNav() {
  const r = UI.route;
  const items = [['start', 'star', 'Meine Drehs'], ['hilfe', 'help', 'Hilfe']];
  $('#side').innerHTML = items.map(([k, i, l]) => `<a class="nav-link ${r.name === k || (k === 'start' && r.name === 'invite') ? 'on' : ''}" href="#${k}"><i>${ic(i)}</i>${l}</a>`).join('');
  $('#tabbar').innerHTML = items.map(([k, i, l]) => `<a class="${r.name === k || (k === 'start' && r.name === 'invite') ? 'on' : ''}" href="#${k}"><i>${ic(i)}</i>${l}</a>`).join('');
  $('#tabbar').classList.add('two');
  $('#crumbs').innerHTML = isPreview() ? `<b>Model-Vorschau</b> <button class="btn small" data-fx="preview-end" style="margin-left:8px">Zurück</button>` : `<b>${r.name === 'invite' ? 'Dein Dreh' : r.name === 'hilfe' ? 'Hilfe' : 'Meine Drehs'}</b>`;
}
async function pasteInvite() {
  let v = '';
  try { v = await navigator.clipboard.readText(); } catch (e) { }
  const m = (v || '').match(/#(teil|paket)=([\w-]+)/);
  if (m) { closeSheet(); location.hash = '#' + m[1] + '=' + m[2]; return; }
  const s = openSheet('Link einfügen', `<p class="muted">Kopierten Link hier einfügen:</p><input class="inp" id="pl-in" placeholder="https://…gundi/#teil=…">`, `<button class="btn" data-close>Abbrechen</button><button class="btn primary" id="pl-ok">Öffnen</button>`);
  s.querySelector('#pl-ok').onclick = () => { const mm = (s.querySelector('#pl-in').value || '').match(/#(teil|paket)=([\w-]+)/); if (!mm) { toast('Das ist kein EXAKT-Planer-Link'); return; } closeSheet(); location.hash = '#' + mm[1] + '=' + mm[2]; };
}
// Beim Hinzufügen zum Home-Bildschirm soll die Einladung mitkommen (falls das iPhone es zulässt)
function inviteManifest(id) {
  try {
    const url = new URL(location.href); url.hash = '#einladung/' + id;
    const m = { name: 'EXAKT Planer', short_name: 'EXAKT Planer', start_url: url.href, scope: new URL('./', location.href).href, display: 'standalone', background_color: '#f5f4f0', theme_color: '#111111',
      icons: [{ src: new URL('icons/icon-192.png', location.href).href, sizes: '192x192', type: 'image/png' }, { src: new URL('icons/icon-512.png', location.href).href, sizes: '512x512', type: 'image/png' }] };
    const link = document.querySelector('link[rel=manifest]');
    if (link) link.href = 'data:application/manifest+json,' + encodeURIComponent(JSON.stringify(m));
  } catch (e) { }
}

// ---------- Ereignisse ----------
document.addEventListener('click', e => {
  const b = e.target.closest('[data-fx]'); if (!b) return;
  switch (b.dataset.fx) {
    case 'tip': e.preventDefault(); openSheet('Kurz erklärt', `<p style="font-size:16px">${h(TIPS[b.dataset.k] || '')}</p>`, `<a class="btn" href="#hilfe" data-close>Mehr Hilfe</a><button class="btn primary" data-close>Alles klar</button>`); break;
    case 'tour': e.preventDefault(); closeSheet(); showTour(b.dataset.v || getMode()); break;
    case 'mode': e.preventDefault(); closeSheet(); setMode(b.dataset.v); $('#tabbar').classList.remove('two'); go('#start'); toast(b.dataset.v === 'gast' ? 'Gast-Ansicht: nur Einladungen' : 'Team-Ansicht: alles'); break;
    case 'paste-invite': e.preventDefault(); pasteInvite(); break;
    case 'm-new-project': e.preventDefault(); closeSheet(); newProjectSheet(); break;
    case 'm-new-idea': e.preventDefault(); closeSheet(); go('#lib/ideen'); setTimeout(() => { const t = document.querySelector('[data-fxform=idea-add] [name=text]'); if (t) t.focus(); }, 200); break;
  }
}, true);
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openMenu(); } });
