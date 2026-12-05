/* Gundi – Steckbrief: Nach dem Model-Code füllt das Model einmal seine Infos aus.
   Danach begrüßt Exakt Clothing es mit Namen. Per Knopf geht der Steckbrief als WhatsApp an Freddy –
   mit einem Link, der das Model in Freddys Gundi direkt als Kontakt anlegt. Ohne Server. */
'use strict';

const PROFILE_FIELDS = [
  ['name', 'Vor- und Nachname', 'text', true],
  ['phone', 'Handynummer', 'tel', true],
  ['insta', 'Instagram', 'text'],
  ['height', 'Körpergröße (cm)', 'number'],
  ['top', 'Oberteil (S, M, L …)', 'text'],
  ['bottom', 'Hose (z.B. 32/32 oder M)', 'text'],
  ['shoes', 'Schuhgröße', 'text'],
  ['allergies', 'Allergien / Unverträglichkeiten', 'text'],
  ['emergency', 'Notfallkontakt (Name + Nummer)', 'text'],
];
function getProfile() { try { return JSON.parse(localStorageGet('gundi.profile') || 'null'); } catch (e) { return null; } }
function needsProfile() { return isGast() && !isPreview() && getRole() === 'model' && !(getProfile() || {}).name; }
const firstName = n => String(n || '').trim().split(/\s+/)[0] || '';

function viewProfileForm(edit) {
  const p = getProfile() || {};
  const inp = ([k, label, type, req]) => fld(label + (req ? ' *' : ''), k === 'adult' ? '' :
    `<input class="inp ${type === 'tel' ? 'mono' : ''}" name="${k}" value="${h(p[k] || '')}" ${type === 'tel' ? 'inputmode="tel"' : type === 'number' ? 'inputmode="numeric"' : ''} ${req ? 'required' : ''} autocomplete="${k === 'name' ? 'name' : k === 'phone' ? 'tel' : 'off'}">`);
  const [nm, ph, ...rest] = PROFILE_FIELDS;
  return `<div class="profile">
    ${edit ? '' : `<div class="lock-head"><img src="icons/icon-192.png" alt="" width="64" height="64" style="border-radius:16px"><h1>Schön, dass du da bist!</h1><p class="muted">Erzähl uns kurz, wer du bist.</p></div>`}
    <form class="card stack" data-form="profile">
      ${edit ? '<h2>Mein Steckbrief</h2>' : ''}
      ${inp(nm)}${inp(ph)}
      <div class="field"><span>Volljährig?</span><div class="seg" style="align-self:flex-start">${['ja', 'nein'].map(v => `<label class="${p.adult === v ? 'on' : ''}"><input type="radio" name="adult" value="${v}" hidden ${p.adult === v ? 'checked' : ''}>${v === 'ja' ? 'Ja, 18+' : 'Nein'}</label>`).join('')}</div></div>
      <details ${edit ? 'open' : ''}><summary class="faint" style="cursor:pointer;padding:6px 0">Größen & mehr (freiwillig)</summary>
        <div class="form-grid" style="margin-top:10px">${rest.map(inp).join('')}</div></details>
      <button class="btn primary" style="min-height:50px">${edit ? 'Speichern' : 'Weiter'}</button>
    </form></div>`;
}

// Steckbrief als Kontakt-Paket für Freddys Gundi
async function profileMessage() {
  const p = getProfile(); if (!p) return null;
  if (!p.key) { p.key = 'm-' + Math.random().toString(36).slice(2, 10); localStorageSet('gundi.profile', JSON.stringify(p)); }
  const note = [p.height && p.height + ' cm', p.top && 'Oberteil ' + p.top, p.bottom && 'Hose ' + p.bottom, p.shoes && 'Schuhe ' + p.shoes, p.allergies && 'Allergien: ' + p.allergies].filter(Boolean).join(' · ');
  const contact = { key: p.key, name: p.name, role: 'Model / Darsteller', task: 'Model', phone: p.phone, insta: p.insta || '', emergency: p.emergency || '', adult: p.adult || '', height: p.height || '', top: p.top || '', bottom: p.bottom || '', shoes: p.shoes || '', allergies: p.allergies || '', note };
  const url = `${location.origin}${location.pathname}#paket=${await packData({ app: 'gundi', kind: 'paket', contacts: [contact] })}`;
  const info = [`${p.name} · ${p.phone}`, p.insta && 'Instagram: ' + p.insta, p.adult && 'Volljährig: ' + p.adult, note, p.emergency && 'Notfall: ' + p.emergency].filter(Boolean);
  return ['Hi, hier mein Steckbrief für den EXAKT Planer:', ...info, '', 'In der App übernehmen:', url].join('\n');
}
async function sendProfile() {
  const text = await profileMessage(); if (!text) return;
  const inv = invitesAll().find(i => i.data && i.data.fromPhone);
  if (inv) {
    let n = String(inv.data.fromPhone).replace(/[^\d+]/g, ''); if (n.startsWith('00')) n = n.slice(2); else if (n.startsWith('0')) n = '49' + n.slice(1); n = n.replace('+', '');
    window.open(`https://wa.me/${n}?text=${encodeURIComponent(text)}`, '_blank');
  } else if (navigator.share) { try { await navigator.share({ text }); } catch (e) { return; } }
  else { try { await navigator.clipboard.writeText(text); toast('Kopiert – jetzt in WhatsApp einfügen'); } catch (e) { openSheet('Steckbrief', `<textarea class="inp" readonly style="min-height:200px">${h(text)}</textarea>`); } }
  localStorageSet('gundi.profileSent', '1'); render();
}
function profileCard() {
  const p = getProfile(); if (!p) return '';
  if (localStorageGet('gundi.profileSent')) return '';
  return `<div class="card stack profile-send"><b>Steckbrief abschicken</b><p class="muted" style="margin:0">Damit wir deine Infos für den Dreh haben. Geht per WhatsApp.</p><button class="btn primary" data-fx="profile-send">Per WhatsApp schicken</button></div>`;
}

document.addEventListener('submit', e => {
  const f = e.target.closest('[data-form="profile"]'); if (!f) return;
  e.preventDefault(); e.stopPropagation();
  const d = formData(f);
  if (!d.name || !d.phone) { toast('Name und Handynummer fehlen noch'); return; }
  const old = getProfile() || {};
  const changed = PROFILE_FIELDS.some(([k]) => (old[k] || '') !== (d[k] || '')) || (old.adult || '') !== (d.adult || '');
  localStorageSet('gundi.profile', JSON.stringify(Object.assign(old, d)));
  if (changed) localStorageSet('gundi.profileSent', '');
  closeSheet();
  const inv = localStorageGet('gundi.pendingInvite');
  if (inv && Store.get('invites', inv)) { localStorageSet('gundi.pendingInvite', ''); go(`#einladung/${inv}`); } else go('#start');
  render();
  toast(`Hallo ${firstName(d.name)}!`);
  if (!localStorageGet('gundi.tour.gast')) setTimeout(() => showTour('gast'), 700);
}, true);
document.addEventListener('change', e => {
  if (e.target.name === 'adult' && e.target.closest('[data-form="profile"]')) e.target.closest('.seg').querySelectorAll('label').forEach(l => l.classList.toggle('on', l.contains(e.target)));
}, true);
document.addEventListener('click', e => {
  const b = e.target.closest('[data-fx]'); if (!b) return;
  if (b.dataset.fx === 'profile-send') { e.preventDefault(); sendProfile(); }
  if (b.dataset.fx === 'profile-edit') { e.preventDefault(); openSheet('Mein Steckbrief', viewProfileForm(true)); }
}, true);
