/* Gundi – Steckbrief: Nach dem Model-Code füllt das Model einmal seine Infos aus.
   Danach begrüßt Exakt Clothing es mit Namen. Per Knopf geht der Steckbrief als WhatsApp an Freddy –
   mit einem Link, der das Model in Freddys Gundi direkt als Kontakt anlegt. Ohne Server. */
'use strict';

const PROFILE_FIELDS = [
  ['first', 'Vorname', 'text', true],
  ['last', 'Nachname', 'text', true],
  ['phone', 'Handynummer', 'tel', true],
  ['email', 'E-Mail', 'email'],
  ['allergies', 'Allergien / Unverträglichkeiten', 'text', false, 'z.B. Nüsse, Laktose – oder „keine“'],
  ['emergency', 'Notfallkontakt (Name + Nummer)', 'text', false, 'z.B. Mama, 0171 …'],
];
const PROFILE_CHOICES = [['adult', 'Volljährig?', [['ja', 'Ja, 18+'], ['nein', 'Nein']]], ['diet', 'Essen', [['alles', 'Allesesser'], ['vegetarisch', 'Vegetarisch'], ['vegan', 'Vegan']]]];
const DIET_LABEL = { alles: 'Allesesser', vegetarisch: 'vegetarisch', vegan: 'vegan' };
function getProfile() { try { return JSON.parse(localStorageGet('gundi.profile') || 'null'); } catch (e) { return null; } }
function needsProfile() { return isGast() && !isPreview() && getRole() === 'model' && !(getProfile() || {}).name; }
const firstName = n => String(n || '').trim().split(/\s+/)[0] || '';

function viewProfileForm(edit) {
  const p = getProfile() || {};
  if (p.name && !p.first) { const parts = p.name.trim().split(/\s+/); p.first = parts.shift(); p.last = parts.join(' '); }
  const inp = ([k, label, type, req, ph]) => fld(label + (req ? ' *' : ''),
    `<input class="inp ${type === 'tel' ? 'mono' : ''}" name="${k}" type="${type === 'email' ? 'email' : 'text'}" value="${h(p[k] || '')}" ${type === 'tel' ? 'inputmode="tel"' : ''} ${ph ? `placeholder="${h(ph)}"` : ''} ${req ? 'required' : ''} autocomplete="${{ first: 'given-name', last: 'family-name', phone: 'tel', email: 'email' }[k] || 'off'}">`);
  const choice = ([k, label, opts]) => `<div class="field"><span>${label}</span><div class="seg pick" style="align-self:flex-start">${opts.map(([v, l]) => `<label class="${p[k] === v ? 'on' : ''}"><input type="radio" name="${k}" value="${v}" hidden ${p[k] === v ? 'checked' : ''}>${l}</label>`).join('')}</div></div>`;
  const F = Object.fromEntries(PROFILE_FIELDS.map(f => [f[0], f]));
  return `<div class="profile">
    ${edit ? '' : `<div class="lock-head"><img src="icons/icon-192.png" alt="" width="64" height="64" style="border-radius:16px"><h1>Schön, dass du da bist!</h1><p class="muted">Erzähl uns kurz, wer du bist.</p></div>`}
    <form class="card stack" data-form="profile">
      ${edit ? '<h2>Mein Steckbrief</h2>' : ''}
      <div class="form-grid">${inp(F.first)}${inp(F.last)}</div>
      ${inp(F.phone)}${inp(F.email)}
      ${choice(PROFILE_CHOICES[0])}
      ${choice(PROFILE_CHOICES[1])}
      ${inp(F.allergies)}${inp(F.emergency)}
      <button class="btn primary" style="min-height:50px">${edit ? 'Speichern' : 'Weiter'}</button>

    </form></div>`;
}

// Steckbrief als Kontakt-Paket für Freddys Gundi
function profileContact() {
  const p = getProfile(); if (!p) return null;
  const linkKey = localStorageGet('gundi.inviteKey');
  if (linkKey && p.key !== linkKey) { p.key = linkKey; localStorageSet('gundi.profile', JSON.stringify(p)); }
  if (!p.key) { p.key = 'm-' + Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6); localStorageSet('gundi.profile', JSON.stringify(p)); }
  return { key: p.key, name: p.name, first: p.first || '', last: p.last || '', role: 'Model / Darsteller', task: 'Model', phone: p.phone, email: p.email || '', emergency: p.emergency || '', adult: p.adult || '', diet: p.diet || '', allergies: p.allergies || '' };
}
let _psBusy = false;
async function profileSendAuto() {
  if (_psBusy) return false; _psBusy = true;
  try {
  const c = profileContact(); if (!c) return false;
  // nicht doppelt einreihen
  let q; try { q = JSON.parse(localStorageGet('gundi.sbQueue') || '[]'); } catch (e) { q = []; }
  const ok = q.some(x => x.data && x.data.key === c.key) ? await sbFlushQueue() : await sbSendSteckbrief(c);
  if (ok) localStorageSet('gundi.profileSent', '1');
  if (getMode() !== 'none') render();
  return ok;
  } finally { _psBusy = false; }
}
async function profileMessage() {
  const p = getProfile(); if (!p) return null;
  const linkKey = localStorageGet('gundi.inviteKey');
  if (linkKey && p.key !== linkKey) { p.key = linkKey; localStorageSet('gundi.profile', JSON.stringify(p)); }
  if (!p.key) { p.key = 'm-' + Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6); localStorageSet('gundi.profile', JSON.stringify(p)); }
  const contact = { key: p.key, steckbrief: Date.now(), name: p.name, role: 'Model / Darsteller', task: 'Model', phone: p.phone, email: p.email || '', emergency: p.emergency || '', adult: p.adult || '', diet: p.diet || '', allergies: p.allergies || '' };
  const url = `${location.origin}${location.pathname}#paket=${await packData({ app: 'gundi', kind: 'paket', contacts: [contact] })}`;
  const info = [`${p.name} · ${p.phone}`, p.email, p.adult && 'Volljährig: ' + p.adult, p.diet && 'Essen: ' + DIET_LABEL[p.diet], p.allergies && 'Allergien: ' + p.allergies, p.emergency && 'Notfall: ' + p.emergency].filter(Boolean);
  return ['Hi, hier mein Steckbrief für den EXAKT Planer:', ...info, '', 'In der App übernehmen:', url].join('\n');
}
function chefTarget() {
  const inv = invitesAll().find(i => i.data && i.data.fromPhone);
  const n = waNum((inv && inv.data.fromPhone) || localStorageGet('gundi.chefPhone') || '');
  return n.length >= 10 ? n : '';
}
async function sendProfile() {
  const text = await profileMessage(); if (!text) return;
  const n = chefTarget();
  if (n) window.open(`https://wa.me/${n}?text=${encodeURIComponent(text)}`, '_blank');
  else if (navigator.share) { try { await navigator.share({ text }); } catch (e) { return; } }
  else { try { await navigator.clipboard.writeText(text); toast('Kopiert – jetzt in WhatsApp einfügen'); } catch (e) { openSheet('Steckbrief', `<textarea class="inp" readonly style="min-height:200px">${h(text)}</textarea>`); return; } }
  // Erst als erledigt merken, wenn das Model bestätigt, dass es wirklich gesendet hat
  setTimeout(() => {
    const sh = openSheet('Abgeschickt?', `<p style="margin:0">Hast du in WhatsApp auf <b>Senden ➤</b> getippt${n ? '' : ' – und den Chat mit dem Absender deines Links gewählt'}?</p>`,
      `<button class="btn" data-close id="ps-no">Noch nicht</button><button class="btn primary" id="ps-yes">Ja, gesendet</button>`);
    sh.querySelector('#ps-yes').onclick = () => { localStorageSet('gundi.profileSent', '1'); closeSheet(); render(); toast('Danke! Dein Steckbrief ist unterwegs.'); };
  }, 900);
}
function profileCard() {
  const p = getProfile(); if (!p) return '';
  if (localStorageGet('gundi.profileSent')) return '';
  return `<div class="card stack profile-send"><b>Dein Steckbrief ist noch nicht angekommen</b><p class="muted" style="margin:0">Wahrscheinlich kein Internet. Er wird automatisch gesendet, sobald du online bist.</p><button class="btn primary" data-fx="profile-retry">Jetzt nochmal senden</button></div>`;
}

document.addEventListener('submit', e => {
  const f = e.target.closest('[data-form="profile"]'); if (!f) return;
  e.preventDefault(); e.stopPropagation();
  const d = formData(f);
  if (!d.first || !d.last || !d.phone) { toast('Vorname, Nachname und Handynummer fehlen noch'); return; }
  d.name = `${d.first.trim()} ${d.last.trim()}`;
  const old = getProfile() || {};
  const changed = [...PROFILE_FIELDS.map(x => x[0]), 'adult', 'diet'].some(k => (old[k] || '') !== (d[k] || ''));
  localStorageSet('gundi.profile', JSON.stringify(Object.assign(old, d)));
  if (changed || !localStorageGet('gundi.profileSent')) { localStorageSet('gundi.profileSent', ''); profileSendAuto(); }
  closeSheet();
  const inv = localStorageGet('gundi.pendingInvite');
  if (inv && Store.get('invites', inv)) { localStorageSet('gundi.pendingInvite', ''); go(`#einladung/${inv}`); } else go('#start');
  render();
  toast(`Hallo ${firstName(d.name)}!`);
  if (!localStorageGet('gundi.tour.gast')) setTimeout(() => showTour('gast'), 700);
}, true);
document.addEventListener('change', e => {
  if (e.target.type === 'radio' && e.target.closest('[data-form="profile"] .seg')) e.target.closest('.seg').querySelectorAll('label').forEach(l => l.classList.toggle('on', l.contains(e.target)));
}, true);
document.addEventListener('click', e => {
  const b = e.target.closest('[data-fx]'); if (!b) return;
  if (b.dataset.fx === 'profile-send') { e.preventDefault(); sendProfile(); }
  if (b.dataset.fx === 'profile-retry') { e.preventDefault(); profileSendAuto().then(ok => toast(ok ? 'Angekommen – danke!' : 'Noch kein Internet – wir versuchen es weiter')); }
  if (b.dataset.fx === 'profile-edit') { e.preventDefault(); openSheet('Mein Steckbrief', viewProfileForm(true)); }
}, true);

setTimeout(() => { if (getProfile() && getProfile().name && !localStorageGet('gundi.profileSent')) profileSendAuto(); else sbFlushQueue(); }, 3000);
