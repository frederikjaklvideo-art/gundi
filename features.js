/* Gundi – Erweiterungen: Checklisten (vor / am Set / nach), Genehmigungs-Check, Sicherungs-Log der Speicherkarten,
   Zeitbilanz, Zeitplan-Ampel am Set, Einverständnis (Model Release) zum Unterschreiben am Handy. */
'use strict';

// ======================================================================
// Checklisten-Vorlagen
// ======================================================================
const PHASES = [['vor', 'Vor dem Dreh'], ['set', 'Am Set'], ['nach', 'Nach dem Dreh']];
const CHECK_TEMPLATES = {
  grund: { name: 'Grundcheck (jeder Dreh)', items: {
    vor: ['Termin mit allen bestätigt', 'Location bestätigt, Adresse in der Dispo', 'Shotliste fertig und mit Moritz abgestimmt', 'Einverständnis aller Personen im Bild geklärt', 'Wetter gecheckt (bei Außendreh)', 'Alle Akkus geladen (Kamera, Licht, Gimbal, Handy)', 'Speicherkarten leer – vorher gesichert!', 'Packliste abgehakt', 'Tagesdispo am Vorabend an alle geschickt'],
    set: ['Location vor dem Aufbau fotografiert (zum Zurückräumen)', 'Take-Log in „Am Set“ führen', 'Details und Zwischenschnitte gedreht', 'Hook-Varianten gedreht', 'Behind-the-Scenes für Social Media', 'Location wie vorgefunden verlassen'],
    nach: ['Alle Karten zweifach gesichert (siehe Sicherung)', 'Projektordner nach Ordnerstruktur angelegt', 'Danke-Nachricht an alle Beteiligten', 'Zeitbilanz eingetragen', 'Schnitt-Termin bzw. Abgabe festgelegt'] } },
  produkt: { name: 'Produktdreh (Exakt)', items: {
    vor: ['Alle Teile in allen Farben/Größen dabei', 'Teile gebügelt und fusselfrei', 'Etiketten und Preisschilder ab', 'Fusselrolle und Klammern eingepackt'],
    set: ['Logo/Stick im Detail gedreht', 'Produkt einmal klar und ruhig im Bild (ohne Bewegung)', 'Stoff in Bewegung gezeigt', 'Packshot vor neutralem Hintergrund'],
    nach: ['Produktfotos an Moritz geschickt'] } },
  interview: { name: 'Interview', items: {
    vor: ['Fragen vorab an den Gast geschickt', 'Gast auf Outfit hingewiesen (keine feinen Streifen, kein grelles Weiß)', 'Ruhigen Raum ohne Hall ausgesucht'],
    set: ['Ton vor dem ersten Take angehört', 'Handy des Gastes auf lautlos', 'Am Ende: „Möchtest du noch etwas sagen?“'],
    nach: ['Freigabe der Aussagen beim Gast eingeholt (falls vereinbart)'] } },
  event: { name: 'Event', items: {
    vor: ['Ablaufplan vom Veranstalter erhalten', 'Ansprechpartner vor Ort mit Telefon in „Personen“', 'Hinweis auf Foto/Video am Eingang geklärt', 'Ersatzakkus und -karten eingepackt'],
    set: ['Höhepunkte laut Ablauf nicht verpasst', 'Gäste, die nicht gefilmt werden wollen, gemerkt'],
    nach: ['Highlights-Auswahl an Veranstalter geschickt'] } },
  genehmigung: { name: 'Genehmigungen', items: {
    vor: ['Privatgelände: schriftliche Erlaubnis vom Eigentümer', 'Öffentlicher Raum mit Aufbauten oder Behinderung: Ordnungsamt / Filmservice der Stadt gefragt (Fristen je Stadt, z.B. Köln 10 Werktage)', 'Drohne: beim Luftfahrt-Bundesamt registriert, Flugzonen geprüft', 'Innenräume mit Publikumsverkehr (Laden, Café): Erlaubnis vom Betreiber', 'Musik im Video: Rechte geklärt (bei Kundenvideos)', 'Minderjährige im Bild: Einverständnis der Eltern'],
    set: ['Genehmigungen dabei (Handy oder Papier)'], nach: [] } },
};
const checksOf = pid => Store.where('checks', 'pid', pid).sort((a, b) => (a.n ?? a.createdAt) - (b.n ?? b.createdAt));
const cardsOf = pid => Store.where('cards', 'pid', pid).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));

function checkColumn(p, ph, label) {
  const items = checksOf(p.id).filter(c => c.phase === ph);
  return `<div class="card stack"><div class="row"><h2 style="flex:1">${label}</h2><span class="mono faint">${items.filter(c => c.done).length}/${items.length}</span></div>
    <div>${items.map(c => `<div class="pack-item ${c.done ? 'done' : ''}" style="grid-template-columns:30px minmax(0,1fr) 36px"><input type="checkbox" ${c.done ? 'checked' : ''} data-fx="check-toggle" data-id="${c.id}" aria-label="Erledigt"><input class="inline-inp" data-bind="checks|${c.id}|text" value="${h(c.text)}"><button class="icon-btn" data-fx="check-del" data-id="${c.id}" aria-label="Entfernen">✕</button></div>`).join('') || '<p class="faint">Noch nichts.</p>'}</div>
    <form class="row" data-fxform="check-add" data-pid="${p.id}" data-phase="${ph}"><input class="inp" name="text" placeholder="Eigener Punkt …" style="flex:1;min-width:0"><button class="btn small">+</button></form></div>`;
}
function tabChecks(p) {
  const all = checksOf(p.id).filter(c => c.phase !== 'nach');
  const done = all.filter(c => c.done).length;
  return `<div class="sec-head"><h2>Checklisten</h2><span class="mono faint">${done} / ${all.length} erledigt</span><button class="btn" data-fx="tpl" data-pid="${p.id}">+ Vorlage</button></div>
    ${all.length ? `<div class="bar" style="margin:0 0 18px"><span style="width:${done / all.length * 100}%"></span></div>` : '<p class="muted" style="margin:0 0 16px">Vorlagen: Grundcheck, Produktdreh, Interview, Event, Genehmigungen – oder eigene Punkte.</p>'}
    <div class="grid2">${checkColumn(p, 'vor', 'Vor dem Dreh')}${checkColumn(p, 'set', 'Am Set')}</div>
    <p class="faint" style="margin-top:14px">Die Punkte für danach stehen unter „Danach → Sicherung & Bilanz“.</p>`;
}
function tabBackup(p) {
  return `<div class="sec-head"><h2>Sicherung & Bilanz</h2></div><div class="grid2"><div class="stack">${backupBlock(p)}${checkColumn(p, 'nach', 'Nach dem Dreh')}</div><div class="stack">${timeCard(p, true)}${balanceBlock(p)}</div></div>`;
}

// ---------- Sicherungs-Log: Karte erst formatieren, wenn zweimal gesichert ----------
function backupBlock(p) {
  const cards = cardsOf(p.id);
  return `<div class="card stack"><h2>Speicherkarten sichern</h2>
    <p class="faint" style="margin:0">Formatieren erst, wenn beide Häkchen gesetzt sind. Drive nur online im Browser prüfen – eine lokale Datei heißt nicht, dass sie hochgeladen ist.</p>
    ${cards.map(c => {
      const ok = c.intenso && c.drive;
      return `<div class="card stack" style="padding:10px 12px">
        <div class="row"><input class="inline-inp" style="flex:1;font-weight:600" data-bind="cards|${c.id}|name" value="${h(c.name)}"><span class="pill ${ok ? 'ok' : 'bad'}">${ok ? 'Formatieren erlaubt' : 'Nicht formatieren'}</span><button class="icon-btn" data-fx="card-del" data-id="${c.id}" aria-label="Karte entfernen">✕</button></div>
        <input class="inline-inp" data-bind="cards|${c.id}|content" value="${h(c.content)}" placeholder="Was ist drauf? z.B. Shot 1–4, B-Roll">
        <label class="row" style="gap:8px"><input type="checkbox" ${c.intenso ? 'checked' : ''} data-fx="card-flag" data-k="intenso" data-id="${c.id}" style="width:20px;height:20px">Auf INTENSO kopiert</label>
        <label class="row" style="gap:8px"><input type="checkbox" ${c.drive ? 'checked' : ''} data-fx="card-flag" data-k="drive" data-id="${c.id}" style="width:20px;height:20px">In Google Drive – online geprüft</label>
      </div>`;
    }).join('')}
    <div><button class="btn small" data-fx="card-add" data-pid="${p.id}">+ Speicherkarte</button></div></div>`;
}

// ---------- Zeitbilanz: geplant gegen tatsächlich (hilft bei der nächsten Kalkulation) ----------
function minutesOf(t) { if (!t) return null; const [a, b] = t.split(':').map(Number); return a * 60 + b; }
function fmtMin(m) { if (m == null) return '–'; const s = m < 0 ? '−' : ''; m = Math.abs(m); return `${s}${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} h`; }
function balanceBlock(p) {
  const days = daysOf(p.id);
  if (!days.length) return '';
  return `<div class="card stack"><h2>Zeitbilanz</h2>${days.map(d => {
    const plan = minutesOf(d.wrap) != null && minutesOf(d.call) != null ? minutesOf(d.wrap) - minutesOf(d.call) : null;
    const real = minutesOf(d.realWrap) != null && minutesOf(d.realCall) != null ? minutesOf(d.realWrap) - minutesOf(d.realCall) : null;
    return `<div class="stack" style="gap:6px"><b>${d.date ? fmtDate(d.date) : 'Drehtag'}</b>
      <div class="form-grid">${fld('Wirklich angefangen', `<input class="inp mono" type="time" data-bind="days|${d.id}|realCall" data-fx-rerender="1" value="${h(d.realCall)}">`)}${fld('Wirklich fertig', `<input class="inp mono" type="time" data-bind="days|${d.id}|realWrap" value="${h(d.realWrap)}">`)}</div>
      <div class="muted">Geplant ${fmtMin(plan)} · Tatsächlich ${fmtMin(real)}${plan != null && real != null ? ` · <b style="color:${real > plan ? 'var(--bad)' : 'var(--ok)'}">${real > plan ? '+' : ''}${fmtMin(real - plan)}</b>` : ''}</div></div>`;
  }).join('')}<p class="faint" style="margin:0">Wenn Drehs regelmäßig länger dauern als geplant, gehört das in die Kalkulation.</p></div>`;
}

function templateSheet(pid) {
  const have = new Set(checksOf(pid).map(c => c.text));
  const s = openSheet('Vorlage hinzufügen', Object.entries(CHECK_TEMPLATES).map(([k, t]) => {
    const n = Object.values(t.items).flat().length, dup = Object.values(t.items).flat().filter(x => have.has(x)).length;
    return `<button class="gear-row" style="width:100%;text-align:left;grid-template-columns:minmax(0,1fr) auto" data-tpl="${k}"><div><b>${h(t.name)}</b><div class="faint">${n} Punkte${dup ? ` · ${dup} schon drin` : ''}</div></div><span class="pill">+</span></button>`;
  }).join(''));
  s.querySelectorAll('[data-tpl]').forEach(b => b.onclick = () => {
    const t = CHECK_TEMPLATES[b.dataset.tpl]; let n = 0, i = checksOf(pid).length;
    for (const [ph, list] of Object.entries(t.items)) for (const text of list) { if (have.has(text)) continue; Store.put('checks', { pid, phase: ph, text, done: false, n: i++ }, { silent: true }); n++; }
    Store.emit('checks'); closeSheet(); toast(n ? `${n} Punkte hinzugefügt` : 'Alles schon drin');
  });
}

// ======================================================================
// Zeitplan-Ampel am Set
// ======================================================================
function nowMin() { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
function paceCard(p) {
  const day = daysOf(p.id).find(d => d.date === todayIso());
  if (!day || !day.call || !day.wrap) return '';
  const c = minutesOf(day.call), w = minutesOf(day.wrap), now = nowMin();
  const shots = shotsOf(p.id), done = shots.filter(s => goodTake(p.id, s.id)).length;
  const sch = (day.schedule || []).filter(r => r.t).sort((a, b) => a.t.localeCompare(b.t));
  const curRow = sch.filter(r => minutesOf(r.t) <= now).pop(), nextRow = sch.find(r => minutesOf(r.t) > now);
  let state = 'ok', msg = '';
  if (now < c) { msg = `Treffpunkt in ${fmtMin(c - now)}`; }
  else if (now > w) { state = done < shots.length ? 'bad' : 'ok'; msg = done < shots.length ? `Drehschluss überschritten · noch ${shots.length - done} Shots offen` : 'Alles im Kasten'; }
  else {
    const expected = shots.length * (now - c) / Math.max(1, w - c);
    const behind = expected - done;
    state = behind <= 0.5 ? 'ok' : behind <= 1.5 ? 'warn' : 'bad';
    const left = shots.length - done, rest = w - now;
    msg = `${done}/${shots.length} Shots · noch ${fmtMin(rest)} bis Drehschluss${left ? ` · ca. ${Math.round(rest / left)} min pro Shot` : ''}`;
  }
  const label = { ok: 'Im Plan', warn: 'Knapp', bad: 'Hinter dem Plan' }[state];
  return `<div class="pace ${state}"><div class="pace-dot"></div><div style="flex:1;min-width:0"><b>${label}</b><div>${h(msg)}</div>
    ${curRow || nextRow ? `<div class="faint">${curRow ? `Jetzt laut Ablauf: ${h(curRow.title || '')} (seit ${h(curRow.t)})` : ''}${nextRow ? `${curRow ? ' · ' : ''}Als Nächstes: ${h(nextRow.title || '')} um ${h(nextRow.t)}` : ''}</div>` : ''}</div></div>`;
}

// ======================================================================
// Einverständnis / Model Release
// ======================================================================
const RELEASE_VERSION = 'Entwurf 1 (05.12.2026)';
const USES = [['social', 'Social Media (Instagram, TikTok, YouTube)'], ['web', 'Website des Auftraggebers'], ['werbung', 'Werbung (auch bezahlte Anzeigen)'], ['portfolio', 'Portfolio von Exakt-Clothing-Nutzer (Referenz)']];
function ownerName() { return localStorageGet('gundi.owner') || 'Exakt Clothing'; }
function releaseText(x, p, opt) {
  const uses = USES.filter(([k]) => opt.uses.includes(k)).map(([, l]) => l.replace('Exakt-Clothing-Nutzer', ownerName()));
  return [
    `Einverständnis zu Foto- und Videoaufnahmen`,
    `Ich, ${x.name || '________'}, bin damit einverstanden, dass ${ownerName() || '________'} am ${fmtDate(opt.date)} im Rahmen des Projekts „${p.name}“${p.client ? ` (Auftraggeber: ${p.client})` : ''} Foto- und Videoaufnahmen von mir macht.`,
    `Die Aufnahmen dürfen bearbeitet und für folgende Zwecke veröffentlicht werden: ${uses.join('; ') || '—'}.`,
    `Dauer: ${opt.duration === 'unbefristet' ? 'zeitlich unbefristet' : 'bis ' + fmtDate(opt.until)}. Vergütung: ${opt.pay || 'keine'}.`,
    `Meine Daten (Name, Kontakt, Aufnahmen) werden nur für dieses Projekt verwendet. Ich kann meine Einwilligung jederzeit für die Zukunft widerrufen; bereits veröffentlichte Inhalte müssen dann nur soweit möglich entfernt werden.`,
    opt.minor ? `Die abgebildete Person ist minderjährig. Ein Erziehungsberechtigter unterschreibt mit.` : '',
  ].filter(Boolean);
}
function releaseSheet(personId) {
  const x = Store.get('people', personId); const p = project(x.pid);
  const opt = { date: (daysOf(p.id)[0] || {}).date || todayIso(), uses: ['social', 'web'], duration: 'unbefristet', until: '', pay: '', minor: false };
  const s = openSheet('Einverständnis', `
    <div class="alert" style="background:var(--warn-soft);color:var(--warn)">Entwurf – vor dem ersten Werbeauftrag von einer Fachperson prüfen lassen. Kein Rechtsrat.</div>
    ${fld('Aufnahmen durch (dein Name / Firma)', `<input class="inp" id="rl-owner" value="${h(ownerName())}" placeholder="Vor- und Nachname">`)}
    <div class="form-grid">${fld('Name', `<input class="inp" id="rl-name" value="${h(x.name)}">`)}${fld('Datum der Aufnahmen', `<input class="inp" type="date" id="rl-date" value="${h(opt.date)}">`)}</div>
    <div class="field"><span>Verwendung</span>${USES.map(([k, l]) => `<label class="row" style="gap:8px"><input type="checkbox" class="rl-use" value="${k}" ${opt.uses.includes(k) ? 'checked' : ''} style="width:20px;height:20px">${h(l.replace('Exakt-Clothing-Nutzer', ownerName()))}</label>`).join('')}</div>
    <div class="form-grid">${fld('Dauer', `<select class="inp" id="rl-dur"><option value="unbefristet">Unbefristet</option><option value="befristet">Befristet</option></select>`)}${fld('Befristet bis', `<input class="inp" type="date" id="rl-until">`)}</div>
    ${fld('Vergütung', `<input class="inp" id="rl-pay" placeholder="keine / 50 € / Kleidung">`)}
    <label class="row" style="gap:8px"><input type="checkbox" id="rl-minor" style="width:20px;height:20px">Person ist unter 18</label>
    <div class="card flat" id="rl-text" style="font-size:14px;line-height:1.5"></div>
    <div class="field"><span>Unterschrift ${h(x.name || '')}</span><canvas class="sig" id="rl-sig" width="600" height="200"></canvas><button class="btn small ghost" type="button" data-clear="rl-sig">Löschen</button></div>
    <div class="field" id="rl-g-wrap" hidden><span>Unterschrift Erziehungsberechtigte/r</span><canvas class="sig" id="rl-sig2" width="600" height="200"></canvas><button class="btn small ghost" type="button" data-clear="rl-sig2">Löschen</button></div>`,
    `<button class="btn" data-close>Abbrechen</button><button class="btn primary" id="rl-ok">Unterschrieben speichern</button>`);
  const read = () => ({ ...opt, date: s.querySelector('#rl-date').value, uses: [...s.querySelectorAll('.rl-use:checked')].map(c => c.value), duration: s.querySelector('#rl-dur').value, until: s.querySelector('#rl-until').value, pay: s.querySelector('#rl-pay').value.trim(), minor: s.querySelector('#rl-minor').checked });
  const upd = () => { const ow = s.querySelector('#rl-owner').value.trim(); if (ow) localStorageSet('gundi.owner', ow); const o = read(); x.name = s.querySelector('#rl-name').value.trim() || x.name; s.querySelector('#rl-text').innerHTML = releaseText(x, p, o).map((t, i) => i === 0 ? `<b>${h(t)}</b>` : `<p style="margin:8px 0 0">${h(t)}</p>`).join(''); s.querySelector('#rl-g-wrap').hidden = !o.minor; };
  s.addEventListener('input', upd); s.addEventListener('change', upd); upd();
  const pads = { 'rl-sig': sigPad(s.querySelector('#rl-sig')), 'rl-sig2': sigPad(s.querySelector('#rl-sig2')) };
  s.querySelectorAll('[data-clear]').forEach(b => b.onclick = () => pads[b.dataset.clear].clear());
  s.querySelector('#rl-ok').onclick = async () => {
    const o = read();
    if (!ownerName()) { toast('Trag ein, wer filmt'); return; }
    if (!o.uses.length) { toast('Mindestens eine Verwendung ankreuzen'); return; }
    if (pads['rl-sig'].empty()) { toast('Bitte unterschreiben lassen'); return; }
    if (o.minor && pads['rl-sig2'].empty()) { toast('Erziehungsberechtigte/r muss mit unterschreiben'); return; }
    const img = await releaseImage(releaseText(x, p, o), s.querySelector('#rl-sig'), o.minor ? s.querySelector('#rl-sig2') : null, x.name);
    const blob = await Store.putBlob(img);
    x.release = 'unterschrieben';
    x.releaseDoc = { blob, signedAt: new Date().toISOString(), version: RELEASE_VERSION, opt: o };
    Store.put('people', x); closeSheet(); toast('Einverständnis gespeichert');
  };
}
function sigPad(cv) {
  const ctx = cv.getContext('2d'); let drawing = false, has = false, last = null;
  const style = () => { ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#111'; };
  const clear = () => { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.strokeStyle = '#bbb'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(20, cv.height - 40); ctx.lineTo(cv.width - 20, cv.height - 40); ctx.stroke(); has = false; style(); };
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  cv.addEventListener('pointerdown', e => { drawing = true; last = pos(e); cv.setPointerCapture(e.pointerId); e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!drawing) return; const p = pos(e); ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); last = p; has = true; });
  ['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, () => { drawing = false; }));
  clear();
  return { clear, empty: () => !has };
}
// Ein Blatt als Bild: Text + Unterschriften + Zeitstempel
async function releaseImage(lines, sig, sig2, name) {
  const W = 1240, pad = 90, cv = document.createElement('canvas'), ctx = cv.getContext('2d');
  cv.width = W; cv.height = 1754; // A4-Verhältnis
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, cv.height);
  ctx.fillStyle = '#111'; let y = pad + 20;
  const wrap = (text, font, lh) => { ctx.font = font; const words = text.split(' '); let line = ''; for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > W - pad * 2) { ctx.fillText(line, pad, y); y += lh; line = w; } else line = t; } if (line) { ctx.fillText(line, pad, y); y += lh; } };
  wrap(lines[0], '700 46px Arial', 58); y += 20;
  lines.slice(1).forEach(t => { wrap(t, '28px Arial', 40); y += 18; });
  y += 30;
  const put = (c, label) => { ctx.drawImage(c, pad, y, 600, 200); y += 210; ctx.font = '24px Arial'; ctx.fillStyle = '#555'; ctx.fillText(label, pad, y); ctx.fillStyle = '#111'; y += 50; };
  put(sig, `Unterschrift ${name || ''}`);
  if (sig2) put(sig2, 'Unterschrift Erziehungsberechtigte/r');
  ctx.font = '22px Arial'; ctx.fillStyle = '#777';
  ctx.fillText(`Unterschrieben am ${new Date().toLocaleString('de-DE')} · ${RELEASE_VERSION} · erstellt mit dem EXAKT Planer`, pad, cv.height - pad);
  return new Promise(r => cv.toBlob(r, 'image/png'));
}
async function showRelease(personId) {
  const x = Store.get('people', personId); if (!x || !x.releaseDoc) return;
  const s = openSheet(`Einverständnis ${x.name}`, `<img data-blob="${x.releaseDoc.blob}" alt="Unterschriebenes Einverständnis" style="width:100%;border:1px solid var(--line);border-radius:8px"><p class="faint" style="margin:0">Unterschrieben am ${new Date(x.releaseDoc.signedAt).toLocaleString('de-DE')} · ${h(x.releaseDoc.version)}</p>`,
    `<button class="btn danger left" id="rl-revoke">Widerrufen / löschen</button><button class="btn" id="rl-dl">Als Bild</button><button class="btn" data-fx="release-pdf" data-id="${x.id}">Als PDF</button><button class="btn primary" data-close>Schließen</button>`);
  hydrate(s);
  s.querySelector('#rl-dl').onclick = async () => { const b = await Store.getBlob(x.releaseDoc.blob); if (b) download(`Einverstaendnis_${(x.name || 'Person').replace(/\s+/g, '_')}.png`, b); };
  s.querySelector('#rl-revoke').onclick = async () => { closeSheet(); if (await confirmSheet(`Einverständnis von ${x.name} löschen? Der Status springt auf „offen“.`)) { const b = x.releaseDoc.blob; x.releaseDoc = null; x.release = 'offen'; Store.put('people', x); Store.delBlob(b); } };
}

// ======================================================================
// Ereignisse der Erweiterungen (eigene Attribute data-fx, damit app.js unberührt bleibt)
// ======================================================================
document.addEventListener('click', e => {
  const b = e.target.closest('[data-fx]'); if (!b) return;
  e.stopPropagation();
  const id = b.dataset.id, pid = b.dataset.pid;
  switch (b.dataset.fx) {
    case 'tpl': e.preventDefault(); templateSheet(pid); break;
    case 'check-toggle': { const c = Store.get('checks', id); c.done = !c.done; Store.put('checks', c); break; }
    case 'check-del': e.preventDefault(); Store.del('checks', id); break;
    case 'card-add': e.preventDefault(); Store.put('cards', { pid, name: `Karte ${String.fromCharCode(65 + cardsOf(pid).length)}`, content: '', intenso: false, drive: false }); break;
    case 'card-del': e.preventDefault(); Store.del('cards', id); break;
    case 'card-flag': { const c = Store.get('cards', id); c[b.dataset.k] = !c[b.dataset.k]; Store.put('cards', c); break; }
    case 'release': e.preventDefault(); releaseSheet(id); break;
    case 'deliv-new': e.preventDefault(); delivSheet(pid, null); break;
    case 'deliv-open': e.preventDefault(); delivSheet(null, id); break;
    case 'timer': e.preventDefault(); UI.timer = UI.timer && UI.timer.sid === id ? null : { sid: id, start: Date.now() }; render(); break;
    case 'release-view': e.preventDefault(); showRelease(id); break;
  }
}, true);
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-fxform="check-add"]'); if (!f) return;
  e.preventDefault(); e.stopPropagation();
  const t = f.querySelector('[name=text]').value.trim(); if (!t) return;
  Store.put('checks', { pid: f.dataset.pid, phase: f.dataset.phase, text: t, done: false, n: checksOf(f.dataset.pid).length });
  setTimeout(() => { const n = document.querySelector(`[data-fxform][data-phase="${f.dataset.phase}"] [name=text]`); if (n) n.focus(); }, 0);
}, true);
// Ampel jede Minute auffrischen, wenn „Am Set“ offen ist
setInterval(() => { if (UI.route.name === 'project' && UI.route.tab === 'set' && !$('#sheet-root').innerHTML && !document.activeElement.matches('input, textarea')) render(); }, 60000);


// ======================================================================
// Schnitt & Lieferung: jedes fertige Video mit Status, Versionen, Feedback mit Zeitcode und Liefer-Check
// ======================================================================
const DSTEPS = [['schnitt', 'Im Schnitt'], ['feedback', 'Zur Freigabe'], ['korrektur', 'Korrektur'], ['final', 'Final'], ['geliefert', 'Geliefert']];
const DFORMATS = ['9:16', '16:9', '1:1', '4:5'];
const DPLATFORMS = ['TikTok', 'Instagram Reel', 'Instagram Post', 'YouTube', 'YouTube Shorts', 'Website', 'Sonstiges'];
const DELIVER_CHECK = ['Format und Auflösung stimmen', 'Ton gleichmäßig, nichts übersteuert', 'Untertitel / Texte geprüft (Rechtschreibung)', 'Musikrechte geklärt', 'Logo / Produkt gut sichtbar', 'Dateiname nach Schema (Projekt_Video_V#)', 'Von Moritz freigegeben'];
const delivsOf = pid => Store.where('deliv', 'pid', pid).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
function stepIdx(st) { return Math.max(0, DSTEPS.findIndex(s => s[0] === st)); }
// Welcher Take war gut? – aus dem Dreh-Modus, damit man im Schnitt direkt den richtigen nimmt
function takesForCut(p) {
  const all = takesOf(p.id), shots = shotsOf(p.id).filter(s => all.some(t => t.shotId === s.id));
  if (!shots.length) return '';
  return `<div class="card stack" style="margin-bottom:18px"><h3>Gute Takes für den Schnitt</h3>${shots.map(s => {
    const ts = all.filter(t => t.shotId === s.id), good = ts.filter(t => t.ok);
    return `<div class="row" style="gap:10px;padding:7px 0;border-bottom:1px solid var(--line);align-items:flex-start"><span class="mono faint" style="width:28px">${s.n}</span>
      <span style="flex:1;min-width:0"><b>${h(s.title || 'Shot')}</b>${good.filter(t => t.note).map(t => `<div class="faint">Take ${t.n}: ${h(t.note)}</div>`).join('')}</span>
      <span class="row" style="gap:4px;justify-content:flex-end">${good.length ? good.map(t => `<span class="pill ok">Take ${t.n} ✓</span>`).join('') : '<span class="pill">noch keiner gut</span>'}<span class="faint mono">von ${ts.length}</span></span></div>`;
  }).join('')}</div>`;
}
function tabPost(p) {
  const list = delivsOf(p.id);
  const w = W(p), art = artOf(p);
  let html = `<div class="sec-head"><h2>${w.post}</h2><span class="faint">${list.filter(d => d.status === 'geliefert').length} / ${list.length} geliefert</span><button class="btn primary" data-fx="deliv-new" data-pid="${p.id}">+ ${w.deliv}</button></div>` + takesForCut(p);
  if (!list.length) return html + `<div class="empty"><h3>Was wird abgegeben?</h3><p>${art === 'foto' ? 'Leg jedes Bildpaket an (z.B. „Insta-Post Hoodie, 10 Bilder, 4:5“).' : art === 'beides' ? 'Leg jedes Video und jedes Bildpaket an.' : 'Leg jedes fertige Video an (z.B. „TikTok Hook A, 9:16, 20 s“).'} Status, Versionen und Feedback an einem Ort.</p><button class="btn primary" data-fx="deliv-new" data-pid="${p.id}">Los geht’s</button></div>`;
  return html + list.map(d => {
    const i = stepIdx(d.status), fbOpen = (d.feedback || []).filter(x => !x.done).length, v = (d.versions || []).length;
    const n = d.due ? daysUntil(d.due) : null;
    const isF = delivKind(d, p) === 'foto', stepL = isF ? DSTEPS_FOTO[DSTEPS[i][0]] : DSTEPS[i][1];
    return `<div class="deliv" data-fx="deliv-open" data-id="${d.id}">
      <div style="min-width:0"><b style="font-size:16px">${art === 'beides' ? (isF ? '📷 ' : '🎬 ') : ''}${h(d.title || (isF ? 'Bildpaket' : 'Video'))}</b><div class="meta"><span class="mono">${h(d.format || '')}</span>${d.platform ? `<span>${h(d.platform)}</span>` : ''}${d.length ? `<span class="mono">${isF ? d.length + ' Bilder' : fmtSec(d.length)}</span>` : ''}${v ? `<span>V${v}</span>` : ''}${fbOpen ? `<span class="pill warn">${fbOpen} Feedback offen</span>` : ''}</div></div>
      <div class="row" style="gap:6px">${d.due && d.status !== 'geliefert' ? `<span class="pill ${n != null && n <= 2 ? 'bad' : ''}">Abgabe ${n === 0 ? 'heute' : fmtDate(d.due, false)}</span>` : ''}<span class="pill ${d.status === 'geliefert' ? 'ok' : 'warm'}">${stepL}</span></div>
      <div class="pipe">${DSTEPS.map((s, k) => `<span class="${k < i ? 'done' : k === i ? (d.status === 'geliefert' ? 'done' : 'on') : ''}"></span>`).join('')}</div></div>`;
  }).join('');
}
function delivSheet(pid, id) {
  const d = id ? Store.get('deliv', id) : { pid, title: '', format: (project(pid) || {}).format === '16:9' ? '16:9' : '9:16', platform: 'TikTok', length: null, due: '', status: 'schnitt', versions: [], feedback: [], checks: {} };
  const isNew = !id, pp = project(pid);
  if (isNew) { d.kind = artOf(pp) === 'foto' ? 'foto' : 'video'; if (d.kind === 'foto') { d.format = '4:5'; d.platform = 'Instagram Post'; } }
  const F = () => delivKind(d, pp) === 'foto';
  const body = () => `
    ${artOf(pp) === 'beides' && isNew ? `<div class="seg" style="align-self:flex-start"><button type="button" class="${!F() ? 'on' : ''}" data-dkind="video">🎬 Video</button><button type="button" class="${F() ? 'on' : ''}" data-dkind="foto">📷 Bildpaket</button></div>` : ''}
    <div class="form-grid">${fld('Titel', `<input class="inp" name="title" value="${h(d.title)}" placeholder="${F() ? 'z.B. Insta-Post Hoodie' : 'z.B. TikTok Hook A'}">`)}${fld('Abgabe bis', `<input class="inp" type="date" name="due" value="${h(d.due)}">`)}</div>
    <div class="form-grid">${fld('Format', sel('format', d.format, F() ? DFORMATS_FOTO : DFORMATS))}${fld('Plattform', sel('platform', d.platform, DPLATFORMS))}${fld(F() ? 'Anzahl Bilder' : 'Länge (s)', `<input class="inp" type="number" min="0" name="length" value="${h(d.length ?? '')}">`)}</div>
    ${isNew ? '' : `
    <div class="field"><span>Status</span><div class="chips">${DSTEPS.map(([k, l]) => `<button type="button" class="chip ${d.status === k ? 'on' : ''}" data-dstep="${k}">${F() ? DSTEPS_FOTO[k] : l}</button>`).join('')}</div></div>
    <div class="card flat stack"><div class="row"><h3 style="flex:1">Versionen</h3><button type="button" class="btn small" data-dver="1">+ Version</button></div>
      ${(d.versions || []).map((v, i) => `<div class="row" style="gap:8px"><span class="pill">V${i + 1}</span><span class="faint">${fmtDate(v.date, false)}</span><input class="inp" style="flex:1;min-width:140px" data-vlink="${i}" value="${h(v.link)}" placeholder="Link (Drive, Frame.io …)">${/^https?:\/\//.test(v.link || '') ? `<a class="btn small" href="${h(v.link)}" target="_blank" rel="noopener">↗</a>` : ''}</div>`).join('') || '<p class="faint">Noch keine Version.</p>'}</div>
    <div class="card flat stack"><h3>${F() ? 'Feedback pro Bild' : 'Feedback mit Zeitcode'}</h3>
      ${(d.feedback || []).map((x, i) => `<div class="fb ${x.done ? 'done' : ''}"><input type="checkbox" class="chk" data-fbdone="${i}" ${x.done ? 'checked' : ''} aria-label="Erledigt"><span class="mono">${h(x.t || '–')}</span><input class="inline-inp" data-fbtext="${i}" value="${h(x.text)}"><button type="button" class="icon-btn" data-fbdel="${i}" aria-label="Löschen">✕</button></div>`).join('') || '<p class="faint">Noch kein Feedback.</p>'}
      <div class="row" style="gap:8px"><input class="inp mono" id="fb-t" placeholder="${F() ? 'Bild 4' : '0:12'}" style="width:86px"><input class="inp" id="fb-text" placeholder="Was soll geändert werden?" style="flex:1;min-width:160px"><button type="button" class="btn small" data-fbadd="1">+</button></div></div>
    <div class="card flat stack"><h3>Liefer-Check</h3>${(F() ? DELIVER_CHECK_FOTO : DELIVER_CHECK).map((c, i) => `<label class="row" style="gap:10px"><input type="checkbox" class="chk" data-dcheck="${i}" ${(d.checks || {})[i] ? 'checked' : ''}>${h(c)}</label>`).join('')}</div>`}`;
  const s = openSheet(isNew ? (artOf(pp) === 'foto' ? 'Neues Bildpaket' : artOf(pp) === 'beides' ? 'Neue Abgabe' : 'Neues Video') : (d.title || (F() ? 'Bildpaket' : 'Video')), body(), `${isNew ? '' : '<button class="btn danger left" id="dv-del">Löschen</button>'}<button class="btn" data-close>Schließen</button><button class="btn primary" id="dv-ok">${isNew ? 'Anlegen' : 'Speichern'}</button>`);
  const sync = () => { const o = formData(s.querySelector('.sb')); Object.assign(d, { title: o.title, due: o.due, format: o.format, platform: o.platform, length: o.length }); };
  const redraw = () => { sync(); s.querySelector('.sb').innerHTML = body(); };
  s.addEventListener('click', e => {
    const t = e.target;
    if (t.dataset.dkind) { d.kind = t.dataset.dkind; if (d.kind === 'foto') { d.format = '4:5'; d.platform = 'Instagram Post'; } else { d.format = '9:16'; d.platform = 'TikTok'; } redraw(); }
    else if (t.dataset.dstep) { d.status = t.dataset.dstep; redraw(); }
    else if (t.dataset.dver) { (d.versions = d.versions || []).push({ date: todayIso(), link: '' }); if (d.status === 'schnitt' || d.status === 'korrektur') d.status = 'feedback'; redraw(); }
    else if (t.dataset.fbadd) { const tc = s.querySelector('#fb-t').value.trim(), tx = s.querySelector('#fb-text').value.trim(); if (!tx) { toast('Schreib das Feedback dazu'); return; } (d.feedback = d.feedback || []).push({ t: tc, text: tx, done: false }); if (d.status === 'feedback') d.status = 'korrektur'; redraw(); }
    else if (t.dataset.fbdel) { d.feedback.splice(+t.dataset.fbdel, 1); redraw(); }
  });
  s.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.fbdone) d.feedback[+t.dataset.fbdone].done = t.checked;
    if (t.dataset.fbtext) d.feedback[+t.dataset.fbtext].text = t.value;
    if (t.dataset.vlink) d.versions[+t.dataset.vlink].link = t.value.trim();
    if (t.dataset.dcheck) { d.checks = d.checks || {}; d.checks[t.dataset.dcheck] = t.checked; }
  });
  s.querySelector('#dv-ok').onclick = () => { sync(); if (!d.title) { toast('Gib dem ' + (F() ? 'Bildpaket' : 'Video') + ' einen Titel'); return; } Store.put('deliv', d); closeSheet(); toast(isNew ? (F() ? 'Bildpaket angelegt' : 'Video angelegt') : 'Gespeichert'); };
  const del = s.querySelector('#dv-del');
  if (del) del.onclick = async () => { closeSheet(); if (await confirmSheet(`„${d.title}“ löschen?`)) Store.del('deliv', d.id); };
}

// ======================================================================
// Stoppuhr & Uhr im Dreh-Modus
// ======================================================================
setInterval(() => {
  const c = document.getElementById('dm-clock'); if (c) c.textContent = clockNow();
  const t = document.getElementById('dm-timer'); if (t && UI.timer) t.textContent = fmtClock((Date.now() - UI.timer.start) / 1000);
}, 500);
