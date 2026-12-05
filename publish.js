/* Gundi – Veröffentlichen & Auswerten: Wann geht welches Video online (Hook, Caption), nach 48 h Zahlen
   eintragen, und die Auswertung zeigt, was funktioniert. Das ist der Teil, der direkt Reichweite bringt. */
'use strict';

const PLATFORMS = ['TikTok', 'Instagram Reel', 'Instagram Post', 'Instagram Story', 'YouTube Shorts'];
const ACCOUNTS = ['Exakt Clothing', 'Personal Brand', 'Kunde'];
const HOOK_TYPES = ['Frage', 'Vibe', 'Rage Bait', 'Produkt', 'Sonstiges'];
const PSTATUS = [['idee', 'Idee'], ['geplant', 'Geplant'], ['online', 'Online']];
const CAPTION_BITS = ['Jetzt erhältlich bei Exakt Clothing', 'Link in Bio', 'exaktclothing.de', 'Code EXAKT10 = 10 % Rabatt'];
const METRICS = [['views', 'Aufrufe'], ['likes', 'Likes'], ['comments', 'Kommentare'], ['shares', 'Geteilt'], ['saves', 'Gespeichert'], ['watch', 'Ø Wiedergabe %'], ['follows', 'Neue Follower']];
const postsOf = pid => Store.where('posts', 'pid', pid).sort((a, b) => String(a.date || '9999').localeCompare(String(b.date || '9999')) || String(a.time || '').localeCompare(String(b.time || '')));
const postsAll = () => Store.all('posts');
const fmtK = n => n == null || n === '' ? '–' : n >= 10000 ? num(n / 1000, n >= 100000 ? 0 : 1) + ' Tsd.' : num(n);
const engagement = m => m && m.views ? ((+m.likes || 0) + (+m.comments || 0) + (+m.shares || 0) + (+m.saves || 0)) / m.views * 100 : null;
function needsNumbers(x) { return x.status === 'online' && x.date && daysUntil(x.date) <= -2 && !(x.metrics && x.metrics.views); }

function postCard(x, showProject) {
  const m = x.metrics || {}, p = showProject ? project(x.pid) : null;
  const n = x.date ? daysUntil(x.date) : null;
  return `<div class="deliv" data-fx="post-open" data-id="${x.id}">
    <div style="min-width:0"><div class="meta" style="margin-bottom:4px"><span class="pill ${x.status === 'online' ? 'ok' : x.status === 'geplant' ? 'warm' : ''}">${h((PSTATUS.find(s => s[0] === x.status) || PSTATUS[0])[1])}</span><span>${h(x.platform || '')}</span>${x.date ? `<span>${fmtDate(x.date, false)}${x.time ? ' · ' + h(x.time) : ''}</span>` : ''}${p ? `<span class="faint">${h(p.name)}</span>` : ''}</div>
      <b style="font-size:16px">${h(x.hook || x.title || 'Ohne Hook')}</b>${x.caption ? `<div class="faint" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${h(x.caption)}</div>` : ''}</div>
    <div class="row" style="gap:6px;justify-content:flex-end">${m.views ? `<span class="pill">👁 ${fmtK(m.views)}</span>${m.watch ? `<span class="pill">⏱ ${num(m.watch)} %</span>` : ''}` : needsNumbers(x) ? '<span class="pill bad">Zahlen eintragen</span>' : x.status !== 'online' && n != null && n >= 0 ? `<span class="pill">${untilText(n)}</span>` : ''}</div></div>`;
}
function tabPublish(p) {
  const list = postsOf(p.id);
  const delivs = delivsOf(p.id).filter(d => !list.some(x => x.delivId === d.id));
  let html = `<div class="sec-head"><h2>Veröffentlichen</h2><a class="btn small ghost" href="#auswertung">Auswertung</a><button class="btn primary" data-fx="post-new" data-pid="${p.id}">+ Post</button></div>`;
  if (delivs.length) html += `<div class="row" style="margin:-4px 0 14px;gap:6px"><span class="faint">Aus Video:</span>${delivs.map(d => `<button class="chip" data-fx="post-from" data-pid="${p.id}" data-id="${d.id}">+ ${h(d.title || 'Video')}</button>`).join('')}</div>`;
  if (!list.length) return html + `<div class="empty"><h3>Noch nichts geplant</h3><p>Plan, wann welches Video online geht – mit Hook und Caption. Nach 2 Tagen trägst du die Zahlen ein.</p><button class="btn primary" data-fx="post-new" data-pid="${p.id}">Ersten Post planen</button></div>`;
  return html + list.map(x => postCard(x, false)).join('');
}
function postSheet(pid, id, fromDeliv) {
  const p = project(pid || (Store.get('posts', id) || {}).pid);
  const d = id ? Store.get('posts', id) : {
    pid, delivId: fromDeliv ? fromDeliv.id : '', platform: fromDeliv && /instagram/i.test(fromDeliv.platform || '') ? 'Instagram Reel' : 'TikTok',
    account: p && p.type === 'exakt' ? 'Exakt Clothing' : p && p.type === 'brand' ? 'Personal Brand' : 'Kunde',
    date: '', time: '18:00', hook: fromDeliv ? fromDeliv.title || '' : '', hookType: 'Frage', caption: '', status: 'geplant', url: '', metrics: {}, notes: '',
  };
  const isNew = !id;
  const s = openSheet(isNew ? 'Post planen' : 'Post', `
    <div class="form-grid">${fld('Plattform', sel('platform', d.platform, PLATFORMS))}${fld('Konto', sel('account', d.account, ACCOUNTS))}</div>
    <div class="form-grid">${fld('Datum', `<input class="inp" type="date" name="date" value="${h(d.date)}">`)}${fld('Uhrzeit', `<input class="inp mono" type="time" name="time" value="${h(d.time)}">`)}</div>
    <div class="form-grid">${fld('Hook (Text im ersten Bild)', `<input class="inp" name="hook" value="${h(d.hook)}" placeholder="z.B. Kannst du lesen, was auf dem Pulli steht?">`)}${fld('Art des Hooks', sel('hookType', d.hookType, HOOK_TYPES))}</div>
    <div class="field"><span>Caption <span class="faint" id="cap-n"></span></span><textarea class="inp" name="caption" id="cap" placeholder="Kurz: Produkt + jetzt erhältlich / Link in Bio">${h(d.caption)}</textarea>
      <div class="chips" style="margin-top:6px">${CAPTION_BITS.map(c => `<button type="button" class="chip" data-cap="${h(c)}">+ ${h(c)}</button>`).join('')}<button type="button" class="chip" id="cap-copy">Kopieren</button></div></div>
    ${fld('Status', `<div class="seg" id="pst">${PSTATUS.map(([k, l]) => `<button type="button" data-st="${k}" class="${d.status === k ? 'on' : ''}">${l}</button>`).join('')}</div>`)}
    <details class="more" ${d.status === 'online' ? 'open' : ''}><summary>Nach dem Posten: Link & Zahlen</summary><div class="stack">
      ${fld('Link zum Post', `<input class="inp" name="url" type="url" value="${h(d.url)}" placeholder="https://www.tiktok.com/…">`)}
      <div class="form-grid">${METRICS.map(([k, l]) => fld(l, `<input class="inp mono" type="number" min="0" name="m_${k}" value="${h((d.metrics || {})[k] ?? '')}">`)).join('')}</div>
      ${fld('Was habe ich gelernt?', `<textarea class="inp" name="notes" placeholder="Hook zu lang, Musik passte, Kommentare wegen …">${h(d.notes)}</textarea>`)}
      <p class="faint">Zahlen am besten nach 2 Tagen eintragen – dann sind sie vergleichbar.</p></div></details>`,
    `${isNew ? '' : '<button class="btn danger left" id="po-del">Löschen</button>'}<button class="btn" data-close>Abbrechen</button><button class="btn primary" id="po-ok">${isNew ? 'Planen' : 'Speichern'}</button>`);
  const cap = s.querySelector('#cap'), capN = s.querySelector('#cap-n');
  const count = () => { capN.textContent = cap.value.length ? `${cap.value.length} Zeichen` : ''; };
  cap.addEventListener('input', count); count();
  s.querySelectorAll('[data-cap]').forEach(b => b.onclick = () => { cap.value = (cap.value.trim() ? cap.value.trim() + '\n' : '') + b.dataset.cap; count(); });
  s.querySelector('#cap-copy').onclick = async () => { try { await navigator.clipboard.writeText(cap.value); toast('Caption kopiert'); } catch (e) { cap.select(); } };
  s.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { d.status = b.dataset.st; s.querySelectorAll('[data-st]').forEach(x => x.classList.toggle('on', x === b)); if (d.status === 'online') s.querySelector('details.more').open = true; });
  s.querySelector('#po-ok').onclick = () => {
    const f = formData(s);
    const metrics = {}; METRICS.forEach(([k]) => { if (f['m_' + k] != null && f['m_' + k] !== '') metrics[k] = f['m_' + k]; delete f['m_' + k]; });
    Object.assign(d, f, { metrics, metricsAt: Object.keys(metrics).length && !Object.keys(d.metrics || {}).length ? todayIso() : d.metricsAt || '' });
    if (!d.hook && !d.caption) { toast('Gib wenigstens einen Hook oder eine Caption ein'); return; }
    Store.put('posts', d); closeSheet(); toast(isNew ? 'Post geplant' : 'Gespeichert');
  };
  const del = s.querySelector('#po-del');
  if (del) del.onclick = async () => { closeSheet(); if (await confirmSheet('Diesen Post löschen?')) Store.del('posts', d.id); };
}

// ---------- Auswertung über alle Projekte ----------
function bars(rows, fmt = v => fmtK(v)) {
  const max = Math.max(...rows.map(r => r[1]), 1);
  return `<div class="bars">${rows.map(([l, v, n]) => `<div class="bar-row"><span>${h(l)}</span><div class="bar-track"><span style="width:${v / max * 100}%"></span></div><b class="mono">${fmt(v)}</b>${n != null ? `<small class="faint">${n}×</small>` : ''}</div>`).join('')}</div>`;
}
function avgBy(list, keyFn) {
  const g = {};
  list.forEach(x => { const k = keyFn(x); if (!k) return; (g[k] = g[k] || []).push(+x.metrics.views); });
  return Object.entries(g).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length, v.length]).sort((a, b) => b[1] - a[1]);
}
function viewInsights() {
  const acc = UI.insAcc || 'Alle';
  const all = postsAll().filter(x => acc === 'Alle' || x.account === acc);
  const withNums = all.filter(x => x.metrics && x.metrics.views);
  const missing = all.filter(needsNumbers);
  const upcoming = all.filter(x => x.status !== 'online' && x.date && daysUntil(x.date) >= 0).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  const avg = withNums.length ? withNums.reduce((a, x) => a + +x.metrics.views, 0) / withNums.length : 0;
  const watchList = withNums.filter(x => x.metrics.watch);
  const avgWatch = watchList.length ? watchList.reduce((a, x) => a + +x.metrics.watch, 0) / watchList.length : null;
  const best = withNums.slice().sort((a, b) => b.metrics.views - a.metrics.views)[0];
  const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  let html = `<div class="page-head"><div><div class="eyebrow">Social Media</div><h1>Auswertung</h1></div></div>
    <div class="chips" style="margin:-8px 0 18px">${['Alle', ...ACCOUNTS].map(a => `<button class="chip ${acc === a ? 'on' : ''}" data-fx="ins-acc" data-v="${h(a)}">${h(a)}</button>`).join('')}</div>`;
  if (!all.length) return html + `<div class="empty"><h3>Noch keine Posts</h3><p>Plane Posts im Projekt unter „Danach → Veröffentlichen“. Sobald Zahlen drin sind, siehst du hier, welche Hooks, Tage und Uhrzeiten am besten laufen.</p></div>`;
  html += `<div class="tiles" style="margin-bottom:18px">
    <div class="tile"><div class="k">Posts online</div><div class="v">${all.filter(x => x.status === 'online').length}</div></div>
    <div class="tile"><div class="k">Ø Aufrufe</div><div class="v">${withNums.length ? fmtK(Math.round(avg)) : '–'}</div></div>
    <div class="tile"><div class="k">Ø Wiedergabe</div><div class="v">${avgWatch != null ? num(avgWatch) + ' %' : '–'}</div></div>
    <div class="tile"><div class="k">Bestes Video</div><div class="v" style="font-size:18px">${best ? fmtK(best.metrics.views) : '–'}</div></div></div>`;
  if (missing.length) html += `<div class="card" style="margin-bottom:18px;border-color:var(--bad)"><div class="sec-head"><h2>Zahlen fehlen</h2><span class="faint">${missing.length}</span></div>${missing.map(x => postCard(x, true)).join('')}</div>`;
  html += `<div class="split"><div class="stack">
      <div class="card"><div class="sec-head"><h2>Rangliste</h2><span class="faint">nach Aufrufen</span></div>${withNums.length ? `<div class="rank">${withNums.slice().sort((a, b) => b.metrics.views - a.metrics.views).slice(0, 12).map((x, i) => { const e = engagement(x.metrics); return `<a href="#" data-fx="post-open" data-id="${x.id}"><span class="mono faint">${i + 1}</span><span style="min-width:0"><b>${h(x.hook || x.title || '–')}</b><small class="faint">${h(x.platform || '')} · ${h(x.hookType || '')}${x.date ? ' · ' + fmtDate(x.date, false) : ''}</small></span><span class="mono">${fmtK(x.metrics.views)}</span><span class="faint mono">${e != null ? num(e, 1) + ' %' : ''}</span></a>`; }).join('')}</div><p class="faint" style="margin-top:8px">Rechte Zahl = Interaktionsrate (Likes + Kommentare + Geteilt + Gespeichert ÷ Aufrufe).</p>` : '<p class="faint">Noch keine Zahlen eingetragen.</p>'}</div>
      ${upcoming.length ? `<div class="card"><div class="sec-head"><h2>Als Nächstes geplant</h2></div>${upcoming.slice(0, 6).map(x => postCard(x, true)).join('')}</div>` : ''}
    </div><div class="stack">
      ${withNums.length >= 2 ? `<div class="card"><h2>Ø Aufrufe nach Hook-Art</h2>${bars(avgBy(withNums, x => x.hookType))}</div>
      <div class="card"><h2>… nach Plattform</h2>${bars(avgBy(withNums, x => x.platform))}</div>
      <div class="card"><h2>… nach Wochentag</h2>${bars(avgBy(withNums, x => x.date ? WD[new Date(x.date + 'T12:00:00').getDay()] : ''))}</div>
      <div class="card"><h2>… nach Uhrzeit</h2>${bars(avgBy(withNums, x => x.time ? (+x.time.slice(0, 2) < 12 ? 'Morgens' : +x.time.slice(0, 2) < 17 ? 'Mittags' : +x.time.slice(0, 2) < 21 ? 'Abends' : 'Nachts') : ''))}</div>
      <p class="faint">Mit wenigen Posts sind das Hinweise, keine Gesetze – je mehr Zahlen, desto verlässlicher.</p>` : '<div class="card flat"><b>Ab 2 Posts mit Zahlen</b> <span class="muted">siehst du hier, welche Hooks, Plattformen, Tage und Uhrzeiten am besten laufen.</span></div>'}
    </div></div>`;
  return html;
}

// ---------- Ereignisse ----------
document.addEventListener('click', e => {
  const b = e.target.closest('[data-fx]'); if (!b) return;
  switch (b.dataset.fx) {
    case 'post-new': e.preventDefault(); postSheet(b.dataset.pid, null, null); break;
    case 'post-from': e.preventDefault(); postSheet(b.dataset.pid, null, Store.get('deliv', b.dataset.id)); break;
    case 'post-open': e.preventDefault(); postSheet(null, b.dataset.id, null); break;
    case 'ins-acc': e.preventDefault(); UI.insAcc = b.dataset.v; render(); break;
  }
}, true);
