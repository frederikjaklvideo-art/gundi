/* Gundi – Tutorial zum Mitmachen: Der echte Knopf wird hervorgehoben, ein Pfeil zeigt drauf,
   man tippt ihn selbst an und landet direkt im Bereich. */
'use strict';

// Ersten sichtbaren Treffer aus mehreren Selektoren finden (Handy und Mac haben andere Knöpfe)
function coachFind(sels) {
  for (const s of [].concat(sels)) {
    for (const el of document.querySelectorAll(s)) {
      const r = el.getBoundingClientRect();
      if (r.width > 4 && r.height > 4 && getComputedStyle(el).visibility !== 'hidden' && el.offsetParent !== null) return el;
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
      { sel: '#btn-menu', t: 'Das Menü', d: 'Hier findest du jederzeit alles, was Gundi kann.', next: true },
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
    const steps = [];
    if (has) {
      steps.push({ sel: '.gast-card', t: 'Dein Dreh', d: 'Tipp auf deinen Dreh.', route: '#start' });
      steps.push({ sel: '.invite-hero', t: 'Willkommen!', d: 'Hier ist alles zu deinem Dreh.', next: true });
      steps.push({ sel: ['.dispo-times', '.dispo'], t: 'Wann', d: 'Treffpunkt und ungefähres Ende.', next: true });
      steps.push({ sel: ['.dispo-grid section', '.dispo'], t: 'Wo', d: 'Adresse, Route, Parken und wen du anrufst.', next: true });
      steps.push({ sel: ['.sos'], t: 'Notfall', d: 'Notrufnummern und das nächste Krankenhaus.', next: true });
    } else {
      steps.push({ sel: '[data-fx="paste-invite"]', t: 'Einladung', d: 'Hast du einen Link bekommen? Hier einfügen.', next: true, route: '#start' });
    }
    steps.push({ sel: ['#tabbar a[href="#hilfe"]', '#side a.nav-link[href="#hilfe"]'], t: 'Hilfe', d: 'Fragen? Hier gibt es Antworten. Viel Spaß beim Dreh!', next: true, last: true });
    return steps;
  },
};

function runCoach(role, then) {
  const steps = COACH[role]();
  let i = 0, el = null, raf = 0;
  const root = document.createElement('div'); root.className = 'coach';
  root.innerHTML = `<div class="coach-block"></div><div class="coach-hole"></div><div class="coach-tip"><div class="coach-arrow"></div><div class="coach-body"></div></div>`;
  document.body.appendChild(root);
  const hole = root.querySelector('.coach-hole'), tip = root.querySelector('.coach-tip'), body = root.querySelector('.coach-body'), arrow = root.querySelector('.coach-arrow'), block = root.querySelector('.coach-block');

  const end = () => { cancelAnimationFrame(raf); window.removeEventListener('resize', place); root.remove(); localStorageSet('gundi.tour.' + role, '1'); if (then) then(); };
  function place() {
    if (!el || !document.body.contains(el)) { hole.style.display = 'none'; tip.style.cssText = 'left:50%;top:50%;transform:translate(-50%,-50%)'; arrow.style.display = 'none'; return; }
    const r = el.getBoundingClientRect(), pad = 6, W = innerWidth, H = innerHeight;
    Object.assign(hole.style, { display: 'block', left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
    const tw = Math.min(320, W - 24); tip.style.width = tw + 'px'; tip.style.transform = '';
    const th = tip.offsetHeight, below = r.bottom + 14 + th < H - 10 || r.top < th + 24;
    let left = Math.min(Math.max(12, r.left + r.width / 2 - tw / 2), W - tw - 12);
    tip.style.left = left + 'px';
    tip.style.top = (below ? r.bottom + 14 : r.top - th - 14) + 'px';
    arrow.style.display = 'block';
    arrow.className = 'coach-arrow ' + (below ? 'up' : 'down');
    arrow.style.left = Math.min(Math.max(16, r.left + r.width / 2 - left - 8), tw - 32) + 'px';
  }
  function loop() { place(); raf = requestAnimationFrame(loop); }
  function show(retry = 0) {
    const s = steps[i];
    el = coachFind(s.sel);
    if (!el && s.route && retry === 0) { location.hash = s.route; setTimeout(() => show(1), 450); return; }
    if (!el && retry < 3) { setTimeout(() => show(retry + 1), 300); return; }
    if (el) el.scrollIntoView({ block: 'center', behavior: 'instant' in document.documentElement.style ? 'instant' : 'auto' });
    body.innerHTML = `<div class="coach-step">${i + 1} / ${steps.length}</div><b>${h(s.t)}</b><p>${h(s.d)}</p>
      <div class="row" style="justify-content:space-between;margin-top:10px"><button class="coach-skip">Beenden</button>${s.next || !el ? `<button class="btn primary small coach-next">${s.last ? 'Fertig' : 'Weiter'}</button>` : '<span class="coach-hint">👆 Tipp drauf</span>'}</div>`;
    place();
  }
  function advance() { i++; if (i >= steps.length) { end(); return; } setTimeout(() => show(0), 380); }
  root.addEventListener('click', e => {
    if (e.target.closest('.coach-skip')) { end(); return; }
    if (e.target.closest('.coach-next')) { advance(); return; }
  });
  // Tipp auf die Fläche: liegt er im hervorgehobenen Knopf, wird der echte Knopf gedrückt
  block.addEventListener('click', e => {
    const s = steps[i]; if (!el || s.next) return;
    const r = hole.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) { el.click(); advance(); }
    else tip.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 260 });
  });
  window.addEventListener('resize', place);
  closeSheet();
  show(0); loop();
}
// Das bisherige Karten-Tutorial durch das Mitmach-Tutorial ersetzen
showTour = function (role, then) { setTimeout(() => runCoach(role, then), 250); };
