/* Gundi – Zeiterfassung, Musik-Bibliothek, Kunden-Ansicht im Link, Einverständnis als PDF. */
'use strict';

// ======================================================================
// Zeiterfassung pro Projekt
// ======================================================================
const TIME_KINDS = ['Vorbereitung', 'Dreh', 'Schnitt', 'Absprachen', 'Sonstiges'];
const timesOf = pid => Store.where('time', 'pid', pid).sort((a, b) => (b.start || b.createdAt) - (a.start || a.createdAt));
const entryMin = t => t.minutes != null ? +t.minutes : Math.max(0, Math.round(((t.end || Date.now()) - t.start) / 60000));
function runningTimer() { try { return JSON.parse(localStorageGet('gundi.timer') || 'null'); } catch (e) { return null; } }
function startTimer(pid, kind) {
  const r = runningTimer(); if (r) stopTimer();
  localStorageSet('gundi.timer', JSON.stringify({ pid, kind, start: Date.now() })); toast(`⏱ ${kind} läuft`); render();
}
function stopTimer() {
  const r = runningTimer(); if (!r) return;
  const min = Math.round((Date.now() - r.start) / 60000);
  if (min >= 1) Store.put('time', { pid: r.pid, kind: r.kind, start: r.start, end: Date.now(), note: '' }, { silent: true });
  localStorageSet('gundi.timer', ''); toast(min >= 1 ? `${fmtMin(min)} gespeichert` : 'Unter 1 Minute – nicht gespeichert'); Store.emit('time');
}
function timeCard(p, full) {
  const list = timesOf(p.id), r = runningTimer(), mine = r && r.pid === p.id;
  const total = list.reduce((a, t) => a + entryMin(t), 0);
  const by = TIME_KINDS.map(k => [k, list.filter(t => t.kind === k).reduce((a, t) => a + entryMin(t), 0)]).filter(x => x[1]);
  return `<div class="card stack" ${full ? '' : 'style="margin-top:18px"'}><div class="sec-head" style="margin-bottom:0"><h2>⏱ Zeit</h2><span class="mono">${fmtMin(total)}</span></div>
    ${mine ? `<div class="row"><span class="pill bad">● ${h(r.kind)} läuft seit ${new Date(r.start).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</span><span class="spacer"></span><button class="btn primary" data-fx="time-stop">Stopp</button></div>`
      : full ? `<div class="chips">${TIME_KINDS.map(k => `<button class="chip" data-fx="time-start" data-pid="${p.id}" data-v="${k}">▶ ${k}</button>`).join('')}</div>` : `<div><button class="btn small" data-fx="time-pick" data-pid="${p.id}">▶ Zeit starten</button></div>`}
    ${by.length && full ? `<div class="bars">${by.map(([k, m]) => `<div class="bar-row"><span>${k}</span><div class="bar-track"><span style="width:${m / Math.max(...by.map(x => x[1])) * 100}%"></span></div><b class="mono">${fmtMin(m)}</b><small></small></div>`).join('')}</div>` : ''}
    ${full ? `${list.length ? `<div class="stack" style="gap:4px">${list.slice(0, 30).map(t => `<div class="row" style="gap:8px;border-bottom:1px solid var(--line);padding:4px 0"><span class="faint" style="width:80px">${t.start ? new Date(t.start).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) : ''}</span><span style="flex:1">${h(t.kind)}${t.note ? ' · ' + h(t.note) : ''}</span><span class="mono">${fmtMin(entryMin(t))}</span><button class="icon-btn" data-fx="time-del" data-id="${t.id}" aria-label="Eintrag löschen">✕</button></div>`).join('')}</div>` : ''}
      <form class="row" data-fxform="time-add" data-pid="${p.id}" style="gap:8px">${sel('kind', 'Schnitt', TIME_KINDS, 'style="width:auto"')}<input class="inp mono" name="h" type="number" min="0" step="0.25" placeholder="Std." style="width:90px"><input class="inp" name="note" placeholder="Notiz" style="flex:1;min-width:120px"><button class="btn small">+ Nachtragen</button></form>` : ''}
    ${full ? '<p class="faint">Ehrliche Stunden machen die nächste Kalkulation besser.</p>' : ''}</div>`;
}

// ======================================================================
// Musik- & Sound-Bibliothek
// ======================================================================
const MUSIC_SRC = ['TikTok-Sound', 'Instagram-Sound', 'Lizenzfrei', 'Gekauft', 'Soundeffekt', 'Sonstiges'];
function viewMusic() {
  const all = Store.all('music').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const moods = [...new Set(all.map(m => m.mood).filter(Boolean))].sort();
  const f = UI.musicMood || '';
  const list = all.filter(m => !f || m.mood === f);
  return `<div class="sec-head"><h2>Musik & Sounds</h2><button class="btn primary" data-fx="music-new">+ Track</button></div>
    ${moods.length ? `<div class="chips" style="margin:-4px 0 14px"><button class="chip ${!f ? 'on' : ''}" data-fx="music-mood" data-v="">Alle</button>${moods.map(m => `<button class="chip ${f === m ? 'on' : ''}" data-fx="music-mood" data-v="${h(m)}">${h(m)}</button>`).join('')}</div>` : ''}
    ${list.length ? list.map(m => `<div class="gear-row" data-fx="music-edit" data-id="${m.id}" style="grid-template-columns:40px minmax(0,1fr) auto"><span style="font-size:20px;text-align:center">♪</span><div style="min-width:0"><b>${h(m.title)}</b><div class="faint">${[m.artist, m.mood, m.bpm ? m.bpm + ' bpm' : ''].filter(Boolean).map(h).join(' · ')}</div></div><div class="row" style="gap:6px"><span class="pill ${m.source === 'Lizenzfrei' || m.source === 'Gekauft' ? 'ok' : ''}">${h(m.source || '')}</span>${/^https?:\/\//.test(m.url || '') ? `<a class="btn small" href="${h(m.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">▶</a>` : ''}</div></div>`).join('')
      : `<div class="empty"><h3>Noch keine Musik</h3><p>Sounds, die gerade trenden, eigene Lieblings-Tracks, Soundeffekte – mit Link und Stimmung.</p><button class="btn primary" data-fx="music-new">Ersten Track speichern</button></div>`}
    <p class="faint" style="margin-top:12px">Für Kundenvideos und Werbung nur Musik mit passender Lizenz verwenden.</p>`;
}
function musicSheet(id) {
  const m = id ? Store.get('music', id) : { title: '', artist: '', url: '', mood: '', bpm: null, source: 'TikTok-Sound', note: '' };
  const s = openSheet(id ? m.title : 'Neuer Track', `
    <div class="form-grid">${fld('Titel', `<input class="inp" name="title" value="${h(m.title)}">`)}${fld('Künstler', `<input class="inp" name="artist" value="${h(m.artist)}">`)}</div>
    ${fld('Link', `<input class="inp" name="url" type="url" value="${h(m.url)}" placeholder="TikTok-Sound, Spotify, Drive …">`)}
    <div class="form-grid">${fld('Stimmung', `<input class="inp" name="mood" value="${h(m.mood)}" placeholder="z.B. Chill, Hype, Dark">`)}${fld('Tempo (bpm)', `<input class="inp" type="number" name="bpm" value="${h(m.bpm ?? '')}">`)}${fld('Quelle', sel('source', m.source, MUSIC_SRC))}</div>
    ${fld('Notiz', `<input class="inp" name="note" value="${h(m.note)}" placeholder="Passt zu …, Drop bei 0:12">`)}`,
    `${id ? '<button class="btn danger left" id="mu-del">Löschen</button>' : ''}<button class="btn" data-close>Abbrechen</button><button class="btn primary" id="mu-ok">Speichern</button>`);
  s.querySelector('#mu-ok').onclick = () => { const d = formData(s); if (!d.title) { toast('Gib einen Titel ein'); return; } Object.assign(m, d); Store.put('music', m); closeSheet(); };
  const del = s.querySelector('#mu-del'); if (del) del.onclick = async () => { closeSheet(); if (await confirmSheet('Track löschen?')) Store.del('music', m.id); };
}

// ======================================================================
// Kunden bekommen im Link mehr: Shotliste, Moodboard (Links/Notizen), Videos mit Versionen, Feedback-Knopf
// ======================================================================
function clientExtras(pid) {
  const p = project(pid);
  return {
    idea: p.idea || '',
    shots: shotsOf(pid).map(s => ({ n: s.n, title: s.title || '', size: s.size || '', dur: s.dur || null })),
    board: boardOf(pid).filter(c => c.kind !== 'bild').map(c => ({ kind: c.kind, text: c.text || '', url: c.url || '', color: c.color || '' })),
    delivs: delivsOf(pid).map(d => ({ title: d.title || 'Video', format: d.format || '', platform: d.platform || '', status: (DSTEPS.find(s => s[0] === d.status) || DSTEPS[0])[1], due: d.due || '', versions: (d.versions || []).filter(v => /^https?:\/\//.test(v.link || '')).map((v, i) => ({ v: i + 1, link: v.link })) })),
  };
}
function clientSections(d) {
  const c = d.client_view; if (!c) return '';
  const ph = (d.fromPhone || '').replace(/[^\d+]/g, '').replace(/^00/, '').replace(/^0/, '49').replace('+', '');
  const fb = (title, v) => ph ? `https://wa.me/${ph}?text=${encodeURIComponent(`Feedback zu „${title}“${v ? ' (V' + v + ')' : ''}:\n0:00 – `)}` : '';
  let html = '';
  if (c.delivs.length) html += `<div class="card stack" style="margin-bottom:16px"><h2>Videos</h2>${c.delivs.map(x => `<div class="person" style="flex-direction:column;align-items:stretch"><div class="row"><b style="flex:1">${h(x.title)}</b><span class="pill warm">${h(x.status)}</span></div><div class="faint">${[x.format, x.platform, x.due ? 'Abgabe ' + fmtDate(x.due, false) : ''].filter(Boolean).map(h).join(' · ')}</div>
    ${x.versions.length ? `<div class="row">${x.versions.map(v => `<a class="btn small" href="${h(v.link)}" target="_blank" rel="noopener">V${v.v} ansehen ↗</a>`).join('')}${fb(x.title, x.versions.length) ? `<a class="btn small primary" href="${fb(x.title, x.versions.length)}" target="_blank" rel="noopener">Feedback geben</a>` : ''}</div>` : ''}</div>`).join('')}
    <p class="faint">Feedback am besten mit Zeitangabe, z.B. „0:12 Logo größer“.</p></div>`;
  if (c.shots.length) html += `<div class="card stack" style="margin-bottom:16px"><h2>Geplante Einstellungen</h2>${c.shots.map(s => `<div class="row" style="gap:10px;border-bottom:1px solid var(--line);padding:6px 0"><span class="mono faint" style="width:24px">${s.n}</span><span style="flex:1">${h(s.title)}</span><span class="faint">${h(s.size)}</span></div>`).join('')}</div>`;
  if (c.board.length) html += `<div class="card stack" style="margin-bottom:16px"><h2>Look & Referenzen</h2>${c.board.map(b => b.kind === 'link' ? `<a class="btn" style="justify-content:space-between" href="${/^https?:\/\//.test(b.url) ? h(b.url) : '#'}" target="_blank" rel="noopener"><span>${h(b.text || b.url)}</span><span>↗</span></a>` : b.kind === 'farbe' ? `<div class="row"><span style="width:28px;height:28px;border-radius:6px;background:${/^#[0-9a-f]{3,8}$/i.test(b.color) ? b.color : '#888'}"></span><span>${h(b.text || b.color)}</span></div>` : `<p style="white-space:pre-wrap">${h(b.text)}</p>`).join('')}</div>`;
  if (c.idea) html = `<div class="card flat" style="margin-bottom:16px"><div class="eyebrow">Idee</div><p style="white-space:pre-wrap;margin-top:4px">${h(c.idea)}</p></div>` + html;
  return html;
}

// ======================================================================
// Einverständnis als PDF (eigener kleiner PDF-Bauer, ohne fremde Bibliothek)
// ======================================================================
async function imageBlobToPdf(blob) {
  const img = await createImageBitmap(blob);
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(img, 0, 0);
  const jpg = new Uint8Array(await (await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9))).arrayBuffer());
  const W = 595.28, H = 841.89, enc = s => new TextEncoder().encode(s);
  const content = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
  const objs = [
    enc('<< /Type /Catalog /Pages 2 0 R >>'),
    enc('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'),
    enc(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`),
    null, // Bild
    enc(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`),
  ];
  const parts = [enc('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')]; let off = parts[0].length; const xref = [];
  const push = u => { parts.push(u); off += u.length; };
  for (let i = 0; i < objs.length; i++) {
    xref.push(off);
    push(enc(`${i + 1} 0 obj\n`));
    if (i === 3) { push(enc(`<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`)); push(jpg); push(enc('\nendstream')); }
    else push(objs[i]);
    push(enc('\nendobj\n'));
  }
  const xrefPos = off;
  push(enc(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${xref.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`));
  return new Blob(parts, { type: 'application/pdf' });
}

// ======================================================================
// Ereignisse
// ======================================================================
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-fx]'); if (!b) return;
  switch (b.dataset.fx) {
    case 'time-start': e.preventDefault(); closeSheet(); startTimer(b.dataset.pid, b.dataset.v); break;
    case 'time-stop': e.preventDefault(); stopTimer(); break;
    case 'time-pick': { e.preventDefault(); const pid = b.dataset.pid; const s = openSheet('Was machst du gerade?', `<div class="menu-grid">${TIME_KINDS.map(k => `<button class="menu-tile" data-fx="time-start" data-pid="${pid}" data-v="${k}" data-close><i>▶</i><b>${k}</b></button>`).join('')}</div>`); break; }
    case 'time-del': e.preventDefault(); Store.del('time', b.dataset.id); break;
    case 'music-new': e.preventDefault(); musicSheet(null); break;
    case 'music-edit': e.preventDefault(); musicSheet(b.dataset.id); break;
    case 'music-mood': e.preventDefault(); UI.musicMood = b.dataset.v; render(); break;
    case 'release-pdf': {
      e.preventDefault(); const x = Store.get('people', b.dataset.id); if (!x || !x.releaseDoc) break;
      const blob = await Store.getBlob(x.releaseDoc.blob); if (!blob) break;
      download(`Einverstaendnis_${(x.name || 'Person').replace(/\s+/g, '_')}.pdf`, await imageBlobToPdf(blob)); toast('PDF gespeichert');
      break;
    }
  }
}, true);
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-fxform="time-add"]'); if (!f) return;
  e.preventDefault(); e.stopPropagation();
  const d = formData(f); if (!d.h) { toast('Stunden eintragen'); return; }
  Store.put('time', { pid: f.dataset.pid, kind: d.kind, minutes: Math.round(d.h * 60), start: Date.now(), note: d.note || '' });
}, true);
// laufende Zeitmessung oben anzeigen
setInterval(() => {
  const r = runningTimer(), el = document.getElementById('top-timer');
  if (!r) { if (el) el.remove(); return; }
  const txt = `● ${r.kind} ${fmtClock((Date.now() - r.start) / 1000)}`;
  if (el) { el.textContent = txt; return; }
  const btn = document.createElement('button'); btn.id = 'top-timer'; btn.className = 'pill bad'; btn.style.cssText = 'border:0;cursor:pointer;font-family:var(--mono)'; btn.dataset.fx = 'time-stop'; btn.title = 'Zeitmessung stoppen'; btn.textContent = txt;
  const ta = document.querySelector('.top-actions'); if (ta) ta.prepend(btn);
}, 1000);
