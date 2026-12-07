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
  const ppl = peopleOf(pid);
  const s = openSheet(v ? 'Video bearbeiten' : 'Neues Video', `
    ${fld('Wie heißt das Video?', `<input class="inp" name="title" value="${h(d.title)}" placeholder="z.B. Spiegel-Hook">`)}
    <div class="sb-q"><span>Format</span><div class="chips" data-vk="format">${Object.entries(FMT_SHORT).map(([f, l]) => `<button type="button" class="chip ${d.format === f ? 'on' : ''}" data-v="${f}">${l}</button>`).join('')}</div></div>
    <div class="sb-q"><span>Wer ist zu sehen?</span>${ppl.length ? `<div class="chips" data-vk="models">${ppl.map(x => `<button type="button" class="chip ${d.models.includes(x.id) ? 'on' : ''}" data-v="${x.id}">${h(x.name)}</button>`).join('')}</div>` : '<span class="faint">Erst unter Organisieren → Personen eintragen.</span>'}</div>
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
    Object.assign(doc, { title: f.title, idea: f.idea || '', format: d.format, models: d.models });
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
      <div style="min-width:0"><div class="title">${h(s.title || 'Shot ohne Titel')}</div><div class="sub">${h(meta(s))}</div></div>
      <div class="side"><button class="pill ${isDone(s) ? 'ok' : 'warn'}" data-act="toggle-shot" data-id="${s.id}">${isDone(s) ? 'gedreht' : 'offen'}</button>
      <div class="order-btns"><button data-act="shot-up" data-id="${s.id}" aria-label="Nach oben">▲</button><button data-act="shot-down" data-id="${s.id}" aria-label="Nach unten">▼</button></div></div></div>`;
  const groups = shotGroups(p.id).map(g => g.v ? `<section class="vid-group">
      <button class="vid-head" data-fx="vid-edit" data-pid="${p.id}" data-id="${g.v.id}"><span class="vid-n">${g.i}</span><span class="vid-t"><b>🎬 ${h(g.v.title)}</b>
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
