/* EXAKT Planer – Model-Ansicht im eigenen, hochwertigen Look (08.12.2026).
   Nur für Models (isGast). Freddy/Moritz sehen davon nichts außer in der Model-Vorschau.
   - Start: große Begrüßung, Steckbrief-Karte mit Fortschritt, Drehs als Tickets
   - Neue Einladung: Begrüßungs-Animation („Du bist dabei!“) mit Konfetti, einmal pro Einladung
   - Tippen: weiche Druck-Animation + Welle auf Knöpfen und Karten */
'use strict';

const GM_SEEN = 'gundi.seenInvites';
const gmSeen = () => { try { return new Set(JSON.parse(localStorageGet(GM_SEEN) || '[]')); } catch (e) { return new Set(); } };
const gmMarkSeen = ids => { const s = gmSeen(); ids.forEach(i => s.add(i)); localStorageSet(GM_SEEN, JSON.stringify([...s])); };

// Steckbrief: wie vollständig? (Pflicht + das, was wir am Set wirklich brauchen)
const GM_PROFILE_KEYS = ['first', 'last', 'phone', 'email', 'allergies', 'emergency', 'adult', 'diet'];
function gmProfileState() {
  const p = getProfile() || {};
  const done = GM_PROFILE_KEYS.filter(k => String(p[k] || '').trim()).length;
  return { p, done, total: GM_PROFILE_KEYS.length, pct: Math.round(done / GM_PROFILE_KEYS.length * 100), sent: !!localStorageGet('gundi.profileSent') };
}
function gmRing(pct) {
  const r = 22, c = 2 * Math.PI * r;
  return `<svg class="gm-ring" viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="${r}" class="gm-ring-bg"/><circle cx="27" cy="27" r="${r}" class="gm-ring-fg" style="stroke-dasharray:${c};--off:${c * (1 - pct / 100)};--full:${c}"/></svg><span class="gm-ring-n">${pct}<small>%</small></span>`;
}
function gmProfileCard() {
  const st = gmProfileState();
  if (st.pct === 100 && st.sent) {
    return `<button class="gm-prof done" data-fx="profile-edit" style="--i:1"><span class="gm-check">✓</span><span><b>Steckbrief komplett</b><small>Danke! Tippen zum Ändern</small></span><span class="gm-go">›</span></button>`;
  }
  const what = !st.sent && st.pct === 100 ? 'Noch nicht angekommen – tippe zum erneuten Senden.' : 'Damit wir dich erreichen und wissen, was du isst. Dauert eine Minute.';
  return `<button class="gm-prof todo" data-fx="profile-edit" style="--i:1">
      <span class="gm-ring-wrap">${gmRing(st.pct)}</span>
      <span class="gm-prof-t"><small class="gm-eyebrow">Dein erster Schritt</small><b>Dein Steckbrief</b><small>${what}</small><span class="gm-cta">${st.done ? 'Jetzt vervollständigen' : 'Jetzt ausfüllen'} →</span></span></button>`;
}

const GM_MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const GM_WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
function gmTicket(i, k, seen) {
  const d = i.data, d0 = (d.days || [])[0] || {}, n = d0.date ? daysUntil(d0.date) : null;
  const dt = d0.date ? new Date(d0.date + 'T12:00') : null;
  const place = d0.place || (d.loc || {}).name || d0.address || '';
  const chip = n == null ? 'Termin folgt' : n === 0 ? 'Heute!' : n === 1 ? 'Morgen' : n < 0 ? 'Vorbei' : `in ${n} Tagen`;
  const isNew = !seen.has(i.id) && !(n != null && n < 0);
  return `<a class="gm-ticket ${isNew ? 'is-new' : ''} ${n != null && n < 0 ? 'past' : ''} ${n != null && n >= 0 && n <= 2 ? 'soon' : ''}" href="#einladung/${i.id}" style="--i:${k + 2}">
    <span class="gm-date">${dt ? `<small>${GM_WD[dt.getDay()]}</small><b>${dt.getDate()}</b><small>${GM_MON[dt.getMonth()]}</small>` : '<b>?</b><small>Datum<br>folgt</small>'}</span>
    <span class="gm-tinfo">
      <span class="gm-chips"><span class="gm-chip">${chip}</span>${isNew ? '<span class="gm-chip new">Neu</span>' : ''}${(d.links || []).length ? '<span class="gm-chip ok">Bilder da</span>' : ''}</span>
      <b>${h(d.project)}</b>
      <span class="gm-meta">${[d0.call ? h(d0.call) + ' Uhr' : '', h(place)].filter(Boolean).join(' · ') || 'Infos folgen'}</span>
    </span><span class="gm-arrow" aria-hidden="true">→</span></a>`;
}

viewGastHome = function () {
  const list = invitesAll(), seen = gmSeen();
  const up = list.filter(i => { const d0 = (i.data.days || [])[0] || {}; return !(d0.date && daysUntil(d0.date) < 0); });
  const past = list.filter(i => !up.includes(i));
  up.sort((a, b) => !!((b.data.days || [])[0] || {}).date - !!((a.data.days || [])[0] || {}).date); // mit Datum zuerst
  const prof = getProfile() || {};
  const me = prof.first || firstName(prof.name);
  const hr = new Date().getHours();
  const greet = hr < 11 ? 'Guten Morgen' : hr < 18 ? 'Hey' : 'Guten Abend';
  const sub = up.length ? (up.length === 1 ? 'Du hast einen Dreh vor dir.' : `Du hast ${up.length} Drehs vor dir.`) : 'Schön, dass du da bist.';
  setTimeout(gmMaybeWelcome, 450);
  return `<div class="gm-page">
    <section class="gm-hero" style="--i:0"><div class="gm-glow" aria-hidden="true"></div>
      <div class="gm-brand">EXAKT <span>Clothing</span></div>
      <h1 class="gm-hi">${greet}${me ? ',<br>' + h(me) : ''}<span class="gm-dot">.</span></h1>
      <p class="gm-sub">${sub}</p></section>
    ${profileCard()}
    ${gmProfileCard()}
    <h2 class="gm-h2" style="--i:2">Deine Drehs</h2>
    ${up.length ? `<div class="gm-tickets">${up.map((i, k) => gmTicket(i, k, seen)).join('')}</div>`
      : `<div class="gm-empty" style="--i:3"><div class="gm-empty-ic">🎬</div><b>Noch kein Dreh</b><p>Sobald du eingetragen bist, taucht er hier auf – mit Zeit, Ort und allem, was du wissen musst.</p></div>`}
    ${past.length ? `<h2 class="gm-h2 small" style="--i:6">Vorbei</h2><div class="gm-tickets">${past.map((i, k) => gmTicket(i, k + 6, seen)).join('')}</div>` : ''}
    <div class="gm-foot"><a href="#hilfe">Fragen? Hilfe</a>${isPreview() ? '<button data-fx="gm-replay">Begrüßung nochmal zeigen</button>' : ''}</div>
  </div>`;
};

// Einladung: eigener Rahmen für den edlen Look; Hinweis passend zu automatischen Einladungen
const _viewInviteBase = viewInvite;
viewInvite = function (id) {
  const inv = Store.get('invites', id);
  if (inv && isGast()) gmMarkSeen([id]);
  let html = _viewInviteBase(id);
  if (inv && inv.src === 'sb') {
    html = html.replace(/Bei Änderungen bekommst du einen neuen Link\./, 'Wird automatisch aktualisiert.')
      .replace(/<div class="row" style="margin-top:10px"><button class="btn danger small" data-fx="invite-del"[^]*?<\/div>/, '');
  }
  return `<div class="gm-invite">${html}</div>`;
};

// ---------- Begrüßung bei neuer Einladung ----------
function gmMaybeWelcome(force) {
  if (!isGast() || (UI.route || {}).name !== 'start' || document.querySelector('.gm-welcome')) return;
  const seen = gmSeen();
  const fresh = invitesAll().filter(i => { const d0 = (i.data.days || [])[0] || {}; return (force || !seen.has(i.id)) && !(d0.date && daysUntil(d0.date) < 0); });
  if (!fresh.length) return;
  const i = fresh[0], d = i.data, d0 = (d.days || [])[0] || {};
  const prof = getProfile() || {}, me = prof.first || firstName(prof.name);
  const colors = ['#e89a3c', '#c2731a', '#141414', '#f4d9b8', '#ffffff', '#8c8981'];
  const bits = Array.from({ length: 34 }, (_, k) => `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--d:${(Math.random() * .9).toFixed(2)}s;--t:${(2.2 + Math.random() * 1.6).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${colors[k % colors.length]};--w:${6 + Math.round(Math.random() * 6)}px"></i>`).join('');
  const when = d0.date ? `${fmtDate(d0.date)}${d0.call ? ' · ' + h(d0.call) + ' Uhr' : ''}` : 'Termin folgt – du siehst ihn hier, sobald er steht';
  const more = fresh.length > 1 ? `<p class="gm-wmore">+ ${fresh.length - 1} weitere${fresh.length === 2 ? 'r Dreh' : ' Drehs'}</p>` : '';
  const el = document.createElement('div');
  el.className = 'gm-welcome';
  el.innerHTML = `<div class="gm-confetti" aria-hidden="true">${bits}</div>
    <div class="gm-wcard" role="dialog" aria-label="Neue Einladung">
      <div class="gm-wbadge"><span>${d.art === 'foto' ? '📷' : '🎬'}</span></div>
      <div class="gm-eyebrow">Neue Einladung</div>
      <h2>Du bist dabei${me ? ', ' + h(me) : ''}!</h2>
      <p class="gm-wproj">${h(d.project)}</p>
      <div class="gm-wdate">${when}</div>${more}
      <button class="gm-wgo">Alle Infos ansehen</button>
      <button class="gm-wlater">Später</button>
    </div>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('in'));
  const close = go2 => {
    gmMarkSeen(fresh.map(x => x.id));
    el.classList.remove('in'); el.classList.add('out');
    setTimeout(() => el.remove(), 380);
    if (go2) location.hash = '#einladung/' + i.id;
    else render();
  };
  el.querySelector('.gm-wgo').onclick = () => close(true);
  el.querySelector('.gm-wlater').onclick = () => close(false);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-fx="gm-replay"]'); if (!b) return;
  e.preventDefault(); gmMaybeWelcome(true);
}, true);

// ---------- Tipp-Animation: Welle auf Knöpfen und Karten der Model-Ansicht ----------
document.addEventListener('pointerdown', e => {
  const t = e.target.closest('.gm-page .gm-ticket, .gm-page .gm-prof, .gm-invite .btn, .gm-welcome button');
  if (!t || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = t.getBoundingClientRect(), s = Math.max(r.width, r.height) * 1.2;
  const w = document.createElement('span');
  w.className = 'gm-ripple';
  w.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
  if (getComputedStyle(t).position === 'static') t.style.position = 'relative';
  t.style.overflow = 'hidden';
  t.appendChild(w); setTimeout(() => w.remove(), 650);
}, { passive: true });

// Tutorial erst nach der Begrüßung – nie beides übereinander
const gmHasFresh = () => { const seen = gmSeen(); return invitesAll().some(i => { const d0 = (i.data.days || [])[0] || {}; return !seen.has(i.id) && !(d0.date && daysUntil(d0.date) < 0); }); };
const _showTourGm = showTour;
showTour = function (role, then) {
  if (role === 'gast' && (document.querySelector('.gm-welcome') || gmHasFresh())) { UI._gmTour = [role, then]; setTimeout(gmMaybeWelcome, 300); return; }
  return _showTourGm(role, then);
};
document.addEventListener('click', e => {
  if (!e.target.closest('.gm-wlater, .gm-wgo') || !UI._gmTour) return;
  const [r, t] = UI._gmTour; UI._gmTour = null;
  setTimeout(() => showTour(r, t), 900);
});
