/* Gundi – Ideen, Kontakte, Locations, Aufgaben, Ordner-Links und Einladungs-Links für Models & Helfer.
   Einladungs-Link: Die Infos stecken (komprimiert) hinter dem # in der Adresse. Dieser Teil wird nie an einen
   Server geschickt – er bleibt zwischen deinem und dem anderen Handy. */
'use strict';

const ideasAll = () => Store.all('ideas').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
const contactsAll = () => Store.all('contacts').sort((a, b) => String(a.name).localeCompare(String(b.name), 'de'));
const locationsAll = () => Store.all('locations').sort((a, b) => String(a.name).localeCompare(String(b.name), 'de'));
const tasksOf = pid => Store.where('tasks', 'pid', pid).sort((a, b) => (a.done - b.done) || String(a.due || '9999').localeCompare(String(b.due || '9999')) || (a.createdAt - b.createdAt));
const invitesAll = () => Store.all('invites').sort((a, b) => String((a.data.days[0] || {}).date || '').localeCompare(String((b.data.days[0] || {}).date || '')));

// ======================================================================
// Ideen
// ======================================================================
function viewIdeas() {
  const all = ideasAll(), open = all.filter(i => i.status !== 'umgesetzt'), done = all.filter(i => i.status === 'umgesetzt');
  const card = i => {
    let host = ''; try { host = i.url ? new URL(i.url).hostname.replace(/^www\./, '') : ''; } catch (e) { }
    return `<div class="mcard"><div class="body">${i.title ? `<b style="font-family:var(--display);font-size:17px">${h(i.title)}</b>` : ''}${i.text ? `<p style="white-space:pre-wrap;margin-top:${i.title ? 6 : 0}px">${h(i.text)}</p>` : ''}
      ${i.url ? `<a class="faint" href="${/^https?:\/\//.test(i.url) ? h(i.url) : '#'}" target="_blank" rel="noopener" style="display:block;margin-top:6px">${h(host || i.url)} ↗</a>` : ''}
      <div class="row" style="margin-top:10px;gap:6px">${i.status === 'umgesetzt' ? `<a class="btn small" href="#p/${i.pid}/ueberblick">Zum Projekt</a>` : `<button class="btn small primary" data-fx="idea-project" data-id="${i.id}">Projekt daraus</button>`}<button class="btn small ghost" data-fx="idea-edit" data-id="${i.id}">Bearbeiten</button><span class="spacer"></span><span class="faint">${new Date(i.createdAt).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}</span></div></div></div>`;
  };
  return `<div class="sec-head"><h2>Ideen</h2><span class="faint">${open.length} offen</span></div>
    <form class="card stack" data-fxform="idea-add" style="margin-bottom:18px"><textarea class="inp" name="text" placeholder="Hook, Video-Idee, Location, Satz … einfach rein damit" style="min-height:70px"></textarea>
      <div class="row"><input class="inp" name="url" type="url" placeholder="Link (optional, z.B. TikTok)" style="flex:1;min-width:180px"><button class="btn primary">Speichern</button></div></form>
    ${open.length ? `<div class="masonry">${open.map(card).join('')}</div>` : `<div class="empty"><h3>Noch keine Ideen</h3><p>Alles, was dir unterwegs einfällt. Wenn eine Idee reif ist: „Projekt daraus“ – dann landet sie mit Link im neuen Projekt.</p></div>`}
    ${done.length ? `<h3 style="margin:22px 0 10px" class="eyebrow">Schon umgesetzt</h3><div class="masonry">${done.map(card).join('')}</div>` : ''}`;
}
function ideaSheet(id) {
  const i = Store.get('ideas', id); if (!i) return;
  const s = openSheet('Idee', `${fld('Titel', `<input class="inp" name="title" value="${h(i.title)}" placeholder="Kurzer Name">`)}${fld('Idee', `<textarea class="inp" name="text">${h(i.text)}</textarea>`)}${fld('Link', `<input class="inp" name="url" type="url" value="${h(i.url)}">`)}`,
    `<button class="btn danger left" id="id-del">Löschen</button><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="id-ok">Speichern</button>`);
  s.querySelector('#id-ok').onclick = () => { Object.assign(i, formData(s)); Store.put('ideas', i); closeSheet(); };
  s.querySelector('#id-del').onclick = async () => { closeSheet(); if (await confirmSheet('Idee löschen?')) Store.del('ideas', i.id); };
}
function ideaToProject(id) {
  const i = Store.get('ideas', id); if (!i) return;
  const name = i.title || (i.text || 'Neue Idee').split('\n')[0].slice(0, 48);
  const p = Store.put('projects', { name, type: 'exakt', client: '', date: '', format: '9:16', status: 'idee', idea: i.text || '', notes: '', loc: {} }, { silent: true });
  if (i.url) Store.put('board', { pid: p.id, kind: 'link', section: 'Look', text: 'Aus der Idee', url: i.url }, { silent: true });
  i.status = 'umgesetzt'; i.pid = p.id; Store.put('ideas', i, { silent: true });
  Store.emit('*'); toast('Projekt angelegt'); go(`#p/${p.id}/ueberblick`);
}

// ======================================================================
// Kontakte (projektübergreifend)
// ======================================================================
function viewContacts() {
  const q = (UI.contactQ || '').toLowerCase();
  const all = contactsAll().filter(c => !q || (c.name + ' ' + (c.role || '') + ' ' + (c.task || '')).toLowerCase().includes(q));
  const uses = cid => Store.all('people').filter(x => x.cid === cid).length;
  return `<div class="sec-head"><h2>Kontakte</h2><button class="btn primary" data-fx="contact-new">+ Kontakt</button></div>
    <input class="inp" id="contact-q" placeholder="Suchen …" value="${h(UI.contactQ || '')}" style="max-width:340px;margin-bottom:14px">
    ${all.length ? ROLES.filter(r => all.some(c => (c.role || 'Sonstiges') === r)).map(r => `<div class="gear-group"><div class="eyebrow">${h(r)}</div>${all.filter(c => (c.role || 'Sonstiges') === r).map(c => `
      <div class="gear-row" data-fx="contact-edit" data-id="${c.id}" style="grid-template-columns:minmax(0,1fr) auto"><div style="min-width:0"><b>${h(c.name)}</b><div class="faint">${[c.task, c.phone, c.insta].filter(Boolean).map(h).join(' · ')}</div></div><span class="faint">${uses(c.id) ? uses(c.id) + ' Dreh' + (uses(c.id) === 1 ? '' : 's') : ''}</span></div>`).join('')}</div>`).join('')
      : `<div class="empty"><h3>${q ? 'Niemand gefunden' : 'Noch keine Kontakte'}</h3><p>Personen, die du in einem Projekt anlegst, landen automatisch hier.</p></div>`}`;
}
function contactSheet(id) {
  const c = id ? Store.get('contacts', id) : { name: '', role: 'Model / Darsteller', task: '', phone: '', email: '', emergency: '', insta: '', note: '' };
  const s = openSheet(id ? c.name : 'Neuer Kontakt', `
    ${fld('Name', `<input class="inp" name="name" value="${h(c.name)}" placeholder="Vor- und Nachname">`)}
    <div class="form-grid">${fld('Rolle', sel('role', c.role, ROLES))}${fld('Was macht die Person?', `<input class="inp" name="task" value="${h(c.task)}" placeholder="z.B. Model, Helfer, Styling">`)}</div>
    <div class="form-grid">${fld('Telefon', `<input class="inp mono" name="phone" value="${h(c.phone)}" inputmode="tel">`)}${fld('E-Mail', `<input class="inp" name="email" type="email" value="${h(c.email)}">`)}</div>
    <div class="form-grid">${fld('Instagram', `<input class="inp" name="insta" value="${h(c.insta)}" placeholder="@name">`)}${fld('Notfallkontakt', `<input class="inp" name="emergency" value="${h(c.emergency)}">`)}</div>
    <div class="form-grid">${fld('Essen', sel('diet', c.diet || '', [['', 'unbekannt'], ['alles', 'Allesesser'], ['vegetarisch', 'Vegetarisch'], ['vegan', 'Vegan']]))}${fld('Volljährig', sel('adult', c.adult || '', [['', 'unbekannt'], ['ja', 'Ja, 18+'], ['nein', 'Nein']]))}</div>
    ${fld('Allergien / Unverträglichkeiten', `<input class="inp" name="allergies" value="${h(c.allergies)}">`)}
    ${fld('Notiz', `<input class="inp" name="note" value="${h(c.note)}" placeholder="Besonderheiten …">`)}`,
    `${id ? '<button class="btn danger left" id="ct-del">Löschen</button>' : ''}<button class="btn" data-close>Abbrechen</button><button class="btn primary" id="ct-ok">Speichern</button>`);
  s.querySelector('#ct-ok').onclick = () => {
    const d = formData(s); if (!d.name) { toast('Gib einen Namen ein'); return; }
    Object.assign(c, d); Store.put('contacts', c, { silent: true });
    // Änderungen auch in die Projekte übernehmen, in denen die Person dabei ist
    Store.all('people').filter(x => x.cid === c.id).forEach(x => { Object.assign(x, { name: c.name, phone: c.phone, email: c.email, emergency: c.emergency }); Store.put('people', x, { silent: true }); });
    Store.emit('contacts'); closeSheet();
  };
  const del = s.querySelector('#ct-del');
  if (del) del.onclick = async () => { closeSheet(); if (await confirmSheet(`${c.name} aus den Kontakten löschen? In bisherigen Projekten bleibt die Person stehen.`)) Store.del('contacts', c.id); };
}
function pickContactsSheet(pid) {
  const inProj = new Set(peopleOf(pid).map(x => x.cid).filter(Boolean));
  const all = contactsAll();
  if (!all.length) { toast('Noch keine Kontakte – leg die Person einmal neu an'); personSheet(pid, null); return; }
  const s = openSheet('Wer ist dabei?', ROLES.filter(r => all.some(c => (c.role || 'Sonstiges') === r)).map(r => `<div><div class="eyebrow" style="margin-bottom:6px">${h(r)}</div>${all.filter(c => (c.role || 'Sonstiges') === r).map(c => `<label class="row" style="gap:10px;padding:7px 0;border-bottom:1px solid var(--line)"><input type="checkbox" class="chk" value="${c.id}" ${inProj.has(c.id) ? 'checked disabled' : ''}><span style="flex:1"><b>${h(c.name)}</b> <span class="faint">${h(c.task || '')}</span></span>${inProj.has(c.id) ? '<span class="pill ok">dabei</span>' : ''}</label>`).join('')}</div>`).join(''),
    `<button class="btn" data-fx="person-new-from-pick" data-pid="${pid}">Neue Person</button><span class="spacer"></span><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="pc-ok">Übernehmen</button>`);
  s.querySelector('#pc-ok').onclick = () => {
    const ids = [...s.querySelectorAll('input:checked:not(:disabled)')].map(i => i.value);
    ids.forEach(cid => { const c = Store.get('contacts', cid); Store.put('people', { pid, cid, name: c.name, role: c.role, task: c.task, phone: c.phone, email: c.email, emergency: c.emergency, note: c.note || '', release: c.role === 'Model / Darsteller' ? 'offen' : 'nicht nötig' }, { silent: true }); });
    Store.emit('people'); closeSheet(); if (ids.length) toast(`${ids.length} Person${ids.length === 1 ? '' : 'en'} dabei`);
  };
}

// ======================================================================
// Locations (projektübergreifend)
// ======================================================================
const LOC_FIELDS = [['address', 'Adresse', 'Straße Nr., PLZ Ort'], ['contact', 'Ansprechpartner vor Ort', 'Name, Telefon'], ['parking', 'Zugang & Parken', ''], ['guest', 'Hinweise für Models & Helfer', 'z.B. keine Heizung – warm anziehen'], ['power', 'Strom & Steckdosen', ''], ['light', 'Licht & Sonne', 'Fenster nach Westen …'], ['notes', 'Maße & Notizen', 'Raum 5,00 × 4,00 m …']];
function viewLocations() {
  const all = locationsAll();
  return `<div class="sec-head"><h2>Locations</h2><button class="btn primary" data-fx="loc-new">+ Location</button></div>
    ${all.length ? `<div class="proj-grid">${all.map(l => `<div class="proj-card" data-fx="loc-edit" data-id="${l.id}" style="cursor:pointer">${(l.photos || [])[0] ? `<div class="thumb" data-blob="${l.photos[0]}" style="width:100%;height:120px;border-radius:8px"></div>` : ''}<div class="name">${l.fav ? '<span style="color:var(--tungsten)">★</span> ' : ''}${h(l.name)}</div><div class="meta">${h(l.address || 'Keine Adresse')}</div><div class="meta"><span class="faint">${projects().filter(p => p.locId === l.id).length} Projekte</span></div></div>`).join('')}</div>`
      : `<div class="empty"><h3>Noch keine Locations</h3><p>Leg Orte an, an denen du öfter drehst – Studio, Omas Werkstatt, Lieblingsspot. Oder speichere die Location aus einem Projekt.</p><button class="btn primary" data-fx="loc-new">Erste Location</button></div>`}`;
}
function locationSheet(id, fromProject) {
  const l = id ? Store.get('locations', id) : { name: fromProject ? (fromProject.loc || {}).name || '' : '', photos: [], ...(fromProject ? fromProject.loc : {}) };
  const photos = () => `<div class="row" style="gap:8px">${(l.photos || []).map((b, i) => `<div class="thumb" data-blob="${b}" style="width:96px;height:64px;position:relative"><button type="button" class="icon-btn" data-lpdel="${i}" style="position:absolute;top:-6px;right:-6px;width:24px;height:24px;background:var(--ink);color:var(--bg);border-radius:50%;font-size:12px">✕</button></div>`).join('')}<button type="button" class="btn small" data-lpadd="1">+ Fotos</button></div>`;
  const s = openSheet(id ? l.name : 'Neue Location', `
    ${fld('Name', `<input class="inp" name="name" value="${h(l.name)}" placeholder="z.B. Studio Augsburg">`)}
    ${LOC_FIELDS.map(([k, label, ph]) => fld(label, k === 'notes' ? `<textarea class="inp" name="${k}" placeholder="${h(ph)}">${h(l[k])}</textarea>` : `<input class="inp" name="${k}" value="${h(l[k])}" placeholder="${h(ph)}">`)).join('')}
    <div class="field"><span>Nächstes Krankenhaus (mit Notaufnahme)</span><div class="stack" style="gap:6px">
      <input class="inp" name="_hName" value="${h((l.hospital || {}).name)}" placeholder="Name">
      <input class="inp" name="_hAddr" value="${h((l.hospital || {}).address)}" placeholder="Adresse">
      <input class="inp mono" name="_hPhone" value="${h((l.hospital || {}).phone)}" placeholder="Telefon Notaufnahme" inputmode="tel">
      <input class="inp" name="_hInfo" value="${h((l.hospital || {}).info)}" placeholder="z.B. ca. 25 km, 27 Min. Fahrt"></div></div>
    <label class="row" style="gap:10px"><input type="checkbox" class="chk" name="fav" ${l.fav ? 'checked' : ''}>★ Stammort – beim Planen mit einem Tipp auswählbar (nie automatisch)</label>
    <div class="field"><span>Fotos</span><div id="lp">${photos()}</div></div>
    ${l.address ? `<a class="btn small" href="${mapsUrl(l.address)}" target="_blank" rel="noopener">In Google Maps ↗</a>` : ''}`,
    `${id ? '<button class="btn danger left" id="lc-del">Löschen</button>' : ''}<button class="btn" data-close>Abbrechen</button><button class="btn primary" id="lc-ok">Speichern</button>`);
  hydrate(s);
  s.addEventListener('click', e => {
    if (e.target.dataset.lpadd) pickImages(true, ids => { l.photos = [...(l.photos || []), ...ids]; s.querySelector('#lp').innerHTML = photos(); hydrate(s); });
    if (e.target.dataset.lpdel) { l.photos.splice(+e.target.dataset.lpdel, 1); s.querySelector('#lp').innerHTML = photos(); hydrate(s); }
  });
  s.querySelector('#lc-ok').onclick = () => {
    const d = formData(s); if (!d.name) { toast('Gib der Location einen Namen'); return; }
    l.hospital = d._hName ? { name: d._hName, address: d._hAddr || '', phone: d._hPhone || '', info: d._hInfo || '' } : null;
    ['_hName', '_hAddr', '_hPhone', '_hInfo'].forEach(k => delete d[k]);
    Object.assign(l, d); Store.put('locations', l, { silent: true });
    if (fromProject) { fromProject.locId = l.id; fromProject.loc = { ...(fromProject.loc || {}), name: l.name }; Store.put('projects', fromProject, { silent: true }); }
    Store.emit('locations'); closeSheet(); toast('Location gespeichert');
  };
  const del = s.querySelector('#lc-del');
  if (del) del.onclick = async () => { closeSheet(); if (await confirmSheet(`„${l.name}“ löschen? Projekte behalten ihre Angaben.`)) Store.del('locations', l.id); };
}
function applyLocation(pid, lid) {
  const p = project(pid), l = Store.get('locations', lid); if (!p || !l) return;
  p.locId = l.id;
  p.loc = { name: l.name, address: l.address || '', contact: l.contact || '', parking: l.parking || '', guest: l.guest || '', power: l.power || '', light: l.light || '', notes: l.notes || '' };
  Store.put('projects', p, { silent: true });
  daysOf(pid).forEach(d => { if (!d.address) { d.address = l.address || ''; d.place = d.place || l.name; Store.put('days', d, { silent: true }); } });
  if ((l.hospital || {}).name) p.loc.hospital = l.hospital;
  Store.emit('projects'); toast(`Location „${l.name}“ übernommen`);
}
// Krankenhaus für einen Drehtag: selbst eingetragen > aus der Location des Projekts
function hospOf(p, d) {
  if (d && d.hospital && d.hospital.name) return d.hospital;
  if (p && p.loc && p.loc.hospital && p.loc.hospital.name) return p.loc.hospital;
  const l = p && p.locId ? Store.get('locations', p.locId) : null;
  return (l && l.hospital) || {};
}
// Halle Wortelstetten: Krankenhaus einmalig nachtragen (recherchiert 07.12.2026, Quelle khdw.de)
const HALLE_HOSPITAL = { name: 'Kreisklinik St. Elisabeth Dillingen – Notaufnahme', address: 'Ziegelstraße 38, 89407 Dillingen an der Donau', phone: '09071 57 280', info: 'ca. 26 km, ca. 27 Min. Fahrt. Wertingen hat keine Notaufnahme mehr. Gleich weit: Donau-Ries Klinik Donauwörth, Neudegger Allee 6.' };
(function halleHospital(tries = 0) {
  if (!Store.idb && Store.persistent && tries < 20) { setTimeout(() => halleHospital(tries + 1), 1000); return; }
  setTimeout(() => {
    locationsAll().filter(l => /wortelstetten/i.test((l.name || '') + ' ' + (l.address || '')) && !(l.hospital || {}).name).forEach(l => {
      l.hospital = HALLE_HOSPITAL; Store.put('locations', l, { silent: true });
    });
  }, 3000);
})();
function locationPickerCard(p) {
  const all = locationsAll(), cur = p.locId ? Store.get('locations', p.locId) : null;
  return `<div class="card loc-pick" style="margin-bottom:18px"><div class="sec-head" style="margin-bottom:8px"><h2>${cur ? h(cur.name) : 'Welche Location?'}</h2>${cur ? '<span class="pill ok">gespeichert</span>' : ''}</div>
    <div class="row">${all.length ? `<select class="inp" style="flex:1;min-width:200px" data-fx-change="loc-apply" data-pid="${p.id}"><option value="">${cur ? 'Andere Location wählen …' : 'Gespeicherte Location wählen …'}</option>${all.map(l => `<option value="${l.id}">${h(l.name)}${l.address ? ' – ' + h(l.address) : ''}</option>`).join('')}</select>` : '<span class="faint" style="flex:1">Noch keine gespeicherten Locations.</span>'}
    <button class="btn" data-fx="loc-save-from" data-pid="${p.id}">${cur ? 'In der Liste aktualisieren' : 'Als Location speichern'}</button></div>
    ${cur && (cur.photos || []).length ? `<div class="row" style="margin-top:12px;gap:8px">${cur.photos.map(b => `<div class="thumb" data-blob="${b}" style="width:110px;height:72px"></div>`).join('')}</div>` : ''}</div>`;
}

// ======================================================================
// Aufgaben pro Person
// ======================================================================
function whoName(pid, who) { if (!who) return 'Ich'; const x = Store.get('people', who); return x ? x.name : '–'; }
function tabTasks(p) {
  const list = tasksOf(p.id), ppl = peopleOf(p.id);
  const open = list.filter(t => !t.done);
  const groups = [['', 'Ich'], ...ppl.map(x => [x.id, x.name])].filter(([id]) => list.some(t => (t.who || '') === id));
  return `<div class="sec-head"><h2>Aufgaben</h2><span class="faint">${open.length} offen</span></div>
    <form class="card" data-fxform="task-add" data-pid="${p.id}" style="margin-bottom:18px"><div class="row"><input class="inp" name="text" placeholder="Was muss passieren? z.B. Outfits mitbringen" style="flex:2;min-width:200px">
      <select class="inp" name="who" style="flex:1;min-width:130px"><option value="">Ich</option>${ppl.map(x => `<option value="${x.id}">${h(x.name)}</option>`).join('')}</select>
      <input class="inp" type="date" name="due" style="width:auto"><button class="btn primary">Hinzufügen</button></div></form>
    ${list.length ? groups.map(([id, name]) => `<div class="gear-group"><div class="eyebrow">${h(name)}</div>${list.filter(t => (t.who || '') === id).map(t => {
      const n = t.due ? daysUntil(t.due) : null;
      return `<div class="pack-item ${t.done ? 'done' : ''}" style="grid-template-columns:30px minmax(0,1fr) auto 36px"><input type="checkbox" ${t.done ? 'checked' : ''} data-fx="task-toggle" data-id="${t.id}" aria-label="Erledigt"><input class="inline-inp" data-bind="tasks|${t.id}|text" value="${h(t.text)}">${t.due ? `<span class="pill ${!t.done && n != null && n < 0 ? 'bad' : !t.done && n != null && n <= 2 ? 'warn' : ''}">${n === 0 ? 'heute' : fmtDate(t.due, false)}</span>` : '<span></span>'}<button class="icon-btn" data-fx="task-del" data-id="${t.id}" aria-label="Löschen">✕</button></div>`;
    }).join('')}</div>`).join('')
      : `<div class="empty"><h3>Noch keine Aufgaben</h3><p>Wer bringt was mit, wer macht was bis wann? Aufgaben für Models und Helfer stehen auch in ihrem Einladungs-Link.</p></div>`}`;
}
function myOpenTasks() {
  return projects().flatMap(p => tasksOf(p.id).filter(t => !t.done && !t.who).map(t => ({ ...t, p }))).sort((a, b) => String(a.due || '9999').localeCompare(String(b.due || '9999')));
}

// ======================================================================
// Ordner & Links im Projekt
// ======================================================================
function linksCard(p) {
  const links = p.links || [];
  return `<div class="card stack" style="margin-top:18px"><div class="sec-head" style="margin-bottom:0"><h2>Ordner & Links</h2><button class="btn small" data-fx="link-add" data-pid="${p.id}">+ Link</button></div>
    <p class="faint">Drive-Ordner (Rohmaterial, fertige Bilder), Musik, Briefing … Mit „Für Teilnehmer“ steht der Link auch im Einladungs-Link von Models und Helfern.</p>
    ${links.length ? links.map((l, i) => `<div class="row" style="gap:8px;padding:6px 0;border-bottom:1px solid var(--line)">
      <input class="inp" style="flex:1;min-width:120px" data-bind="projects|${p.id}|links.${i}.label" value="${h(l.label)}" placeholder="z.B. Fertige Bilder">
      <input class="inp" style="flex:2;min-width:180px" data-bind="projects|${p.id}|links.${i}.url" value="${h(l.url)}" placeholder="https://drive.google.com/…">
      <label class="row" style="gap:6px;font-size:13px"><input type="checkbox" class="chk" data-fx="link-share" data-pid="${p.id}" data-i="${i}" ${l.share ? 'checked' : ''}>Für Teilnehmer</label>
      ${/^https?:\/\//.test(l.url || '') ? `<a class="btn small" href="${h(l.url)}" target="_blank" rel="noopener">↗</a>` : ''}
      <button class="icon-btn" data-fx="link-del" data-pid="${p.id}" data-i="${i}" aria-label="Link löschen">✕</button></div>`).join('') : ''}</div>`;
}

// ======================================================================
// Einladungs-Link für Models & Helfer
// ======================================================================
async function packData(obj) {
  let bytes = new TextEncoder().encode(JSON.stringify(obj)), prefix = 'j';
  if (typeof CompressionStream !== 'undefined') {
    try { const cs = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw')); bytes = new Uint8Array(await new Response(cs).arrayBuffer()); prefix = 'z'; } catch (e) { }
  }
  let bin = ''; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return prefix + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function unpackData(code) {
  const prefix = code[0]; let b64 = code.slice(1).replace(/-/g, '+').replace(/_/g, '/'); while (b64.length % 4) b64 += '=';
  let bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  if (prefix === 'z') { const ds = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')); bytes = new Uint8Array(await new Response(ds).arrayBuffer()); }
  return JSON.parse(new TextDecoder().decode(bytes));
}
function buildInvite(pid, personId, withPhones) {
  const p = project(pid), me = Store.get('people', personId);
  const crew = peopleOf(pid).filter(x => x.id !== personId);
  return {
    app: 'gundi', v: 1, pid, sent: new Date().toISOString(), from: (typeof myName === 'function' && myName()) || ownerName() || '',
    project: p.name, client: p.client || '', art: artOf(p),
    person: me ? { name: me.name, role: me.role, task: me.task || '' } : null,
    days: daysOf(pid).map(d => ({ date: d.date, call: d.call, wrap: d.wrap, place: d.place, address: d.address, notes: d.notes, schedule: (d.schedule || []).filter(r => r.t || r.title), hospital: hospOf(project(pid), d).name ? hospOf(project(pid), d) : null })),
    team: crew.map(x => ({ name: x.name, role: x.role, task: x.task || '', phone: withPhones && x.role !== 'Model / Darsteller' ? x.phone || '' : '' })),
    tasks: tasksOf(pid).filter(t => t.who === personId).map(t => ({ text: t.text, due: t.due || '', done: !!t.done })),
    links: (p.links || []).filter(l => l.share && /^https?:\/\//.test(l.url || '')).map(l => ({ label: l.label || 'Link', url: l.url })),
    loc: p.loc ? { contact: p.loc.contact || '', parking: p.loc.parking || '', guest: p.loc.guest || '' } : null,
    fromPhone: localStorageGet('gundi.ownerPhone') || '',
  };
}
// Einladen: eigener Code für genau diese Person + Dreh-Infos. Der Steckbrief, der zurückkommt,
// füllt dann automatisch diesen Eintrag (über den Schlüssel k im Link).
async function ensureInviteKey(x) {
  let c = x.cid ? Store.get('contacts', x.cid) : null;
  if (!c) { c = Store.put('contacts', { name: x.name, role: x.role, task: x.task || '', phone: x.phone || '', email: x.email || '', emergency: x.emergency || '' }, { silent: true }); x.cid = c.id; }
  if (!c.key) { c.key = 'm-' + Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6); Store.put('contacts', c, { silent: true }); }
  if (!x.code) { x.code = await makeCode('model'); Store.put('codes', { code: x.code, role: 'model', who: x.name }, { silent: true }); }
  Store.put('people', x, { silent: true });
  return c.key;
}
async function inviteSheet(personId) {
  const x = Store.get('people', personId); if (!x) return;
  const p = project(x.pid);
  await ensureOwnerPhone();
  const key = await ensureInviteKey(x);
  let withPhones = true;
  const s = openSheet(`${x.name} einladen`, `
    <p class="muted">${h(firstName(x.name))} bekommt einen Link, füllt den Steckbrief aus – der landet automatisch hier.</p>
    <label class="row" style="gap:10px"><input type="checkbox" class="chk" id="iv-ph" checked>Nummern von Crew und Location mitschicken <span class="faint">(Nummern anderer Models nie)</span></label>
    <div class="card flat" id="iv-prev"></div>`,
    `<button class="btn" id="iv-copy">Kopieren</button>${x.phone ? '<a class="btn" id="iv-wa" target="_blank" rel="noopener">WhatsApp</a>' : ''}<button class="btn primary" id="iv-share">Teilen …</button>`);
  const make = async () => {
    const data = buildInvite(x.pid, personId, withPhones);
    const tel = waNum(localStorageGet('gundi.ownerPhone') || '');
    const url = `${location.origin}${location.pathname}?c=${encodeURIComponent(x.code)}&k=${encodeURIComponent(key)}${tel.length >= 10 ? '&t=' + tel : ''}#teil=${await packData(data)}`;
    const d0 = data.days[0];
    const text = `Hi ${firstName(x.name)}, du bist beim Exakt-${artOf(p) === 'video' ? 'Dreh' : 'Shooting'}${d0 && d0.date ? ' am ' + fmtDate(d0.date) : ''} dabei! Hier ist unsere App mit allen Infos. Link antippen, App installieren und kurz deinen Steckbrief ausfüllen:\n${url}\n\nFalls nach einem Code gefragt wird: ${x.code}`;
    s.querySelector('#iv-prev').innerHTML = `<b>${h(p.name)}</b><div class="faint">Code ${h(x.code)} · ${data.days.length} Termin${data.days.length === 1 ? '' : 'e'} · ${data.tasks.length} Aufgabe${data.tasks.length === 1 ? '' : 'n'}</div>${!data.days.length ? '<div class="alert" style="margin-top:8px">Noch kein Termin in der Dispo – das Model sieht dann noch kein Datum.</div>' : ''}`;
    const wa = s.querySelector('#iv-wa');
    if (wa) { let n = String(x.phone).replace(/[^\d+]/g, ''); if (n.startsWith('00')) n = n.slice(2); else if (n.startsWith('0')) n = '49' + n.slice(1); n = n.replace('+', ''); wa.href = `https://wa.me/${n}?text=${encodeURIComponent(text)}`; }
    return { text };
  };
  let cur = await make();
  const sent = () => { x.invited = Date.now(); Store.put('people', x, { silent: true }); };
  s.querySelector('#iv-ph').onchange = async e => { withPhones = e.target.checked; cur = await make(); };
  const wa = s.querySelector('#iv-wa'); if (wa) wa.addEventListener('click', sent);
  s.querySelector('#iv-copy').onclick = async () => { try { await navigator.clipboard.writeText(cur.text); toast('Kopiert – jetzt in WhatsApp einfügen'); sent(); } catch (e) { openSheet('Einladung', `<textarea class="inp" readonly style="min-height:200px">${h(cur.text)}</textarea>`); } };
  s.querySelector('#iv-share').onclick = async () => {
    if (navigator.share) { try { await navigator.share({ text: cur.text }); sent(); } catch (e) { } }
    else { try { await navigator.clipboard.writeText(cur.text); toast('Teilen geht hier nicht – kopiert'); sent(); } catch (e) { } }
  };
}
// Empfang: #teil=… öffnen → speichern → Ansicht
async function handleInvite(code) {
  localStorageSet('gundi.pendingTeil', '');
  try {
    const data = await unpackData(code);
    if (!data || data.app !== 'gundi') throw new Error('kein EXAKT-Planer-Link');
    const id = ('i' + (data.pid || '') + '-' + ((data.person && data.person.name) || 'x')).replace(/[^\w-]/g, '').slice(0, 60);
    // Pro Projekt nur eine Einladung: ältere Fassung (z.B. vor dem Steckbrief, anderer Name) ersetzen
    const older = data.pid ? Store.all('invites').filter(i => i.id !== id && i.data && i.data.pid === data.pid) : [];
    const old = Store.get('invites', id) || older[0];
    older.forEach(i => Store.del('invites', i.id, { silent: true }));
    Store.put('invites', { id, data, receivedAt: Date.now() }, { silent: true });
    if (getRole() === 'none') { localStorageSet('gundi.pendingInvite', id); location.replace('#start'); return; }
    location.replace(`#einladung/${id}`);
    if (old) setTimeout(() => toast('Infos aktualisiert'), 300);
    else if (isGast() && !localStorageGet('gundi.tour.gast')) setTimeout(() => showTour('gast'), 600);
  } catch (e) {
    location.replace('#start'); setTimeout(() => toast('Link lässt sich nicht öffnen – bitte neu schicken lassen'), 300);
  }
}
function viewInvite(id) {
  const inv = Store.get('invites', id);
  if (!inv) return `<div class="empty"><h3>Einladung nicht gefunden</h3><a class="btn" href="#start">Zum Start</a></div>`;
  const d = inv.data, me = d.person || {};
  const days = d.days || [];
  const dayHtml = x => {
    const hp = x.hospital || {};
    const n = x.date ? daysUntil(x.date) : null;
    return `<article class="dispo">
      <div class="dispo-top"><div class="dispo-date"><div class="eyebrow">${d.art && d.art !== 'video' ? 'Shooting-Tag' : 'Drehtag'}</div><h2>${x.date ? fmtDate(x.date) : 'Datum folgt'}</h2>${n != null ? `<span class="pill ${n >= 0 && n <= 3 ? 'warm' : ''}">${untilText(n)}</span>` : ''}</div>
        <div class="dispo-times"><div><small>Treffpunkt</small><b>${h(x.call || '--:--')}</b></div><div><small>Ende ca.</small><b>${h(x.wrap || '--:--')}</b></div></div></div>
      <div class="dispo-grid">
        <section><h3>Wo</h3>${x.place ? `<b>${h(x.place)}</b>` : ''}${x.address ? `<div class="muted">${h(x.address)}</div><a class="btn small" href="${mapsUrl(x.address)}" target="_blank" rel="noopener">Route ↗</a>` : '<div class="faint">Adresse folgt</div>'}${d.loc && d.loc.parking ? `<div style="margin-top:6px"><b>Zugang & Parken:</b> ${h(d.loc.parking)}</div>` : ''}${d.loc && d.loc.contact ? `<div><b>Vor Ort:</b> ${phoneLinks(d.loc.contact)}</div>` : ''}</section>
        ${hp.name ? `<details class="sos-mini"><summary>Nächstes Krankenhaus</summary><div class="faint">${h(hp.name)}${hp.address ? ', ' + h(hp.address) : ''}</div></details>` : ''}
      </div>
      ${(x.schedule || []).length ? `<section><h3>Ablauf</h3><div class="timeline">${x.schedule.map(r => `<div><span class="mono">${h(r.t || '--:--')}</span><span>${h(r.title || '')}</span></div>`).join('')}</div></section>` : ''}
      ${d.loc && d.loc.guest ? `<section><h3>Gut zu wissen</h3><p style="white-space:pre-wrap">${h(d.loc.guest)}</p></section>` : ''}
      ${x.notes ? `<section><h3>Info</h3><p style="white-space:pre-wrap">${h(x.notes)}</p></section>` : ''}
    </article>`;
  };
  const prof = isGast() && typeof getProfile === 'function' ? getProfile() : null;
  const first = (prof && (prof.first || firstName(prof.name))) || (me.name && !/^model\b/i.test(me.name) ? me.name.split(' ')[0] : '') || 'du';
  const d0 = days[0] || {}, n0 = d0.date ? daysUntil(d0.date) : null;
  const after = n0 != null && n0 < 0;
  const ev = d.art && d.art !== 'video' ? 'Shooting' : 'Dreh';
  return `${isGast() ? profileCard() : ''}<div class="invite-hero"><div class="ih-emoji">${after ? '🎞' : d.art === 'foto' ? '📷' : '🎬'}</div><div class="eyebrow">${d.from && !/exakt clothing/i.test(d.from) ? 'Einladung von ' + h(d.from) : 'Einladung zum Exakt-' + ev}</div>
      <h1>${after ? `Danke, ${h(first)}!` : `Schön, dass du dabei bist, ${h(first)}!`}</h1><p>${h(d.project)}${me.task ? ' · ' + h(me.task) : ''}</p>
      ${n0 != null ? `<div class="ih-count">${n0 > 1 ? `<b>${n0}</b> Tage bis zum ${ev}` : n0 === 1 ? `<b>Morgen</b> ist ${ev}` : n0 === 0 ? `<b>Heute</b> ist ${ev}` : `Das ${ev} ist vorbei – deine Bilder findest du unten`.replace('Das Dreh', 'Der Dreh')}</div>` : ''}</div>
    ${(d.links || []).length ? `<div class="card stack" style="margin-bottom:16px"><h2>${after ? 'Deine Bilder & Videos' : 'Ordner & Links'}</h2>${d.links.map(l => `<a class="btn ${after ? 'primary' : ''}" style="justify-content:space-between" href="${/^https?:\/\//.test(l.url) ? h(l.url) : '#'}" target="_blank" rel="noopener"><span>${h(l.label)}</span><span>↗</span></a>`).join('')}</div>` : ''}
    ${(d.tasks || []).length ? `<div class="card stack" style="margin-bottom:16px"><h2>Deine Aufgaben</h2>${d.tasks.map(t => `<div class="row" style="gap:10px;padding:6px 0;border-bottom:1px solid var(--line)"><span>${t.done ? '✓' : '○'}</span><span style="flex:1">${h(t.text)}</span>${t.due ? `<span class="pill">${fmtDate(t.due, false)}</span>` : ''}</div>`).join('')}</div>` : ''}
    ${days.map(dayHtml).join('') || '<div class="empty"><h3>Termin folgt</h3></div>'}
    ${(d.team || []).length ? `<div class="card stack"><h2>Wer ist dabei</h2><div class="ppl">${d.team.map(x => `<div class="person"><div><b>${h(x.name)}</b><div class="faint">${h(x.task || x.role || '')}</div></div>${telLink(x.phone)}</div>`).join('')}</div></div>` : ''}
    ${isStandalone() ? '' : `<div class="card stack install-card" style="margin-top:16px"><h2>EXAKT Planer aufs Handy holen</h2>
      <ol class="steps"><li>Unten auf <b>Teilen</b> <span class="key">⬆︎</span></li><li><b>Zum Home-Bildschirm</b></li><li><b>Als Web-App öffnen</b> an → Hinzufügen</li><li>EXAKT Planer öffnen. Fehlt der Dreh? <b>Link einfügen</b></li></ol>
      <button class="btn" data-fx="copy-self">Link kopieren (für Schritt 4)</button></div>`}
    <p class="faint" style="margin-top:14px">Stand: ${new Date(d.sent).toLocaleString('de-DE')} · Bei Änderungen bekommst du einen neuen Link.</p>
    <div class="row" style="margin-top:10px"><button class="btn danger small" data-fx="invite-del" data-id="${inv.id}">Einladung entfernen</button></div>`;
}
function invitesCard() {
  const list = invitesAll(); if (!list.length) return '';
  return `<div class="card" style="margin-bottom:18px"><div class="sec-head"><h2>Deine Einladungen</h2></div><div class="agenda">${list.map(i => { const d0 = i.data.days[0] || {}; const dt = d0.date ? new Date(d0.date + 'T12:00:00') : null; return `<a href="#einladung/${i.id}"><div class="d">${dt ? `<b>${dt.getDate()}</b><small>${dt.toLocaleDateString('de-DE', { month: 'short' })}</small>` : '<b>–</b>'}</div><div class="w"><b>${h(i.data.project)}</b><span class="faint">${d0.call ? 'Treffpunkt ' + h(d0.call) : ''}${d0.place ? ' · ' + h(d0.place) : ''}</span></div><span class="faint">›</span></a>`; }).join('')}</div></div>`;
}

// ======================================================================
// Ereignisse
// ======================================================================
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-fx]'); if (!b) return;
  const id = b.dataset.id, pid = b.dataset.pid;
  switch (b.dataset.fx) {
    case 'idea-project': ideaToProject(id); break;
    case 'idea-edit': ideaSheet(id); break;
    case 'contact-new': contactSheet(null); break;
    case 'contact-edit': contactSheet(id); break;
    case 'contacts-pick': pickContactsSheet(pid); break;
    case 'person-new-from-pick': closeSheet(); personSheet(pid, null); break;
    case 'loc-new': locationSheet(null, null); break;
    case 'loc-edit': locationSheet(id, null); break;
    case 'loc-save-from': { const p = project(pid); if (p.locId && Store.get('locations', p.locId)) { const l = Store.get('locations', p.locId); Object.assign(l, p.loc || {}, { name: (p.loc || {}).name || l.name }); Store.put('locations', l); toast('Location aktualisiert'); } else locationSheet(null, p); break; }
    case 'task-toggle': { const t = Store.get('tasks', id); t.done = !t.done; Store.put('tasks', t); break; }
    case 'task-del': Store.del('tasks', id); break;
    case 'link-add': { const p = project(pid); (p.links = p.links || []).push({ label: '', url: '', share: false }); Store.put('projects', p); break; }
    case 'link-del': { const p = project(pid); p.links.splice(+b.dataset.i, 1); Store.put('projects', p); break; }
    case 'link-share': { const p = project(pid); p.links[+b.dataset.i].share = b.checked; Store.put('projects', p, { silent: true }); break; }
    case 'invite': inviteSheet(id); break;
    case 'invite-del': if (await confirmSheet('Diese Einladung von deinem Gerät entfernen?', 'Entfernen')) { Store.del('invites', id); go('#start'); } break;
  }
}, true);
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.fxChange === 'loc-apply' && el.value) applyLocation(el.dataset.pid, el.value);
}, true);
document.addEventListener('input', e => {
  if (e.target.id === 'contact-q') { UI.contactQ = e.target.value; clearTimeout(UI._cq); UI._cq = setTimeout(() => { const pos = e.target.selectionStart; render(); const n = $('#contact-q'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 250); }
}, true);
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-fxform]'); if (!f) return;
  if (f.dataset.fxform === 'idea-add') {
    e.preventDefault(); e.stopPropagation();
    const d = formData(f); if (!d.text && !d.url) { toast('Schreib etwas zur Idee'); return; }
    Store.put('ideas', { text: d.text, url: d.url, title: '', status: 'offen' }); toast('Idee gespeichert');
  }
  if (f.dataset.fxform === 'task-add') {
    e.preventDefault(); e.stopPropagation();
    const d = formData(f); if (!d.text) { f.querySelector('[name=text]').focus(); return; }
    Store.put('tasks', { pid: f.dataset.pid, text: d.text, who: d.who || '', due: d.due || '', done: false });
    setTimeout(() => { const n = document.querySelector('[data-fxform=task-add] [name=text]'); if (n) n.focus(); }, 0);
  }
}, true);


// ======================================================================
// Paket-Link: Locations / Kontakte per Link hinzufügen (z.B. von Brabe vorbereitet)
// ======================================================================
async function handlePaket(code) {
  try {
    const d = await unpackData(code);
    if (!d || d.app !== 'gundi' || d.kind !== 'paket') throw new Error('kein Paket');
    const names = [];
    for (const l of d.locations || []) {
      const ex = locationsAll().find(x => (l.key && x.key === l.key) || x.name === l.name);
      const doc = Object.assign(ex || { photos: [] }, l);
      Store.put('locations', doc, { silent: true }); names.push(l.name);
    }
    for (const c of d.contacts || []) {
      const ex = contactsAll().find(x => (c.key && x.key === c.key) || x.name === c.name);
      const doc = Store.put('contacts', Object.assign(ex || {}, c), { silent: true }); names.push(c.name);
      if (c.steckbrief) Store.all('people').filter(x => x.cid === doc.id).forEach(x => { Object.assign(x, { name: doc.name, phone: doc.phone, email: doc.email || x.email, emergency: doc.emergency || x.emergency }); Store.put('people', x, { silent: true }); });
    }
    // Projekte (von Brabe vorbereitet): gleicher Name schon da → nicht doppelt anlegen
    let firstPid = null;
    for (const pr of d.projects || []) {
      if (projects().some(x => x.name === pr.name)) { names.push(pr.name + ' (schon da)'); continue; }
      const art = pr.art || 'video';
      const p = Store.put('projects', { name: pr.name, type: 'exakt', art, date: pr.date || '', format: pr.format || '9:16', status: 'planung', idea: pr.idea || '', notes: '', loc: {} }, { silent: true });
      if (pr.date) Store.put('days', { pid: p.id, date: pr.date, call: '', wrap: '', place: '', address: '', schedule: [], contacts: [], notes: '' }, { silent: true });
      if (typeof CHECK_TEMPLATES !== 'undefined') { let i = 0; for (const [ph, list] of Object.entries(checkItemsFor(art, CHECK_TEMPLATES.grund.items))) for (const text of list) Store.put('checks', { pid: p.id, phase: ph, text, done: false, n: i++ }, { silent: true }); }
      const loc = pr.location && locationsAll().find(l => l.name === pr.location);
      if (loc) applyLocation(p.id, loc.id);
      firstPid = firstPid || p.id; names.push(pr.name);
    }
    Store.emit('*');
    if (firstPid || (d.projects || []).length) { location.replace('#projekte'); setTimeout(() => toast(`Angelegt: ${names.join(', ')}`), 300); return; }
    const st = (d.contacts || []).find(c => c.steckbrief);
    const pp = st ? Store.all('people').filter(x => { const c = x.cid && Store.get('contacts', x.cid); return c && c.key === st.key; }) : [];
    location.replace(pp.length ? `#p/${pp[0].pid}/personen` : d.locations && d.locations.length ? '#lib/orte' : '#lib/kontakte');
    setTimeout(() => toast(`Hinzugefügt: ${names.join(', ')}`), 300);
  } catch (e) { location.replace('#start'); setTimeout(() => toast('Paket-Link lässt sich nicht öffnen'), 300); }
}
function stammortField() {
  const favs = locationsAll().filter(l => l.fav), others = locationsAll().filter(l => !l.fav);
  if (!favs.length && !others.length) return '';
  return `<div class="field"><span>Drehort</span><div class="chips"><label class="chip"><input type="radio" name="_loc" value="" checked hidden>Noch offen</label>${favs.map(l => `<label class="chip"><input type="radio" name="_loc" value="${l.id}" hidden>★ ${h(l.name)}</label>`).join('')}${others.length ? `<select class="inp" name="_loc2" style="width:auto;min-height:36px"><option value="">Andere Location …</option>${others.map(l => `<option value="${l.id}">${h(l.name)}</option>`).join('')}</select>` : ''}</div></div>`;
}
document.addEventListener('change', e => {
  if (e.target.name === '_loc') { e.target.closest('.chips').querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c.contains(e.target))); }
}, true);

// Telefonnummern in einem Freitext antippbar machen
function phoneLinks(text) {
  return h(text).replace(/(\+?\d[\d\s\/-]{6,}\d)/g, m => `<a href="tel:${m.replace(/[^\d+]/g, '')}" class="mono">${m}</a>`);
}

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-fx="copy-self"]'); if (!b) return;
  e.preventDefault();
  const inv = Store.get('invites', (UI.route || {}).id); if (!inv) return;
  const url = `${location.origin}${location.pathname}#teil=${await packData(inv.data)}`;
  try { await navigator.clipboard.writeText(url); toast('Link kopiert'); } catch (err) { openSheet('Link', `<textarea class="inp" readonly style="min-height:140px">${h(url)}</textarea>`); }
}, true);

document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.ls; if (k) { localStorageSet(k, e.target.value.trim()); toast('Gespeichert'); } }, true);
