/* EXAKT Planer – Mehrere Videos in einem Projekt (08.12.2026).
   Ein Projekt = ein Drehtag. Darin beliebig viele Videos (Sammlung "deliv", dieselben Einträge wie unter
   „Schnitt & Lieferung“ – nichts doppelt anlegen). Jeder Shot gehört über s.vid zu einem Video.
   Planen → Videos zeigt jedes Video mit seinen Shots; der Dreh-Modus arbeitet Video für Video ab. */
'use strict';

const videosOf = pid => Store.where('deliv', 'pid', pid).filter(d => (d.kind || 'video') !== 'foto')
  .sort((a, b) => (a.order ?? a.createdAt ?? 0) - (b.order ?? b.createdAt ?? 0));
function shotGroups(pid) {
  const vids = videosOf(pid), all = shotsOf(pid);
  const g = vids.map((v, i) => ({ v, i: i + 1, shots: all.filter(s => s.vid === v.id) }));
  const loose = all.filter(s => !s.vid || !vids.some(v => v.id === s.vid));
  if (loose.length) g.push({ v: null, i: 0, shots: loose });
  return g;
}
const orderedShots = pid => videosOf(pid).length ? shotGroups(pid).flatMap(g => g.shots) : shotsOf(pid);
function shotLabel(pid, s) {
  if (!s) return '';
  const vids = videosOf(pid); if (!vids.length || !s.vid) return String(s.n);
  const vi = vids.findIndex(v => v.id === s.vid); if (vi < 0) return String(s.n);
  return `${vi + 1}.${shotsOf(pid).filter(x => x.vid === s.vid).findIndex(x => x.id === s.id) + 1}`;
}
const vidOf = s => s && s.vid ? Store.get('deliv', s.vid) : null;
const vidPeople = v => (v.models || []).map(id => Store.get('people', id)).filter(Boolean);
const FMT_SHORT = { '9:16': 'Hochformat', '16:9': 'Querformat', '1:1': 'Quadrat', '4:5': '4:5' };

// Dreh-Modus: Überschrift vor dem ersten Shot jedes Videos in der Leiste
function stripVid(pid, s, prev) {
  if (!videosOf(pid).length || (prev && (prev.vid || '') === (s.vid || ''))) return '';
  const v = vidOf(s);
  const done = v && shotsOf(pid).filter(x => x.vid === v.id).every(x => goodTake(pid, x.id));
  return `<span class="strip-vid">${v ? '🎬 ' + h(v.title) : 'Ohne Video'}${done ? ' ✓' : ''}</span>`;
}
// Dreh-Modus: Zeile über dem Shot-Titel – welches Video, wer wird gebraucht
function dmVidLine(s) {
  const v = vidOf(s); if (!v) return '';
  const ppl = vidPeople(v).map(x => firstName(x.name));
  return `<div class="dm-vid">🎬 ${h(v.title)}${ppl.length ? ' · ' + h(ppl.join(', ')) : ''}</div>`;
}

function videoSheet(pid, id) {
  const p = project(pid), v = id ? Store.get('deliv', id) : null;
  const d = JSON.parse(JSON.stringify(v || { title: '', format: p.format === '16:9' ? '16:9' : '9:16', models: [], idea: '' }));
  d.models = d.models || [];
  // Personen im Projekt + alle Models aus der Kartei, die noch nicht dabei sind ('c:<Kontakt-ID>')
  const inP = peopleOf(pid), inCids = new Set(inP.map(x => x.cid).filter(Boolean));
  const ppl = [...inP.map(x => ({ id: x.id, name: x.name })), ...castContacts().filter(c => isModelC(c) && !inCids.has(c.id)).map(c => ({ id: 'c:' + c.id, name: c.name }))];
  const s = openSheet(v ? 'Video bearbeiten' : 'Neues Video', `
    ${fld('Wie heißt das Video?', `<input class="inp" name="title" value="${h(d.title)}" placeholder="z.B. Spiegel-Hook">`)}
    <div class="sb-q"><span>Format</span><div class="chips" data-vk="format">${Object.entries(FMT_SHORT).map(([f, l]) => `<button type="button" class="chip ${d.format === f ? 'on' : ''}" data-v="${f}">${l}</button>`).join('')}</div></div>
    <div class="sb-q"><span>Wer ist zu sehen?</span>${ppl.length ? `<div class="chips" data-vk="models">${ppl.map(x => `<button type="button" class="chip ${d.models.includes(x.id) ? 'on' : ''}" data-v="${x.id}">${h(x.name)}</button>`).join('')}</div>` : '<span class="faint">Noch keine Models registriert.</span>'}</div>
    ${fld('Idee / Hook <em>(optional)</em>', `<textarea class="inp" name="idea" rows="2" placeholder="Worum geht es? Was passiert in der ersten Sekunde?">${h(d.idea || '')}</textarea>`)}`,
    `${v ? '<button class="btn danger left" id="vd-del">Löschen</button>' : ''}<button class="btn" data-close>Abbrechen</button><button class="btn primary" id="vd-ok">${v ? 'Speichern' : 'Anlegen'}</button>`);
  s.addEventListener('click', e => {
    const b = e.target.closest('[data-vk] [data-v]'); if (!b) return;
    if (b.parentElement.dataset.vk === 'format') { d.format = b.dataset.v; b.parentElement.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b)); }
    else { const i = d.models.indexOf(b.dataset.v); if (i < 0) d.models.push(b.dataset.v); else d.models.splice(i, 1); b.classList.toggle('on'); }
  });
  if (!v) setTimeout(() => { const i = s.querySelector('[name=title]'); if (i) i.focus(); }, 250);
  s.querySelector('#vd-ok').onclick = () => {
    const f = formData(s); if (!f.title) { toast('Gib dem Video einen Namen'); return; }
    const doc = v || { pid, kind: 'video', platform: d.format === '16:9' ? 'YouTube' : 'TikTok', length: null, due: '', status: 'schnitt', versions: [], feedback: [], checks: {}, order: Date.now() };
    // Models aus der Kartei automatisch ins Projekt holen (→ Personen, Einladung geht raus)
    const models = d.models.map(m => m.startsWith('c:') ? (addContactToProject(pid, m.slice(2), true) || {}).id : m).filter(Boolean);
    if (models.length !== d.models.length || d.models.some(m => m.startsWith('c:'))) Store.emit('people');
    Object.assign(doc, { title: f.title, idea: f.idea || '', format: d.format, models });
    Store.put('deliv', doc); closeSheet();
    if (!v) toast('Video angelegt – jetzt die Shots dazu');
  };
  const del = s.querySelector('#vd-del');
  if (del) del.onclick = async () => {
    closeSheet();
    if (!(await confirmSheet(`„${v.title}“ löschen? Die Shots bleiben erhalten und stehen dann unter „Ohne Video“.`, 'Löschen'))) return;
    shotsOf(pid).filter(x => x.vid === v.id).forEach(x => { x.vid = ''; Store.put('shots', x, { silent: true }); });
    Store.del('deliv', v.id);
  };
}

// Planen → Videos: jedes Video mit seinen Shots auf einer Seite
const _tabShotsFlat = tabShots;
tabShots = function (p) {
  if (artOf(p) === 'foto') return _tabShotsFlat(p);
  const vids = videosOf(p.id), all = shotsOf(p.id);
  const newVid = `<button class="btn primary" data-fx="vid-new" data-pid="${p.id}">+ Video</button>`;
  if (!vids.length && !all.length) return `<div class="empty"><h3>Noch kein Video</h3><p>Leg das erste Video an – Name, Format, wer zu sehen ist. Darin planst du dann die Shots.</p><button class="btn primary" data-fx="vid-new" data-pid="${p.id}">+ Erstes Video</button></div>`;
  if (!vids.length) return `<div class="card row vid-hint"><span style="flex:1">Mehrere Videos an diesem Tag? Leg sie an und sortier die Shots ein.</span>${newVid}</div>` + _tabShotsFlat(p);
  const isDone = s => goodTake(p.id, s.id) || s.status === 'gedreht';
  const meta = s => shotKind(s, p) === 'foto' ? [s.size, s.outfit, (+s.count || 1) + ' Bilder'].filter(Boolean).join(' · ') : [s.size, s.move, s.dur ? 'ca. ' + fmtSec(s.dur) : ''].filter(Boolean).join(' · ');
  const row = s => `<div class="shot ${isDone(s) ? 'done' : ''}" data-act="edit-shot" data-id="${s.id}">
      <div class="slate"><small>SHOT${shotKind(s, p) === 'foto' ? ' 📷' : ''}</small>${shotLabel(p.id, s)}</div>
      ${s.blob ? `<div class="thumb" data-blob="${s.blob}"></div>` : '<div></div>'}
      <div style="min-width:0"><div class="title">${h(s.title || 'Shot ohne Titel')}${byTag(s)}</div><div class="sub">${h(meta(s))}</div></div>
      <div class="side"><button class="pill ${isDone(s) ? 'ok' : 'warn'}" data-act="toggle-shot" data-id="${s.id}">${isDone(s) ? 'gedreht' : 'offen'}</button>
      <div class="order-btns"><button data-act="shot-up" data-id="${s.id}" aria-label="Nach oben">▲</button><button data-act="shot-down" data-id="${s.id}" aria-label="Nach unten">▼</button></div></div></div>`;
  const groups = shotGroups(p.id).map(g => g.v ? `<section class="vid-group">
      <button class="vid-head" data-fx="vid-edit" data-pid="${p.id}" data-id="${g.v.id}"><span class="vid-n">${g.i}</span><span class="vid-t"><b>🎬 ${h(g.v.title)}${byTag(g.v)}</b>
        <span class="faint">${[FMT_SHORT[g.v.format] || '', vidPeople(g.v).map(x => firstName(x.name)).join(', '), g.shots.length + ' Shot' + (g.shots.length === 1 ? '' : 's')].filter(Boolean).join(' · ')}</span>
        ${g.v.idea ? `<span class="muted vid-idea">${h(g.v.idea)}</span>` : ''}</span><span class="faint">✎</span></button>
      ${g.shots.length ? `<div class="shot-list">${g.shots.map(row).join('')}</div>` : ''}
      <button class="btn small vid-add" data-act="new-shot" data-pid="${p.id}" data-vid="${g.v.id}">+ Shot</button></section>`
    : `<section class="vid-group loose"><div class="vid-head static"><span class="vid-t"><b>Ohne Video</b><span class="faint">Shot antippen → oben ein Video wählen</span></span></div><div class="shot-list">${g.shots.map(row).join('')}</div></section>`).join('');
  return `<div class="sec-head"><h2>${vids.length} Video${vids.length === 1 ? '' : 's'} <span class="faint" style="font-family:var(--body);font-weight:500">· ${all.length} Shot${all.length === 1 ? '' : 's'}</span></h2>${newVid}</div>${groups}`;
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-fx="vid-new"], [data-fx="vid-edit"]'); if (!b) return;
  e.preventDefault();
  videoSheet(b.dataset.pid || (UI.route || {}).id, b.dataset.fx === 'vid-edit' ? b.dataset.id : null);
}, true);


/* ==== Wer ist dabei? (08.12.2026) ====
   Alle Kontakte (registrierte Models zuerst) stehen im Projekt direkt zum Antippen bereit.
   Antippen = beim Dreh dabei → Person im Projekt; bei Models mit Steckbrief geht die Einladung über
   invitesPush() automatisch an ihr Gerät. Nochmal antippen = vom Dreh nehmen. */
const isModelC = c => c.role === 'Model / Darsteller' || !!c.steckbrief;
const castContacts = () => contactsAll().slice().sort((a, b) => (isModelC(b) - isModelC(a)) || String(a.name).localeCompare(String(b.name), 'de'));
function addContactToProject(pid, cid, silent) {
  const ex = peopleOf(pid).find(x => x.cid === cid); if (ex) return ex;
  const c = Store.get('contacts', cid); if (!c) return null;
  const role = c.role || (c.steckbrief ? 'Model / Darsteller' : 'Sonstiges');
  return Store.put('people', { pid, cid, name: c.name, role, task: c.task || '', phone: c.phone || '', email: c.email || '', emergency: c.emergency || '', note: c.note || '', release: role === 'Model / Darsteller' ? 'offen' : 'nicht nötig' }, { silent });
}
function removePerson(id) {
  const x = Store.get('people', id); if (!x) return;
  videosOf(x.pid).filter(v => (v.models || []).includes(id)).forEach(v => { v.models = v.models.filter(m => m !== id); Store.put('deliv', v, { silent: true }); });
  Store.del('people', id);
}
function castPicker(p) {
  const all = castContacts(); if (!all.length) return '';
  const inProj = new Map(peopleOf(p.id).filter(x => x.cid).map(x => [x.cid, x]));
  const chip = c => `<button class="chip cast ${inProj.has(c.id) ? 'on' : ''}" data-fx="cast-toggle" data-pid="${p.id}" data-cid="${c.id}">${inProj.has(c.id) ? '✓ ' : '+ '}${h(c.name)}</button>`;
  const models = all.filter(isModelC), rest = all.filter(c => !isModelC(c));
  return `<div class="card flat cast-card"><div class="eyebrow">Wer ist beim Dreh dabei? <span class="faint" style="text-transform:none;letter-spacing:0">Antippen</span></div>
    ${models.length ? `<div class="chips">${models.map(chip).join('')}</div>` : ''}
    ${rest.length ? `<div class="faint cast-sub">Team &amp; andere</div><div class="chips">${rest.map(chip).join('')}</div>` : ''}</div>`;
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-fx="cast-toggle"]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const pid = b.dataset.pid, cid = b.dataset.cid, c = Store.get('contacts', cid);
  const x = peopleOf(pid).find(y => y.cid === cid);
  if (x) {
    if (!(await confirmSheet(`${firstName(x.name)} vom Dreh nehmen?`, 'Entfernen'))) return;
    removePerson(x.id); toast(`${firstName(x.name)} ist nicht mehr dabei`);
  } else {
    addContactToProject(pid, cid);
    toast(c && c.key ? `${firstName(c.name)} ist dabei – sieht es gleich in der App` : `${firstName(c.name)} ist dabei`);
  }
}, true);

/* ==== Termin, Format & Location ändern (08.12.2026) ====
   Ein Blatt für die Eckdaten – erreichbar über Tipp auf Datum/Format im Projektkopf oder Menü (…).
   Termin wird in Projekt UND Drehtag (Dispo) gleich gesetzt, sonst zeigt die Karte das alte Datum. */
function projBasicsSheet(pid) {
  const p = project(pid); if (!p) return;
  let fmt = p.format || '9:16', lid = p.locId || '';
  const locs = locationsAll();
  const s = openSheet('Termin, Format & Location', `
    ${fld('Drehtermin', `<input class="inp" type="date" name="date" value="${h(projDate(p))}">`)}
    <div class="sb-q"><span>Format</span><div class="chips" data-pk="fmt">${Object.entries(FORMATS).map(([k, l]) => `<button type="button" class="chip ${fmt === k ? 'on' : ''}" data-v="${k}">${h(l)}</button>`).join('')}</div></div>
    <div class="sb-q"><span>Location</span><div class="chips" data-pk="loc"><button type="button" class="chip ${!lid ? 'on' : ''}" data-v="">Noch offen</button>${locs.map(l => `<button type="button" class="chip ${lid === l.id ? 'on' : ''}" data-v="${l.id}">${l.fav ? '★ ' : ''}${h(l.name)}</button>`).join('')}</div>
      <a class="faint" href="#lib/orte" data-close style="font-size:13px">Neue Location in der Bibliothek anlegen ›</a></div>`,
    `<button class="btn" data-close>Abbrechen</button><button class="btn primary" id="pb-ok">Speichern</button>`);
  s.addEventListener('click', e => {
    const b = e.target.closest('[data-pk] [data-v]'); if (!b) return;
    if (b.parentElement.dataset.pk === 'fmt') fmt = b.dataset.v; else lid = b.dataset.v;
    b.parentElement.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b));
  });
  s.querySelector('#pb-ok').onclick = () => {
    const date = s.querySelector('[name=date]').value;
    p.date = date; p.format = fmt;
    if (!lid) { p.locId = ''; p.loc = {}; }
    Store.put('projects', p, { silent: true });
    const days = daysOf(pid);
    if (date && !days.length) Store.put('days', { pid, date, call: '', wrap: '', place: '', address: '', schedule: [], contacts: [], notes: '' }, { silent: true });
    else if (days[0] && days[0].date !== date) { days[0].date = date; Store.put('days', days[0], { silent: true }); }
    if (lid && lid !== (project(pid).locId || '')) applyLocation(pid, lid);
    Store.emit('projects'); Store.emit('days'); closeSheet(); toast('Gespeichert');
  };
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-fx="proj-basics"]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  projBasicsSheet(b.dataset.pid);
}, true);
