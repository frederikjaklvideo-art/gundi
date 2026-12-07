/* EXAKT Planer – Wer hat's geändert? (08.12.2026)
   Jede Änderung trägt den Namen dessen, der sie gemacht hat (doc.by + doc.byAt).
   Angezeigt wird nur, was ein ANDERER geändert hat: kleiner Buchstabe im Kreis (F/M/B),
   Antippen zeigt Name und Zeit. Auf den Projektkarten steht dezent die letzte fremde Änderung. */
'use strict';

const BY_SKIP = new Set(['invites', 'codes', 'blob']);
function editorName() {
  if (typeof isPreview === 'function' && isPreview()) return '';
  if (isChef()) return 'Freddy';
  if (isTeamMember()) return myName() || 'Team';
  return '';
}
(function () {
  const put = Store.put.bind(Store);
  Store.put = function (col, obj, opt) {
    const me = editorName();
    if (me && obj && !BY_SKIP.has(col)) { obj.by = me; obj.byAt = Date.now(); }
    return put(col, obj, opt);
  };
})();

const BY_CLS = { Freddy: 'f', Moritz: 'm', Brabe: 'b' };
function agoText(ts) {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'gerade eben'; if (m < 60) return `vor ${m} Min.`;
  const hh = Math.round(m / 60); if (hh < 24) return `vor ${hh} Std.`;
  const d = Math.round(hh / 24); return d === 1 ? 'gestern' : `vor ${d} Tagen`;
}
const byOther = d => d && d.by && d.by !== editorName();
function byTag(d) {
  if (!byOther(d)) return '';
  return `<span class="by-tag by-${BY_CLS[d.by] || 'x'}" data-fx="by-info" data-by="${h(d.by)}" data-at="${d.byAt || d.updatedAt || 0}" title="Geändert von ${h(d.by)}">${h(d.by.charAt(0).toUpperCase())}</span>`;
}
// Letzte Änderung im ganzen Projekt (Projekt, Videos, Shots, Personen, Dispo, Aufgaben)
function lastChange(p) {
  // nur fremde Änderungen zählen – die eigenen kennst du ja
  let best = byOther(p) ? p : null;
  for (const col of ['shots', 'deliv', 'people', 'days', 'tasks', 'board']) for (const d of Store.where(col, 'pid', p.id)) if (byOther(d) && (d.byAt || 0) > ((best && best.byAt) || 0)) best = d;
  return best;
}
function byLine(p) {
  const d = lastChange(p); if (!d || !d.byAt) return '';
  return `<div class="by-line">${byTag(d)}<span>${h(d.by)} · ${agoText(d.byAt)}</span></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-fx="by-info"]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  toast(`Geändert von ${b.dataset.by}${+b.dataset.at ? ' · ' + agoText(+b.dataset.at) : ''}`);
}, true);
