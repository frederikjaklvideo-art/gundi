/* Gundi – Tutorial zum Mitmachen: Der echte Knopf wird hervorgehoben, ein Pfeil zeigt drauf,
   man tippt ihn selbst an und landet direkt im Bereich. */
'use strict';

// Ersten sichtbaren Treffer aus mehreren Selektoren finden (Handy und Mac haben andere Knöpfe)
function coachFind(sels) {
  for (const s of [].concat(sels)) {
    let list = []; try { list = document.querySelectorAll(s); } catch (e) { continue; }
    for (const el of list) {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (r.width > 4 && r.height > 4 && cs.visibility !== 'hidden' && cs.display !== 'none' && (el.offsetParent !== null || cs.position === 'fixed')) return el;
    }
  }
  return null;
}
function firstProjectId() { const p = projects().find(x => x.name.startsWith('Beispiel')) || projects()[0]; return p ? p.id : null; }

const COACH = {
  team: () => {
    if (!projects().length) loadDemo();
    const pid = firstProjectId();
    return [
      { sel: '#btn-menu', t: 'Das Menü', d: 'Hier findest du jederzeit alles, was der EXAKT Planer kann.', next: true },
      { sel: ['#tabbar a[href="#projekte"]', '#side a.nav-link[href="#projekte"]'], t: 'Deine Projekte', d: 'Tipp hier drauf.', route: '#start' },
      { sel: [`.proj-card[href^="#p/${pid}"]`, '.proj-card'], t: 'Ein Projekt = ein Dreh', d: 'Öffne das Beispiel.', route: '#projekte' },
      { sel: ['.phase-switch', '#side .side-group'], t: '4 Phasen', d: 'Planen → Organisieren → Drehen → Danach. Hier wechselst du.', next: true, route: `#p/${pid}/ueberblick` },
      { sel: ['.road-card.now', '.road'], t: 'Was ist dran?', d: 'Der orange Rahmen zeigt die aktuelle Phase, die Punkte zeigen, was fertig ist.', next: true, route: `#p/${pid}/ueberblick` },
      { sel: ['#side .side-tab[href$="/personen"]', '.rc-list a[href$="/personen"]', '.sub-chips a[href$="/personen"]', '.phase-switch a[href*="/drehtag"]'], t: 'Personen', d: 'Tipp drauf – hier lädst du Models und Helfer ein.', route: `#p/${pid}/ueberblick` },
      { sel: ['[data-fx="contacts-pick"]'], t: 'Aus Kontakten', d: 'Leute, die du schon kennst, mit einem Tipp dazuholen.', next: true, route: `#p/${pid}/personen` },
      { sel: ['[data-fx="invite"]', '.person-row'], t: 'Link senden', d: 'Jede Person bekommt ihren eigenen Link mit allen Infos zum Dreh.', next: true, route: `#p/${pid}/personen` },
      { sel: ['#tabbar a.dreh', '#side .side-tab.dreh'], t: 'Drehtag', d: 'Am Drehtag tippst du hier – der Dreh-Modus öffnet sich.', route: `#p/${pid}/personen` },
      { sel: ['.take-btns', '.cur-shot'], t: 'Take gut oder nochmal', d: 'Am Set hakst du so jeden Shot ab. Zeitplan und Notfall stehen daneben.', next: true },
      { sel: ['#tabbar a[href="#lib"]', '#side a.nav-link[href="#lib"]'], t: 'Bibliothek', d: 'Tipp drauf: Ideen, Kontakte, Locations, Equipment – für alle Projekte.' },
      { sel: ['.page-head .info-btn', '.info-btn'], t: 'Kurz erklärt', d: 'Das i auf jeder Seite erklärt den Bereich in einem Satz. Fertig – viel Spaß!', next: true, last: true },
    ];
  },
  gast: () => {
    const has = Store.all('invites').length;
    const steps = [{ sel: '.gm-prof', t: 'Dein Steckbrief', d: 'Einmal ausfüllen – dann wissen wir, wie wir dich erreichen und was du isst.', next: true, route: '#start' }];
    if (has) {
      steps.push({ sel: ['.gm-ticket', '.gast-card'], t: 'Dein Termin', d: 'Tipp drauf – Zeit, Ort, Ablauf.', route: '#start' });
      steps.push({ sel: '.invite-hero', t: 'Willkommen!', d: 'Hier ist alles zu deinem Dreh.', next: true });
      steps.push({ sel: ['.dispo-times', '.dispo'], t: 'Wann', d: 'Treffpunkt und ungefähres Ende.', next: true });
      steps.push({ sel: ['.dispo-grid section', '.dispo'], t: 'Wo', d: 'Adresse, Route, Parken und wen du anrufst.', next: true });
      steps.push({ sel: ['.sos'], t: 'Notfall', d: 'Notrufnummern und das nächste Krankenhaus.', next: true });
    } else {
      steps.push({ sel: ['.gm-empty', '.gast-card', '.empty'], t: 'Deine Drehs', d: 'Sobald du eingetragen bist, erscheint dein Dreh hier von selbst.', next: true, route: '#start' });
    }
    steps.push({ sel: ['#tabbar a[href="#hilfe"]', '#side a.nav-link[href="#hilfe"]'], t: 'Hilfe', d: 'Fragen? Hier gibt es Antworten. Viel Spaß beim Dreh!', next: true, last: true });
    return steps;
  },
};

function runCoach(role, then, given, doneKey, opts = {}) {
  if (document.querySelector('.coach') || document.querySelector('.chef-hello') || getMode() === 'none' || needsProfile() || shouldShowInstall()) return;
  const steps = given || COACH[role]();
  const mini = !!given && !opts.full;
  let i = 0, el = null, raf = 0;
  const root = document.createElement('div'); root.className = 'coach';
  root.innerHTML = `<div class="coach-block"></div><div class="coach-hole"></div><div class="coach-tip"><div class="coach-arrow"></div><div class="coach-body"></div></div>`;
  document.body.appendChild(root);
  const hole = root.querySelector('.coach-hole'), tip = root.querySelector('.coach-tip'), body = root.querySelector('.coach-body'), arrow = root.querySelector('.coach-arrow'), block = root.querySelector('.coach-block');

  const end = () => { cancelAnimationFrame(raf); window.removeEventListener('resize', place); root.remove(); localStorageSet(doneKey || 'gundi.tour.' + role, '1'); if (then) then(); };
  function place() {
    if (el && !document.body.contains(el)) el = coachFind(steps[i].sel);
    if (!el || !document.body.contains(el)) { hole.style.display = 'none'; const W0 = innerWidth, tw0 = Math.min(opts.full ? 400 : 320, W0 - 24); tip.style.cssText = `left:${Math.round((W0 - tw0) / 2)}px;top:${Math.round(innerHeight * 0.32)}px;width:${tw0}px;transform:none`; arrow.style.display = 'none'; return; }
    const r = el.getBoundingClientRect(), pad = 6, W = innerWidth, H = innerHeight;
    Object.assign(hole.style, { display: 'block', left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
    const tw = Math.min(opts.full ? 400 : 320, W - 24); tip.style.width = tw + 'px'; tip.style.transform = '';
    const th = tip.offsetHeight, below = r.bottom + 14 + th < H - 10 || r.top < th + 24;
    let left = Math.min(Math.max(12, r.left + r.width / 2 - tw / 2), W - tw - 12);
    tip.style.left = left + 'px';
    let top = below ? r.bottom + 14 : r.top - th - 14;
    if (top < 10 || top + th > H - 10) top = Math.max(10, H - th - 24); // sehr große Elemente: Hinweis unten im Bild halten
    tip.style.top = top + 'px';
    arrow.style.display = 'block';
    arrow.className = 'coach-arrow ' + (below ? 'up' : 'down');
    arrow.style.left = Math.min(Math.max(16, r.left + r.width / 2 - left - 8), tw - 32) + 'px';
  }
  function loop() { place(); raf = requestAnimationFrame(loop); }
  let ranAt = -1;
  const sheetOpen = () => !!document.querySelector('.sheet');
  function show(retry = 0) {
    const s = steps[i];
    if (!s || !root.isConnected) return;
    // Profi-Tutorial: Schritte können ein Fenster öffnen (run) und in ihm bleiben (keepSheet)
    if (opts.full && retry === 0 && !s.keepSheet && !s.run && sheetOpen()) closeSheet();
    if (opts.full && s.keepSheet && !sheetOpen() && retry === 0) {
      let j = i; while (j > 0 && !steps[j].run) j--;
      if (steps[j].run) { try { steps[j].run(); } catch (e) { console.warn(e); } ranAt = i; setTimeout(() => show(1), 450); return; }
    }
    if (s.run && ranAt !== i && !(opts.force && s.route && location.hash !== s.route && retry === 0)) {
      ranAt = i; closeSheet();
      try { s.run(); } catch (e) { console.warn(e); }
      setTimeout(() => show(Math.max(retry, 1)), 450); return;
    }
    el = coachFind(s.sel);
    if (opts.force && s.route && location.hash !== s.route && retry === 0) { closeSheet(); document.body.classList.remove('sp-full'); location.hash = s.route; setTimeout(() => show(1), 550); return; }
    if (mini && !el && retry >= 1) { advance(); return; }
    if (!el && s.route && retry === 0) { location.hash = s.route; setTimeout(() => show(1), 450); return; }
    if (!el && retry < 3) { setTimeout(() => show(retry + 1), 300); return; }
    if (el) el.scrollIntoView({ block: 'center', behavior: 'instant' in document.documentElement.style ? 'instant' : 'auto' });
    body.innerHTML = `<div class="coach-step">${mini ? 'Kurz gezeigt · ' : opts.full ? `${opts.label || 'Profi-Tutorial'} · ${h(s.ch || '')} · ` : ''}${i + 1} / ${steps.length}</div><b>${h(s.t)}</b><p>${h(s.d).replace(/\n/g, '<br>')}</p>
      ${opts.full ? `<div class="coach-prog"><i style="width:${Math.round((i + 1) / steps.length * 100)}%"></i></div>` : ''}
      <div class="row" style="justify-content:space-between;margin-top:10px">${mini ? '<button class="coach-skip coach-off">Keine Tipps mehr</button>' : '<button class="coach-skip">Beenden</button>'}${opts.full && i > 0 ? '<button class="btn small ghost coach-back">Zurück</button>' : ''}${s.next || !el ? `<button class="btn primary small coach-next">${s.last ? 'Fertig' : 'Weiter'}</button>` : '<span class="coach-hint">👆 Tipp drauf</span>'}</div>`;
    place();
  }
  function advance() { i++; if (i >= steps.length) { end(); return; } setTimeout(() => show(0), 380); }
  root.addEventListener('click', e => {
    if (e.target.closest('.coach-off')) { localStorageSet('gundi.tips', 'off'); toast('Tipps aus – unter Einstellungen wieder einschalten'); end(); return; }
    if (e.target.closest('.coach-skip')) { end(); return; }
    if (e.target.closest('.coach-next')) { advance(); return; }
    if (e.target.closest('.coach-back')) { i = Math.max(0, i - 1); ranAt = -1; setTimeout(() => show(0), 200); return; }
  });
  // Tipp auf die Fläche: liegt er im hervorgehobenen Knopf, wird der echte Knopf gedrückt
  block.addEventListener('click', e => {
    const s = steps[i]; if (!el || s.next) return;
    const r = hole.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) { el.click(); advance(); }
    else tip.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 260 });
  });
  window.addEventListener('resize', place);
  if (!mini) closeSheet();
  show(0); loop();
}
// Das bisherige Karten-Tutorial durch das Mitmach-Tutorial ersetzen
showTour = function (role, then) { setTimeout(() => runCoach(role, then), 250); };

// ---------- Kurz-Tipps: beim ersten Öffnen eines Bereichs die 2–4 wichtigsten Knöpfe zeigen ----------
const SECTION_TOURS = {
  shots: [
    { sel: '[data-act="new-shot"]', t: 'Neuer Shot', d: 'Ein Satz, was passiert – dazu ein Referenzbild.' },
    { sel: '.seg:has([data-act="shot-filter"])', t: 'Filter', d: 'Am Set nur die offenen Shots anzeigen.' },
  ],
  drehtag: [
    { sel: ['[data-act="day-edit"]', '[data-act="new-day"]'], t: 'Drehtag', d: 'Datum, Treffpunkt, Adresse und Ablauf eintragen.' },
    { sel: '[data-act="day-weather"]', t: 'Wetter & Sonne', d: 'Holt Wetter, Sonnenuntergang und Sonnenstand für den Ort.' },
    { sel: '[data-act="day-hospital"]', t: 'Krankenhaus', d: 'Sucht das nächste Krankenhaus. Steht dann auch in den Einladungen.' },
    { sel: '[data-act="copy-dispo"]', t: 'Dispo teilen', d: 'Die ganze Dispo als Text, z.B. für die WhatsApp-Gruppe.' },
  ],
  set: [
    { sel: '.cur-shot', t: 'Aktueller Shot', d: 'Was gerade gedreht wird, mit allen Infos.' },
    { sel: '.take-btns', t: 'Take bewerten', d: 'Gut oder nochmal. Gute Takes haken den Shot ab.' },
    { sel: '.timeline', t: 'Zeitplan', d: 'Der Ablauf des Tages – du siehst sofort, ob ihr im Plan seid.' },
    { sel: '.sos', t: 'Notfall', d: 'Notrufnummern und das nächste Krankenhaus, immer griffbereit.' },
  ],
  pack: [
    { sel: '[data-act="pack-from-sp"]', t: 'Aus dem Setplan', d: 'Alles, was im Lichtplan steht, landet mit einem Tipp in der Packliste.' },
    { sel: '[data-act="pack-from-gear"]', t: 'Aus dem Equipment', d: 'Teile aus deiner Equipment-Liste auswählen.' },
    { sel: '.pack-group', t: 'Abhaken', d: 'Beim Einpacken antippen. Vor dem Dreh siehst du, was noch fehlt.' },
  ],
  personen: [
    { sel: '[data-act="person-new"]', t: 'Person dazu', d: 'Model oder Crew – Vorname reicht.' },
    { sel: '[data-fx="contacts-pick"]', t: 'Aus Kontakten', d: 'Leute, die schon in der Bibliothek sind, mit einem Tipp holen.' },
    { sel: '[data-fx="invite"]', t: 'Link senden', d: 'Jede Person bekommt ihren eigenen Link mit allen Infos.' },
    { sel: ['[data-fx="release"]', '[data-fx="release-view"]'], t: 'Einverständnis', d: 'Models unterschreiben direkt auf dem Handy.' },
  ],
  board: [
    { sel: '[data-act="board-add"]', t: 'Bild dazu', d: 'Referenzen, Farben, Looks – Fotos vom Handy oder Screenshots.' },
    { sel: '[data-act="board-sec"]', t: 'Bereiche', d: 'Sortiert das Moodboard nach Look, Outfit, Licht …' },
  ],
  post: [{ sel: '[data-fx="deliv-new"]', t: 'Video für die Abgabe', d: 'Jedes fertige Video mit Status, Frist und Feedback.' }],
  publish: [
    { sel: '[data-fx="post-new"]', t: 'Post planen', d: 'Plattform, Datum, Hook und Caption.' },
    { sel: '[data-fx="post-from"]', t: 'Aus einem Video', d: 'Macht aus einem fertigen Video direkt einen Post.' },
  ],
  checks: [{ sel: '[data-fx="tpl"]', t: 'Vorlagen', d: 'Fertige Checklisten mit einem Tipp übernehmen.' }],
  auswertung: [
    { sel: '[data-fx="post-open"]', t: 'Zahlen eintragen', d: 'Aufrufe, Likes, Shares nachtragen – dann zeigt der Planer, welcher Hook funktioniert.' },
  ],
};
function maybeSectionTour(r) {
  if (getMode() !== 'team' || localStorageGet('gundi.tips') === 'off' || !localStorageGet('gundi.tour.team')) return;
  const key = r.name === 'project' ? r.tab : r.name;
  const steps = SECTION_TOURS[key];
  if (!steps || localStorageGet('gundi.st.' + key)) return;
  setTimeout(() => {
    if (document.querySelector('.coach') || document.querySelector('#sheet-root .sheet') || UI.route !== r) return;
    const avail = steps.filter(s => coachFind(s.sel)).map(s => Object.assign({ next: true }, s));
    if (!avail.length) return;
    avail[avail.length - 1].last = true;
    runCoach('team', null, avail, 'gundi.st.' + key);
  }, 700);
}
function resetSectionTours() { Object.keys(SECTION_TOURS).forEach(k => localStorageSet('gundi.st.' + k, '')); localStorageSet('gundi.tips', 'on'); }
