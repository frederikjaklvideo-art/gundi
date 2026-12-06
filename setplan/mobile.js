/* Setplan am Handy – bewusst einfach:
   1) Kulisse wählen (große Karten)  2) ＋ setzt Dinge in den Plan  3) Antippen = unten bearbeiten.
   Oben nur: Zurück, Rückgängig, Aufbau, ⋯ (alles Seltene). Freies Wände-Zeichnen nur im ⋯-Menü. */
'use strict';

const isMobile = () => matchMedia('(max-width: 960px)').matches;
const M = {};

function mInit() {
  const st = $('#stage'); if (!st || $('#m-top')) return;
  st.insertAdjacentHTML('beforeend', `
    <div id="m-top" class="m-top">
      ${EMBED ? '<button class="m-btn m-back" data-m="back">‹ Zurück</button>' : ''}
      <button class="m-btn" data-m="undo" aria-label="Rückgängig">↶</button>
      <select id="m-setup" class="m-select" aria-label="Aufbau"></select>
      <span class="m-sp"></span>
      <button class="m-btn" data-m="more" aria-label="Mehr">⋯</button>
    </div>
    <div id="m-more" class="m-pop" hidden>
      <button data-m="fit">⤢ Alles zeigen</button>
      <button data-m="kulisse">⊔ Kulisse neu wählen</button>
      <button data-m="newsetup">＋ Neuer Aufbau</button>
      <button data-m="wall">▭ Wand frei zeichnen</button>
      <button data-m="measure">↔ Messen</button>
      <button data-m="beams">◐ Lichtkegel an/aus</button>
      <button data-m="png">⬇ Als Bild speichern</button>
    </div>
    <button id="m-add" class="m-fab" data-m="add" aria-label="Etwas hinstellen">＋</button>
    <div id="m-sheet" class="m-sheet" hidden><div class="m-sheet-in"><div class="m-sheet-head"><b>Was stellst du hin?</b><button class="m-btn" data-m="close">✕</button></div><div id="m-tiles"></div></div></div>
    <div id="m-sel" class="m-selbar" hidden></div>
    <div id="m-start" class="m-start" hidden><div class="m-start-in">
      <b>Wie steht eure Kulisse?</b><p>2,50 m Wände · ein Tipp genügt</p>
      <div class="m-cards">
        <button data-room="u"><span>⊔</span>U-Form</button><button data-room="l"><span>└</span>L-Form</button>
        <button data-room="gerade"><span>—</span>Gerade</button><button data-room="leer"><span>▢</span>Leer</button>
      </div></div></div>`);
  st.addEventListener('click', mClick);
  $('#m-setup').addEventListener('change', e => switchSetup(+e.target.value));
  M.ready = true;
  mSync();
}

function mSync() {
  const on = isMobile();
  document.body.classList.toggle('m', on);
  if (!M.ready) return;
  if (!on) { ['#m-sel', '#m-sheet', '#m-more', '#m-start'].forEach(s => { const e = $(s); if (e) e.hidden = true; }); return; }
  // Aufbau-Auswahl
  const p = S.project;
  $('#m-setup').innerHTML = p.setups.map((s, i) => `<option value="${i}" ${i === p.active ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
  $('[data-m="undo"]').disabled = !S.undo.length;
  // Start-Karten, solange der Aufbau leer ist
  $('#m-start').hidden = !(items().length === 0 && !M.startSkipped);
  mSelBar();
}

// ---------- Leiste unten für das ausgewählte Teil ----------
function mSelBar() {
  const bar = $('#m-sel'), it = selected();
  $('#m-add').hidden = !!it;
  if (!it) { bar.hidden = true; return; }
  bar.hidden = false;
  const name = it.label || it.preset || TYPE_NAMES[it.type] || 'Element';
  let sliders = '';
  if (it.type === 'light') sliders = mSlider('intensity', 'Helligkeit', it.intensity, 0, 100, 1, '%') + mSlider('z', 'Höhe', it.z ?? 200, 50, 450, 10, 'cm');
  if (it.type === 'wall') sliders = mSlider('h', 'Höhe', it.h || 0, 0, 400, 10, 'cm', '0 = bis zur Decke');
  bar.innerHTML = `<div class="m-sel-head"><b>${esc(name)}</b><span class="m-sp"></span><button class="m-btn" data-m="details">Details</button><button class="m-btn" data-m="desel" aria-label="Fertig">✓</button></div>
    ${sliders}
    <div class="m-sel-acts"><button data-m="rotl">↺ drehen</button><button data-m="rotr">↻ drehen</button><button data-m="dup">⧉ Kopie</button><button data-m="del" class="danger">✕ Löschen</button></div>`;
  bar.querySelectorAll('input[type=range]').forEach(r => {
    r.addEventListener('pointerdown', () => beginChange());
    r.addEventListener('input', () => { const t = selected(); if (!t) return; t[r.dataset.k] = +r.value; r.parentElement.querySelector('em').textContent = r.value + ' ' + r.dataset.u; S.dirtyHeat = true; requestDraw(); });
    r.addEventListener('change', () => { commit(); });
  });
}
function mSlider(k, label, v, min, max, step, unit, note = '') {
  return `<label class="m-slider"><span>${label} <em>${v} ${unit}</em>${note ? `<small>${note}</small>` : ''}</span><input type="range" data-k="${k}" data-u="${unit}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`;
}

// Wand um ihre Mitte drehen
function mRotate(d) {
  const it = selected(); if (!it) return;
  if (it.type === 'wall' || it.type === 'dim') {
    const cx = (it.x1 + it.x2) / 2, cy = (it.y1 + it.y2) / 2, a = d * DEG, c = Math.cos(a), s = Math.sin(a);
    const rot = (x, y) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
    change(() => { [it.x1, it.y1] = rot(it.x1, it.y1); [it.x2, it.y2] = rot(it.x2, it.y2); });
    S.dirtyHeat = true; refresh();
  } else if ('angle' in it) rotateSel(d);
}

// ---------- Kulisse per Karte ----------
function mRoom(shape) {
  M.startSkipped = true;
  if (shape === 'leer') { mSync(); return; }
  const w = 250, d = 250, t = 4, hh = 250;
  const cx = 0, cy = 0, W2 = w + t, D2 = d + t / 2, x0 = cx - W2 / 2, y0 = cy - D2 / 2;
  const back = [x0, y0, x0 + W2, y0], left = [x0, y0, x0, y0 + D2], right = [x0 + W2, y0, x0 + W2, y0 + D2];
  const segs = { u: [left, back, right], l: [left, back], gerade: [back] }[shape];
  change(() => {
    setup().items = items().filter(i => i.type !== 'wall');
    segs.forEach(([x1, y1, x2, y2]) => items().push(Object.assign(makeItem('wall', { t, h: hh, kulisse: true }), { x1, y1, x2, y2 })));
    if (!items().some(i => i.type === 'person')) { const p = makeItem('person'); p.x = cx; p.y = cy + 20; items().push(p); }
    if (!items().some(i => i.type === 'camera')) { const c = makeItem('camera'); c.x = cx; c.y = y0 + D2 + 230; c.angle = 270; items().push(c); }
  });
  S.view.cx = cx; S.view.cy = cy + 80;
  refresh(); fitView();
  toast('Kulisse steht – mit ＋ Licht hinstellen');
}

// ---------- ＋ Teile hinstellen ----------
function mTiles() {
  const keep = ['menschen', 'licht', 'mein', 'kulisse', 'former', 'raum'];
  $('#m-tiles').innerHTML = PAL.filter(s => keep.includes(s.id) && s.items.length).map(sec => `<div class="m-sec"><small>${esc(sec.title)}</small><div class="m-grid">${sec.items.map((it, i) => `<button data-sec="${sec.id}" data-i="${i}"><i>${it.icon}</i><span>${esc(it.name)}</span></button>`).join('')}</div></div>`).join('');
}

function mClick(e) {
  const room = e.target.closest('[data-room]'); if (room) { mRoom(room.dataset.room); return; }
  const tile = e.target.closest('#m-tiles [data-sec]');
  if (tile) {
    const p = palItem(tile.dataset.sec, +tile.dataset.i); if (!p) return;
    let [wx, wy] = [S.view.cx, S.view.cy];
    while (items().some(i => i.x != null && dist(i.x, i.y, wx, wy) < 25)) { wx += 35; wy += 25; }
    const it = p.make(); addItemAt(it, wx, wy, p);
    S.selId = it.id; $('#m-sheet').hidden = true; refresh();
    return;
  }
  const b = e.target.closest('[data-m]'); if (!b) return;
  const m = b.dataset.m;
  if (m !== 'more') $('#m-more').hidden = true;
  switch (m) {
    case 'back': window.parent.postMessage({ type: 'sp-exit' }, '*'); break;
    case 'undo': doUndo(); refresh(); break;
    case 'more': $('#m-more').hidden = !$('#m-more').hidden; break;
    case 'add': mTiles(); $('#m-sheet').hidden = false; break;
    case 'close': $('#m-sheet').hidden = true; break;
    case 'fit': fitView(); break;
    case 'kulisse': M.startSkipped = false; $('#m-start').hidden = false; break;
    case 'newsetup': $('#btn-add-setup').click(); break;
    case 'wall': setTool('wall'); break;
    case 'measure': setTool('measure'); toast('Ziehen = messen'); break;
    case 'beams': toggleSetting('beams'); break;
    case 'png': { const x = document.querySelector('#menu-export [data-act="png"]'); if (x) x.click(); break; }
    case 'details': drawers(false, true); break;
    case 'desel': S.selId = null; refresh(); break;
    case 'rotl': mRotate(-15); break;
    case 'rotr': mRotate(15); break;
    case 'dup': duplicateSelected(); break;
    case 'del': deleteSelected(); break;
  }
}

// refresh() nachrüsten, damit die Handy-Leisten immer passen
document.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    mInit();
    const _refresh = refresh;
    refresh = function () { _refresh(); mSync(); };
    const _commit = window.onCommit;
    window.onCommit = function () { if (_commit) _commit(); mSync(); };
    mSync();
  }, 0);
  matchMedia('(max-width: 960px)').addEventListener('change', mSync);
});
