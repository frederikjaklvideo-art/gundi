/* EXAKT Planer – Projektart: Video, Fotos oder beides.
   Die Art steht in p.art ('video' | 'foto' | 'beides', alte Projekte = 'video') und entscheidet über
   Wörter (Shot/Motiv, Drehen/Shooten), Felder in der Shotliste, Dreh-Modus, Nachbearbeitung und Checklisten. */
'use strict';

const ARTS = [['video', '🎬', 'Video'], ['foto', '📷', 'Fotos'], ['beides', '🎬📷', 'Beides']];
const artOf = p => (p && p.art) || 'video';
const artLabel = p => { const a = ARTS.find(x => x[0] === artOf(p)); return a[1] + ' ' + a[2]; };
const shotKind = (s, p) => artOf(p) === 'beides' ? ((s && s.kind) || 'video') : artOf(p) === 'foto' ? 'foto' : 'video';

function W(p) {
  const a = artOf(p);
  if (a === 'foto') return { shot: 'Shot', shots: 'Shots', list: 'Shotliste', go: 'Shooten', mode: 'Shooting-Modus', date: 'Shooting-Termin', done: 'fotografiert', post: 'Auswahl & Bearbeitung', deliv: 'Bildpaket', add: '+ Shot' };
  if (a === 'beides') return { shot: 'Shot', shots: 'Shots', list: 'Shotliste', go: 'Shooten', mode: 'Set-Modus', date: 'Termin', done: 'erledigt', post: 'Schnitt, Bilder & Lieferung', deliv: 'Abgabe', add: '+ Neu' };
  return { shot: 'Shot', shots: 'Shots', list: 'Shotliste', go: 'Drehen', mode: 'Dreh-Modus', date: 'Drehtermin', done: 'gedreht', post: 'Schnitt & Lieferung', deliv: 'Video', add: '+ Shot' };
}
// Projekt-Navigation mit den passenden Wörtern
function projNav(p) {
  const w = W(p);
  return PROJ_NAV.map(g => Object.assign({}, g, {
    label: g.k === 'dreh' ? w.go : g.label,
    icon: g.k === 'dreh' && artOf(p) === 'foto' ? 'camera' : g.icon,
    tabs: g.tabs.map(([k, l]) => [k, k === 'shots' ? (artOf(p) === 'foto' ? 'Shots' : 'Videos') : k === 'set' ? w.mode : k === 'post' ? w.post : l]),
  }));
}

// Kurz-Erklärzeilen passend zur Art
const TIPS_ART = {
  foto: { shots: 'Jeder Shot mit Outfit und Anzahl Bilder.', set: 'Alles fürs Shooting auf einem Bildschirm.', post: 'Jedes Bildpaket: Auswahl, Bearbeitung, Feedback.' },
  beides: { shots: 'Jedes Video mit seinen Shots. Fotos tragen ein 📷.', set: 'Alles für den Tag auf einem Bildschirm.', post: 'Jedes Video und Bildpaket: Status, Feedback.' },
};
const tipFor = (p, tab) => ((TIPS_ART[artOf(p)] || {})[tab]) || TIPS[tab];

// Auswahl als große Kacheln (neues Projekt und „Art ändern“)
function artPick(cur) {
  return `<div class="art-pick" role="radiogroup">${ARTS.map(([k, i, l]) => `<button type="button" class="${cur === k ? 'on' : ''}" data-art="${k}" role="radio" aria-checked="${cur === k}"><i>${i}</i>${l}</button>`).join('')}</div>`;
}
function wireArtPick(root, onPick) {
  root.querySelectorAll('[data-art]').forEach(b => b.onclick = () => {
    root.querySelectorAll('[data-art]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); });
    onPick(b.dataset.art);
  });
}

// Grundcheck passend zur Art
const FOTO_CHECK = {
  vor: ['Bildliste fertig und mit Moritz abgestimmt', 'Outfits pro Shot festgelegt'],
  set: ['Shots im Shooting-Modus abhaken', 'Details fotografiert (Logo, Stick, Stoff)', 'Jedes Outfit in mehreren Posen', 'Bilder zwischendurch am Display gecheckt (Schärfe!)'],
  nach: ['Bildauswahl mit Moritz abgestimmt'],
};
const VIDEO_ONLY = ['Shotliste fertig und mit Moritz abgestimmt', 'Take-Log in „Am Set“ führen', 'Details und Zwischenschnitte gedreht', 'Hook-Varianten gedreht', 'Schnitt-Termin bzw. Abgabe festgelegt'];
function checkItemsFor(art, items) {
  const out = {};
  for (const [ph, list] of Object.entries(items)) {
    out[ph] = art === 'foto' ? list.filter(t => !VIDEO_ONLY.includes(t)).concat(FOTO_CHECK[ph] || []) : art === 'beides' ? list.concat(FOTO_CHECK[ph] || []) : list.slice();
  }
  return out;
}

// Nachbearbeitung: Wörter je Abgabe-Art
const DSTEPS_FOTO = { schnitt: 'Auswahl & Bearbeitung', feedback: 'Zur Freigabe', korrektur: 'Korrektur', final: 'Final', geliefert: 'Geliefert' };
const DELIVER_CHECK_FOTO = ['Auswahl mit Moritz abgestimmt', 'Farben einheitlich bearbeitet', 'Fussel und Hautstellen retuschiert', 'Logo / Produkt gut sichtbar', 'Exportgröße passt (Web / Instagram)', 'Dateiname nach Schema (Projekt_Bild_##)', 'Von Moritz freigegeben'];
const DFORMATS_FOTO = ['4:5', '1:1', '9:16', '3:2', '16:9'];
const delivKind = (d, p) => artOf(p) === 'beides' ? ((d && d.kind) || 'video') : artOf(p) === 'foto' ? 'foto' : 'video';

// Art eines bestehenden Projekts ändern (Tipp auf die Art im Projektkopf)
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act="art-change"]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const p = project(b.dataset.pid); if (!p) return;
  let pick = artOf(p);
  const s = openSheet('Was wird gemacht?', `${artPick(pick)}<p class="faint" style="margin:0">Davon hängen Shotliste, ${W(p).mode} und Nachbearbeitung ab. Nichts geht verloren.</p>`,
    `<button class="btn" data-close>Abbrechen</button><button class="btn primary" id="art-ok">Übernehmen</button>`);
  wireArtPick(s, a => pick = a);
  s.querySelector('#art-ok').onclick = () => { p.art = pick; Store.put('projects', p); closeSheet(); toast('Jetzt: ' + artLabel(p)); };
}, true);
