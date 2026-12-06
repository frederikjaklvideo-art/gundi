/* Setplan – Bedienung: Palette, Inspektor, Maus/Touch, Tastatur, Menüs, Export. */
'use strict';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2200);
}
window.toast = toast;

// ======================================================================
// Palette
// ======================================================================
function paletteDef() {
  const mine = S.presets.map((p, i) => ({ icon: '★', name: p.preset, sub: 'Mein Equipment', make: () => makeItem('light', { presetData: p }), key: 'mine' + i }));
  return [
    { id: 'menschen', title: 'Darsteller & Kamera', items: [
      { icon: '●', name: 'Darsteller', make: () => makeItem('person') },
      { icon: '◧', name: 'Kamera', sub: 'A6700', make: () => makeItem('camera') },
    ] },
    { id: 'licht', title: 'Licht', items: [
      ...LIGHT_PRESETS.map((p, i) => ({ icon: { spot: '◗', softbox: '◭', panel: '▮', tube: '│', ring: '◯', bulb: '✳', lantern: '◉' }[p.kind], name: p.preset, sub: 'Beispielwert', make: () => makeItem('light', { presetData: p }), key: 'lp' + i })),
      { icon: '⊕', name: 'Messpunkt', sub: 'Lux & Blende', make: () => makeItem('meter'), full: true },
    ] },
    { id: 'mein', title: 'Mein Equipment', items: mine, empty: 'Noch leer. Lampe einstellen → „Als mein Equipment speichern“. Sobald deine Fotos da sind, trage ich dein echtes Equipment hier ein.' },
    { id: 'former', title: 'Lichtformer', items: [
      { icon: '▯', name: 'Reflektor', make: () => makeItem('grip', { kind: 'reflektor' }) },
      { icon: '░', name: 'Diffusion', make: () => makeItem('grip', { kind: 'diffusion', w: 120 }) },
      { icon: '▮', name: 'Negativ / Fahne', make: () => makeItem('grip', { kind: 'negativ', w: 90 }) },
    ] },
    { id: 'kulisse', title: 'Kulisse (2,50 m hoch)', items: [
      { icon: '▬', name: 'Kulissenwand', sub: '2,50 m · 4 cm', make: () => makeItem('wall', { t: 4, h: 250, kulisse: true }), wall: 250 },
      { icon: '◜', name: 'Wand mit Tür', sub: '2,50 m · 4 cm', make: () => makeItem('wall', { t: 4, h: 250, kulisse: true }), wall: 250, door: true },
    ] },
    { id: 'raum', title: 'Raum', items: [
      { icon: '◜', name: 'Tür', make: () => makeItem('door') },
      { icon: '▤', name: 'Fenster', make: () => makeItem('window') },
      { icon: '▭', name: 'Hintergrund', sub: 'Papierrolle', make: () => makeItem('backdrop') },
    ] },
    { id: 'moebel', title: 'Möbel & Objekte', items: Object.entries(FURNITURE).map(([k, f]) => ({ icon: f.round ? '○' : '□', name: f.name, make: () => makeItem('furniture', { kind: k }) })) },
    { id: 'notiz', title: 'Beschriften', items: [
      { icon: '✎', name: 'Notiz', make: () => makeItem('note') },
      { icon: '↔', name: 'Maßlinie', make: () => makeItem('dim') },
    ] },
  ];
}
let PAL = [];
function buildPalette() {
  PAL = paletteDef();
  const root = $('#palette-sections');
  root.innerHTML = PAL.map(sec => `
    <div class="pal-section ${S.settings.paletteShut.includes(sec.id) ? 'shut' : ''}" data-sec="${sec.id}">
      <h4>${esc(sec.title)} <span></span></h4>
      <div class="pal-grid">
        ${sec.items.length ? sec.items.map((it, i) => `<button class="pal-item ${it.full ? 'full' : ''}" draggable="true" data-sec="${sec.id}" data-i="${i}" title="Klicken = in die Mitte setzen · Ziehen = genau platzieren"><i>${it.icon}</i><span>${esc(it.name)}${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span></button>`).join('')
          : `<div class="pal-empty">${esc(sec.empty || '')}</div>`}
      </div>
    </div>`).join('');
}
function palItem(sec, i) { const s = PAL.find(p => p.id === sec); return s && s.items[i]; }

function addItemAt(it, wx, wy, spec) {
  if (it.type === 'wall' || it.type === 'dim') {
    const w = (spec && spec.wall) || 200;
    wx = snapV(wx, 10); wy = snapV(wy, 10);
    Object.assign(it, { x1: wx - w / 2, y1: wy, x2: wx + w / 2, y2: wy });
    const m1 = magnet(it.x1, it.y1), m2 = magnet(it.x2, it.y2);
    if (m1 || m2) { const [mx, my] = m1 || m2, ex = m1 ? it.x1 : it.x2, ey = m1 ? it.y1 : it.y2; it.x1 += mx - ex; it.x2 += mx - ex; it.y1 += my - ey; it.y2 += my - ey; }
    if (spec && spec.door) {
      change(() => { items().push(it); const d = makeItem('door'); d.x = (it.x1 + it.x2) / 2; d.y = (it.y1 + it.y2) / 2; d.angle = 0; items().push(d); });
      S.selId = it.id; refresh(); toast('Wand mit Tür gesetzt – Ende ziehen zum Drehen'); return;
    }
  } else {
    it.x = snapV(wx, 5); it.y = snapV(wy, 5);
    if (it.type === 'door' || it.type === 'window') snapToWall(it, 80);
    // Kamera schaut zum nächsten Darsteller, Licht auch
    if (it.type === 'camera' || it.type === 'light') {
      const p = items().filter(i => i.type === 'person').sort((a, b) => dist(a.x, a.y, wx, wy) - dist(b.x, b.y, wx, wy))[0];
      if (p && dist(p.x, p.y, wx, wy) > 30) it.angle = Math.round(Math.atan2(p.y - wy, p.x - wx) / DEG);
    }
  }
  change(() => items().push(it));
  S.selId = it.id;
  setTool('select');
  refresh();
}

// ======================================================================
// Ansicht
// ======================================================================
function snapV(v, step) { return S.settings.snap ? Math.round(v / step) * step : Math.round(v * 10) / 10; }
function setZoom(z, sx = R.w / 2, sy = R.h / 2) {
  z = clamp(z, 0.08, 12);
  const [wx, wy] = s2w(sx, sy);
  S.view.zoom = z;
  const [wx2, wy2] = s2w(sx, sy);
  S.view.cx += wx - wx2; S.view.cy += wy - wy2;
  $('#zoom-label').textContent = Math.round(z / 1.4 * 100) + ' %';
  requestDraw();
}
function fitView() {
  const b = items().length ? sceneBounds(items()) : { minX: -400, maxX: 400, minY: -300, maxY: 300 };
  const mob = document.body.classList.contains('m');
  const pad = innerWidth < 700 ? 24 : 50, padY = mob ? 90 : pad; // Handy: Platz für Leiste oben und ＋ unten
  const z = Math.min((R.w - pad * 2) / Math.max(b.maxX - b.minX, 100), (R.h - padY * 2) / Math.max(b.maxY - b.minY, 100));
  S.view.cx = (b.minX + b.maxX) / 2; S.view.cy = (b.minY + b.maxY) / 2;
  setZoom(z);
}

function setTool(t) {
  if (S.tool === 'wall' && R.temp && R.temp.kind === 'wall' && R.temp.made) toast(`${R.temp.made} Wand${R.temp.made > 1 ? 'teile' : ''} gespeichert`);
  S.tool = t;
  R.temp = null;
  setTimeout(wallBar, 0);
  $$('.tool').forEach(b => b.classList.toggle('active', b.dataset.tool === t));
  $$('.mt[data-mt]').forEach(b => b.classList.toggle('active', b.dataset.mt === t));
  R.canvas.style.cursor = t === 'select' ? 'default' : 'crosshair';
  updateHint();
  requestDraw();
}
function updateHint() {
  const h = {
    select: 'Klicken = auswählen · Ziehen = verschieben · leere Fläche ziehen = Ansicht bewegen · Mausrad = Zoom',
    wall: 'Wand: Klick setzt Ecken · Klick auf ersten Punkt schließt den Raum · Doppelklick / Enter / Esc beendet · ⇧ = nur waagrecht/senkrecht',
    measure: 'Messen: von Punkt zu Punkt ziehen · Enter = als Maßlinie behalten · Esc = löschen',
  }[S.tool];
  $('#hint').textContent = h || '';
}

// ======================================================================
// Treffer
// ======================================================================
function pointInRect(px, py, it, w, d) {
  const a = -it.angle * DEG, dx = px - it.x, dy = py - it.y;
  const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
  return Math.abs(lx) <= w / 2 && Math.abs(ly) <= d / 2;
}
function hitItem(wx, wy) {
  const z = S.view.zoom, tol = TT(6, 16) / z;
  const order = ['note', 'camera', 'person', 'meter', 'light', 'grip', 'door', 'window', 'dim', 'wall', 'backdrop', 'furniture'];
  const list = items();
  const [sx, sy] = w2s(wx, wy);
  for (const type of order) {
    const cands = list.filter(i => i.type === type).reverse();
    for (const it of cands) {
      switch (type) {
        case 'note': { const bx = R.noteBoxes.get(it.id); if (bx && sx >= bx.sx - 4 && sx <= bx.sx + bx.w + 4 && sy >= bx.sy - 3 && sy <= bx.sy + bx.h + 2) return it; break; }
        case 'wall': if (distToSeg(wx, wy, it.x1, it.y1, it.x2, it.y2).d <= it.t / 2 + tol) return it; break;
        case 'dim': if (distToSeg(wx, wy, it.x1, it.y1, it.x2, it.y2).d <= tol * 1.5) return it; break;
        case 'grip': case 'backdrop': case 'door': case 'window': {
          const d = it.type === 'backdrop' ? 70 : (it.type === 'door' ? 20 : 14);
          if (pointInRect(wx, wy, { x: it.x, y: it.y, angle: it.type === 'door' || it.type === 'window' ? it.angle : it.angle + 90 }, it.w + tol * 2, d + tol * 2)) return it;
          if (it.type === 'door') { const l = doorLeaf(it); if (distToSeg(wx, wy, l.hx, l.hy, l.ex, l.ey).d < 8 + tol) return it; }
          break;
        }
        case 'furniture': if (it.round ? dist(wx, wy, it.x, it.y) <= Math.max(it.w, it.d) / 2 : pointInRect(wx, wy, it, it.w, it.d)) return it; break;
        case 'light':
          if (it.len > 0 && it.kind !== 'lantern' && it.kind !== 'bulb') { if (pointInRect(wx, wy, it, 50, it.len + tol * 2)) return it; }
          else if (dist(wx, wy, it.x, it.y) <= itemRadius(it) + tol) return it;
          break;
        default: if (dist(wx, wy, it.x, it.y) <= itemRadius(it) + tol) return it;
      }
    }
  }
  return null;
}

function snapToWall(it, maxD = 50) {
  let best = null;
  for (const w of items()) {
    if (w.type !== 'wall') continue;
    const r = distToSeg(it.x, it.y, w.x1, w.y1, w.x2, w.y2);
    if (r.d < maxD && (!best || r.d < best.r.d)) best = { w, r };
  }
  if (!best) return false;
  it.x = best.r.x; it.y = best.r.y;
  let a = Math.atan2(best.w.y2 - best.w.y1, best.w.x2 - best.w.x1) / DEG;
  // die Seite beibehalten, in die das Element bisher schaute
  const diff = Math.abs(((it.angle - a + 540) % 360) - 180);
  if (diff > 90) a += 180;
  it.angle = Math.round(normAng(a) * 10) / 10;
  return true;
}
function wallEndpoints(excludeId) {
  const pts = [];
  for (const w of items()) if (w.type === 'wall' && w.id !== excludeId) pts.push([w.x1, w.y1], [w.x2, w.y2]);
  return pts;
}
function magnet(wx, wy, excludeId) {
  const r = TT(12, 24) / S.view.zoom;
  let best = null;
  for (const p of wallEndpoints(excludeId)) { const d = dist(p[0], p[1], wx, wy); if (d < r && (!best || d < best.d)) best = { p, d }; }
  return best ? best.p : null;
}
function linkedEnds(w, end) {
  const x = w[end === 1 ? 'x1' : 'x2'], y = w[end === 1 ? 'y1' : 'y2'];
  const out = [];
  for (const o of items()) {
    if (o.type !== 'wall' || o.id === w.id) continue;
    if (dist(o.x1, o.y1, x, y) < 0.6) out.push([o, 1]);
    if (dist(o.x2, o.y2, x, y) < 0.6) out.push([o, 2]);
  }
  return out;
}

// ======================================================================
// Maus / Touch auf der Fläche
// ======================================================================
let TOUCH = false; // letzter Zeiger war ein Finger → größere Trefferflächen
const TT = (mouse, finger) => TOUCH ? finger : mouse;
const ptr = { down: false, mode: null, start: null, startView: null, orig: null, moved: false, pointers: new Map(), pinch: null, space: false };

function evPos(e) { const r = R.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

function onPointerDown(e) {
  TOUCH = e.pointerType === 'touch' || e.pointerType === 'pen';
  R.canvas.setPointerCapture(e.pointerId);
  ptr.pointers.set(e.pointerId, evPos(e));
  if (ptr.pointers.size === 2) { startPinch(); return; }
  const [sx, sy] = evPos(e);
  const [wx, wy] = s2w(sx, sy);
  ptr.down = true; ptr.moved = false; ptr.start = [sx, sy]; ptr.startW = [wx, wy];
  ptr.startView = { ...S.view };

  if (e.button === 1 || e.button === 2 && S.tool === 'select' || ptr.space) { ptr.mode = 'pan'; return; }

  if (S.tool === 'wall') { wallClick(wx, wy, e); return; }
  if (S.tool === 'measure') { const p = measurePoint(wx, wy); R.temp = { kind: 'measure', a: p, b: p }; ptr.mode = 'measure'; requestDraw(); return; }

  // Auswählen
  const sel = selected();
  const z = S.view.zoom;
  if (sel) {
    const h = rotHandle(sel, z);
    if (h && dist(h.x, h.y, wx, wy) < TT(10, 26) / z) { ptr.mode = 'rotate'; ptr.orig = deepCopy(sel); beginChange(); return; }
    if (sel.move && dist(sel.move.x, sel.move.y, wx, wy) < TT(22, 36)) { ptr.mode = 'move2'; ptr.orig = deepCopy(sel); beginChange(); return; }
    if (sel.type === 'wall' || sel.type === 'dim') {
      for (const end of [1, 2]) {
        if (dist(sel['x' + end], sel['y' + end], wx, wy) < TT(9, 24) / z) {
          ptr.mode = 'end'; ptr.end = end; ptr.orig = deepCopy(sel);
          ptr.links = sel.type === 'wall' ? linkedEnds(sel, end) : [];
          beginChange(); return;
        }
      }
    }
  }
  const hit = hitItem(wx, wy);
  if (hit) {
    S.selId = hit.id;
    ptr.mode = 'drag'; ptr.orig = deepCopy(hit);
    ptr.links = hit.type === 'wall' ? [...linkedEnds(hit, 1).map(l => [...l, 1]), ...linkedEnds(hit, 2).map(l => [...l, 2])] : [];
    ptr.linkOrig = ptr.links.map(([o]) => deepCopy(o));
    beginChange();
    refresh();
  } else {
    if (S.selId) { S.selId = null; refresh(); }
    ptr.mode = 'pan';
  }
}

function onPointerMove(e) {
  const [sx, sy] = evPos(e);
  if (ptr.pointers.has(e.pointerId)) ptr.pointers.set(e.pointerId, [sx, sy]);
  if (ptr.pinch) { doPinch(); return; }
  const [wx, wy] = s2w(sx, sy);
  $('#st-pos').textContent = `x ${fmtNum(wx / 100, 2)} m · y ${fmtNum(wy / 100, 2)} m`;

  if (S.tool === 'wall' && R.temp && R.temp.pts.length) {
    R.temp.cur = wallCursor(wx, wy, e.shiftKey);
    requestDraw();
    return;
  }
  if (!ptr.down) return;
  if (!ptr.moved && dist(sx, sy, ptr.start[0], ptr.start[1]) < 3) return;
  ptr.moved = true;
  const it = selected();
  const dx = wx - ptr.startW[0], dy = wy - ptr.startW[1];

  switch (ptr.mode) {
    case 'pan':
      S.view.cx = ptr.startView.cx - (sx - ptr.start[0]) / S.view.zoom;
      S.view.cy = ptr.startView.cy - (sy - ptr.start[1]) / S.view.zoom;
      break;
    case 'measure': R.temp.b = measurePoint(wx, wy, e.shiftKey, R.temp.a); break;
    case 'drag': {
      const o = ptr.orig;
      if (it.type === 'wall' || it.type === 'dim') {
        const ddx = snapV(dx, 5), ddy = snapV(dy, 5);
        it.x1 = o.x1 + ddx; it.y1 = o.y1 + ddy; it.x2 = o.x2 + ddx; it.y2 = o.y2 + ddy;
        ptr.links.forEach(([other, oe, myEnd], i) => {
          other['x' + oe] = it['x' + myEnd]; other['y' + oe] = it['y' + myEnd];
        });
      } else {
        it.x = snapV(o.x + dx, 5); it.y = snapV(o.y + dy, 5);
        if (it.move && o.move) { it.move.x = o.move.x + (it.x - o.x); it.move.y = o.move.y + (it.y - o.y); }
        if (it.type === 'door' || it.type === 'window') { it.angle = o.angle; snapToWall(it, 45); }
      }
      S.dirtyHeat = true;
      break;
    }
    case 'end': {
      let p = magnet(wx, wy, it.id) || [snapV(wx, 5), snapV(wy, 5)];
      if (e.shiftKey && it.type === 'wall') {
        const ox = it[ptr.end === 1 ? 'x2' : 'x1'], oy = it[ptr.end === 1 ? 'y2' : 'y1'];
        if (Math.abs(p[0] - ox) > Math.abs(p[1] - oy)) p = [p[0], oy]; else p = [ox, p[1]];
      }
      it['x' + ptr.end] = p[0]; it['y' + ptr.end] = p[1];
      ptr.links.forEach(([other, oe]) => { other['x' + oe] = p[0]; other['y' + oe] = p[1]; });
      S.dirtyHeat = true;
      break;
    }
    case 'rotate': {
      let a = Math.atan2(wy - it.y, wx - it.x) / DEG;
      if (S.settings.snap && !e.shiftKey && !e.altKey) a = Math.round(a / 15) * 15;
      it.angle = Math.round(normAng(a) * 10) / 10;
      S.dirtyHeat = true;
      break;
    }
    case 'move2': {
      const o = ptr.orig;
      it.move.x = snapV(o.move.x + dx, 5); it.move.y = snapV(o.move.y + dy, 5);
      break;
    }
  }
  requestDraw();
  if (ptr.mode !== 'pan' && ptr.mode !== 'measure') liveInspector();
}

function onPointerUp(e) {
  ptr.pointers.delete(e.pointerId);
  if (ptr.pinch) { if (ptr.pointers.size < 2) ptr.pinch = null; return; }
  if (!ptr.down) return;
  ptr.down = false;
  if (['drag', 'end', 'rotate', 'move2'].includes(ptr.mode)) {
    commit();
    if (ptr.moved) renderInspector();
  }
  ptr.mode = null;
  requestDraw();
}

function startPinch() {
  const [a, b] = [...ptr.pointers.values()];
  ptr.down = false;
  ptr.pinch = { d: dist(a[0], a[1], b[0], b[1]), zoom: S.view.zoom, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], view: { ...S.view } };
}
function doPinch() {
  const [a, b] = [...ptr.pointers.values()];
  const p = ptr.pinch, d = dist(a[0], a[1], b[0], b[1]);
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  S.view.cx = p.view.cx - (mid[0] - p.mid[0]) / S.view.zoom;
  S.view.cy = p.view.cy - (mid[1] - p.mid[1]) / S.view.zoom;
  setZoom(p.zoom * d / p.d, mid[0], mid[1]);
}

function onWheel(e) {
  e.preventDefault();
  const [sx, sy] = evPos(e);
  const isMouseWheel = !e.ctrlKey && e.deltaX === 0 && Math.abs(e.deltaY) >= 40 && Number.isInteger(e.deltaY);
  if (e.ctrlKey || isMouseWheel) {
    setZoom(S.view.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)), sx, sy);
  } else {
    S.view.cx += e.deltaX / S.view.zoom; S.view.cy += e.deltaY / S.view.zoom;
    requestDraw();
  }
}

// ---------- Wand-Werkzeug ----------
function wallCursor(wx, wy, shift) {
  const t = R.temp;
  let p = magnet(wx, wy) || (t.pts.length && dist(t.pts[0][0], t.pts[0][1], wx, wy) < TT(12, 28) / S.view.zoom ? t.pts[0] : null) || [snapV(wx, 10), snapV(wy, 10)];
  if (shift && t.pts.length) {
    const l = t.pts[t.pts.length - 1];
    if (Math.abs(p[0] - l[0]) > Math.abs(p[1] - l[1])) p = [p[0], l[1]]; else p = [l[0], p[1]];
  }
  t.snapPt = magnet(p[0], p[1]) ? p : null;
  return p;
}
// Jede Wand wird sofort gespeichert, sobald ihr zweiter Punkt gesetzt ist – nichts geht verloren,
// auch wenn man das Werkzeug wechselt. Weiterzeichnen hängt die nächste Wand an.
function wallClick(wx, wy, e) {
  if (e.button === 2) { finishWall(); return; }
  if (!R.temp || R.temp.kind !== 'wall') R.temp = { kind: 'wall', pts: [], made: 0 };
  const t = R.temp;
  if (!t.pts.length) t.cur = null;
  const p = t.pts.length ? wallCursor(wx, wy, e.shiftKey) : (magnet(wx, wy) || [snapV(wx, 10), snapV(wy, 10)]);
  const last = t.pts[t.pts.length - 1];
  if (e.detail >= 2 && e.pointerType !== 'touch') { finishWall(); return; }
  ptr.down = false;
  if (last && dist(last[0], last[1], p[0], p[1]) < (TOUCH ? 25 : 2)) { if (TOUCH && t.pts.length >= 2 && dist(last[0], last[1], p[0], p[1]) < 2) finishWall(); return; }
  const closing = t.pts.length >= 2 && dist(t.pts[0][0], t.pts[0][1], p[0], p[1]) < 1;
  if (last) {
    const q = closing ? t.pts[0] : p;
    change(() => { items().push(Object.assign(makeItem('wall'), { x1: last[0], y1: last[1], x2: q[0], y2: q[1] })); });
    t.made++;
    if (window.onCommit) window.onCommit();
  }
  if (closing) { toast('Raum geschlossen'); R.temp = null; refresh(); return; }
  t.pts.push(p);
  wallBar();
  requestDraw();
}
function finishWall() {
  const t = R.temp;
  if (t && t.kind === 'wall' && t.made) toast(`${t.made} Wand${t.made > 1 ? 'teile' : ''} gespeichert`);
  R.temp = null;
  setTool('select');
  refresh();
}
// Leiste unten beim Wand-Zeichnen (vor allem fürs Handy: dort gibt es kein Enter / Doppelklick)
function wallBar() {
  const bar = $('#wall-bar'); if (!bar) return;
  const on = S.tool === 'wall';
  bar.hidden = !on;
  if (!on) return;
  const n = R.temp && R.temp.kind === 'wall' ? R.temp.pts.length : 0;
  bar.querySelector('span').textContent = !n ? 'Tippe auf die erste Ecke' : n === 1 ? 'Jetzt die nächste Ecke antippen' : 'Weiter tippen · ersten Punkt antippen schließt den Raum';
  bar.querySelector('#wall-done').hidden = !n;
}

// ---------- Messen ----------
function measurePoint(wx, wy, shift, from) {
  let p = magnet(wx, wy) || [snapV(wx, 1), snapV(wy, 1)];
  if (shift && from) { if (Math.abs(p[0] - from[0]) > Math.abs(p[1] - from[1])) p = [p[0], from[1]]; else p = [from[0], p[1]]; }
  return p;
}
function keepMeasure() {
  const t = R.temp;
  if (!t || t.kind !== 'measure' || dist(t.a[0], t.a[1], t.b[0], t.b[1]) < 1) return;
  const d = Object.assign(makeItem('dim'), { x1: t.a[0], y1: t.a[1], x2: t.b[0], y2: t.b[1] });
  change(() => items().push(d));
  R.temp = null; S.selId = d.id;
  setTool('select'); refresh();
}

// ======================================================================
// Inspektor
// ======================================================================
const SWATCHES = ['#7c6fd6', '#d4553f', '#2f8f6b', '#c07a1f', '#2f74c8', '#c2477f', '#5e5a52', '#1f6266'];
const RGB_SWATCHES = ['#ff3b30', '#ff9500', '#ffd60a', '#34c759', '#00c7be', '#0a84ff', '#5e5ce6', '#bf5af2', '#ff2d92'];

const F = {
  text: (k, label, v) => `<div class="field"><label>${label}</label><input class="inp" data-k="${k}" value="${esc(v)}"></div>`,
  area: (k, label, v, ph = '') => `<div class="field"><label>${label}</label><textarea class="inp" data-k="${k}" placeholder="${esc(ph)}">${esc(v)}</textarea></div>`,
  num: (k, label, v, unit = '', step = 1, min = '', max = '') => `<div class="field"><label>${label}</label><div class="num-wrap"><input class="inp" type="number" data-k="${k}" data-num="1" value="${v}" step="${step}" ${min !== '' ? `min="${min}"` : ''} ${max !== '' ? `max="${max}"` : ''}><span>${unit}</span></div></div>`,
  range: (k, label, v, min, max, step, unit, show) => `<div class="field"><label>${label}<em data-show="${k}">${show ?? fmtNum(v) + ' ' + unit}</em></label><input type="range" data-k="${k}" data-num="1" data-unit="${unit}" min="${min}" max="${max}" step="${step}" value="${v}"></div>`,
  seg: (k, label, v, opts) => `<div class="field">${label ? `<label>${label}</label>` : ''}<div class="seg">${opts.map(([val, l]) => `<button data-seg="${k}" data-v='${JSON.stringify(val)}' class="${val === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>`,
  select: (k, label, v, opts) => `<div class="field"><label>${label}</label><select class="inp" data-k="${k}">${opts.map(([val, l]) => `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`,
  sec: (title, body) => `<div class="insp-sec"><h4>${title}</h4>${body}</div>`,
  angle: v => F.num('angle', 'Ausrichtung', Math.round(v * 10) / 10, '°', 1),
  pos: it => `<div class="row2">${F.num('x', 'Position X', Math.round(it.x), 'cm')}${F.num('y', 'Position Y', Math.round(it.y), 'cm')}</div>`,
  swatches: (k, cur, list) => `<div class="color-row">${list.map(c => `<span class="swatch" data-swatch="${k}" data-c="${c}" style="background:${c};${c === cur ? 'box-shadow:0 0 0 2px var(--accent)' : ''}"></span>`).join('')}<input type="color" data-k="${k}" value="${cur}"></div>`,
};
const actions = (it, extra = '') => `<div class="insp-sec"><div class="btn-row">${extra}<button class="btn" data-act="dup">Duplizieren</button><button class="btn danger" data-act="del">Löschen</button></div></div>`;

function personInFov(cam) {
  const fov = camFov(cam);
  let best = null;
  for (const p of items()) {
    if (p.type !== 'person') continue;
    const d = dist(cam.x, cam.y, p.x, p.y);
    const off = Math.abs(((Math.atan2(p.y - cam.y, p.x - cam.x) / DEG - cam.angle + 540) % 360) - 180);
    if (off <= fov / 2 + 3 && (!best || d < best.d)) best = { p, d };
  }
  return best;
}

function renderInspector() {
  const el = $('#inspector');
  const it = selected();
  if (!it) { el.innerHTML = setupPanel(); return; }
  let h = `<div class="insp-title"><h3>${esc(TYPE_NAMES[it.type])}</h3><span>${it.type === 'light' ? esc(it.preset || '') : ''}</span></div>`;
  switch (it.type) {
    case 'light': {
      const all = [...S.presets.map((p, i) => ['mine:' + i, '★ ' + p.preset]), ...LIGHT_PRESETS.map((p, i) => ['cat:' + i, p.preset])];
      h += F.text('label', 'Bezeichnung', it.label);
      h += F.sec('Licht',
        F.seg('on', 'Schalter', it.on, [[false, 'Aus'], [true, 'An']]) +
        F.range('intensity', 'Helligkeit', it.intensity, 0, 100, 1, '%') +
        F.num('z', 'Höhe (Stativ, Lampenmitte)', it.z ?? 200, 'cm', 10, 20, 600) +
        `<p class="note-small">Höher als eine Kulissenwand → das Licht geht über die Wand. Direkt dahinter bleibt ein Schatten.</p>` +
        F.seg('rgb', 'Farbe', it.rgb, [[false, 'Weiß (Kelvin)'], [true, 'Farbig (RGB)']]) +
        (it.rgb ? `<div class="field"><label>Farbton</label>${F.swatches('color', it.color, RGB_SWATCHES)}</div>`
          : F.range('cct', 'Farbtemperatur', it.cct, 2000, 10000, 100, 'K', fmtNum(it.cct) + ' K') +
            `<div class="btn-row" style="margin:-4px 0 8px">${[2700, 3200, 4300, 5600, 6500].map(k => `<button class="btn" data-setk="cct" data-v="${k}" style="padding:3px 7px;font-size:11px">${fmtNum(k)} K</button>`).join('')}</div>`));
      h += F.sec('Lampe & Lichtformer',
        F.select('_preset', 'Vorlage übernehmen', '', [['', '– auswählen –'], ...all]) +
        F.select('kind', 'Bauform', it.kind, [['spot', 'Spot (COB)'], ['softbox', 'Softbox'], ['panel', 'Panel'], ['tube', 'Lichtstab'], ['ring', 'Ringlicht'], ['lantern', 'Laterne'], ['bulb', 'Glühbirne / Praktikabel']]) +
        F.select('mod', 'Lichtformer', it.mod, Object.entries(MODIFIERS).map(([k, m]) => [k, m.name])) +
        F.range('spread', 'Abstrahlwinkel', it.spread, 10, 360, 1, '°') +
        (['softbox', 'panel', 'tube', 'ring', 'lantern'].includes(it.kind) ? F.num('len', 'Größe (Breite/Durchmesser)', it.len, 'cm', 5, 0) : '') +
        F.num('lux', 'Lux auf 1 m bei 100 %', it.lux, 'lx', 50, 0) +
        `<p class="note-small">Herstellerangabe aus dem Datenblatt eintragen – Beispielwerte sind Schätzungen.</p>` +
        `<div class="info">Bei aktueller Helligkeit: 1 m ≈ <b>${fmtNum(lightPower(it))} lx</b> · 2 m ≈ <b>${fmtNum(lightPower(it) / 4)} lx</b> · 3 m ≈ <b>${fmtNum(lightPower(it) / 9)} lx</b></div>`);
      h += F.sec('Position', F.angle(it.angle) + F.pos(it) + F.seg('showBeam', 'Lichtkegel zeigen', it.showBeam !== false, [[false, 'Aus'], [true, 'An']]));
      h += actions(it, `<button class="btn" data-act="save-preset">Als mein Equipment speichern</button>`);
      break;
    }
    case 'camera': {
      const fov = camFov(it), fd = frameDims(it), pf = personInFov(it);
      let frame = '';
      if (pf) {
        const wcm = pf.d * fd.w / it.focal, hcm = pf.d * fd.h / it.focal;
        frame = `<div class="info">Zu „${esc(pf.p.label || 'Darsteller')}“: <b>${fmtLen(pf.d)}</b><br>Bildausschnitt dort: <b>${fmtLen(wcm)}</b> breit × <b>${fmtLen(hcm)}</b> hoch<br>Einstellungsgröße ≈ <b>${shotSize(hcm)}</b></div>`;
      } else frame = `<p class="note-small">Steht ein Darsteller im Bildwinkel, siehst du hier Abstand, Bildausschnitt und Einstellungsgröße.</p>`;
      const need = luxNeeded(it);
      h += F.text('label', 'Bezeichnung', it.label);
      h += F.sec('Bild',
        F.seg('orient', 'Format', it.orient, [['quer', 'Quer 16:9'], ['hoch', 'Hoch 9:16']]) +
        F.select('sensor', 'Sensor / Modus', it.sensor, Object.entries(SENSORS).map(([k, s]) => [k, s.name])) +
        F.range('focal', 'Brennweite', it.focal, 10, 300, 1, 'mm') +
        `<div class="info">Bildwinkel (waagrecht): <span class="big">${fmtNum(fov, 1)}°</span></div>` + frame);
      h += F.sec('Belichtung',
        `<div class="row2">${F.select('iso', 'ISO', it.iso, [100, 200, 400, 800, 1600, 2500, 3200, 6400, 12800].map(v => [v, v]))}${F.select('fps', 'Bilder/s', it.fps, [24, 25, 30, 50, 60, 100, 120].map(v => [v, v]))}</div>` +
        `<div class="row2">${F.select('shutter', 'Verschluss', it.shutter, [[360, '360°'], [270, '270°'], [180, '180° (1/' + it.fps * 2 + ')'], [90, '90°'], [45, '45°']])}${F.select('fstop', 'Blende', it.fstop, FSTOPS.map(f => [f, 'f/' + String(f).replace('.', ',')]))}</div>` +
        F.num('nd', 'ND-Filter (Blendenstufen)', it.nd, 'Bl.', 1, 0, 10) +
        `<div class="info">Für richtige Belichtung nötig: <b>${fmtNum(need)} lx</b> am Motiv</div>`);
      h += F.sec('Anzeige & Bewegung',
        F.seg('showFov', 'Bildwinkel zeigen', it.showFov, [[false, 'Aus'], [true, 'An']]) +
        F.range('fovLen', 'Länge des Bildwinkels', it.fovLen, 100, 2000, 10, '', fmtLen(it.fovLen)) +
        `<div class="btn-row">${it.move ? '<button class="btn" data-act="move-off">Kamerafahrt entfernen</button>' : '<button class="btn" data-act="move-on">Kamerafahrt 1 → 2</button>'}</div>`);
      h += F.sec('Position', F.angle(it.angle) + F.pos(it));
      h += actions(it);
      break;
    }
    case 'person':
      h += F.text('label', 'Bezeichnung', it.label);
      h += F.sec('Darsteller',
        `<div class="field"><label>Farbe</label>${F.swatches('color', it.color, SWATCHES)}</div>` +
        F.seg('shadow', 'Wirft Schatten', it.shadow, [[false, 'Nein'], [true, 'Ja']]) +
        `<div class="btn-row">${it.move ? '<button class="btn" data-act="move-off">Laufweg entfernen</button>' : '<button class="btn" data-act="move-on">Laufweg 1 → 2</button>'}</div>`);
      h += F.sec('Position', F.angle(it.angle) + F.pos(it));
      h += actions(it);
      break;
    case 'grip': {
      const occ = buildOccluders(items());
      const src = reflectorSources(items(), occ).find(s => s.item.id === it.id);
      h += F.text('label', 'Bezeichnung', it.label);
      h += F.sec('Lichtformer',
        F.select('kind', 'Art', it.kind, [['reflektor', 'Reflektor / Aufheller'], ['diffusion', 'Diffusion (Rahmen)'], ['negativ', 'Negativ / Fahne']]) +
        F.num('w', 'Breite', it.w, 'cm', 5, 10) +
        `<div class="btn-row" style="margin:-4px 0 8px">${[60, 80, 107, 120, 180, 240].map(v => `<button class="btn" data-setk="w" data-v="${v}" style="padding:3px 7px;font-size:11px">${v}</button>`).join('')}</div>` +
        (it.kind === 'reflektor' ? F.seg('surface', 'Oberfläche', it.surface, [['weiss', 'Weiß'], ['silber', 'Silber'], ['gold', 'Gold']]) +
          `<div class="info">${src ? `Empfängt ≈ <b>${fmtNum(src.recv)} lx</b> und hellt damit auf.` : 'Bekommt gerade kein Licht ab. Der Pfeil zeigt die reflektierende Seite – zur Lampe drehen.'}</div>` : '') +
        (it.kind === 'diffusion' ? F.seg('strength', 'Lichtverlust', it.strength, [[0.5, '½ Blende'], [1, '1 Blende'], [2, '2 Blenden']]) : ''));
      h += F.sec('Position', F.angle(it.angle) + F.pos(it));
      h += actions(it);
      break;
    }
    case 'furniture':
      h += F.text('label', 'Bezeichnung', it.label);
      h += F.sec('Maße',
        F.select('kind', 'Art', it.kind, Object.entries(FURNITURE).map(([k, f]) => [k, f.name])) +
        `<div class="row2">${F.num('w', 'Breite', it.w, 'cm', 5, 5)}${F.num('d', 'Tiefe', it.d, 'cm', 5, 5)}</div>` +
        F.seg('round', 'Form', it.round, [[false, 'Eckig'], [true, 'Rund']]));
      h += F.sec('Position', F.angle(it.angle) + F.pos(it));
      h += actions(it);
      break;
    case 'backdrop':
      h += F.text('label', 'Bezeichnung', it.label);
      h += F.sec('Hintergrund',
        F.num('w', 'Breite', it.w, 'cm', 5, 50) +
        `<div class="btn-row" style="margin:-4px 0 8px">${[[135, '1,35 m'], [272, '2,72 m'], [355, '3,55 m']].map(([v, l]) => `<button class="btn" data-setk="w" data-v="${v}" style="padding:3px 7px;font-size:11px">${l}</button>`).join('')}</div>` +
        `<div class="field"><label>Farbe</label>${F.swatches('color', it.color, ['#e8e4da', '#ffffff', '#9a9a96', '#2b2b2b', '#3aa655', '#2f6fd6', '#c9a27a'])}</div>`);
      h += F.sec('Position', F.angle(it.angle) + F.pos(it));
      h += actions(it);
      break;
    case 'door':
      h += F.text('label', 'Bezeichnung', it.label);
      h += F.sec('Tür',
        F.num('w', 'Breite', it.w, 'cm', 5, 40) +
        F.range('swing', 'Geöffnet', it.swing, 0, 180, 5, '°') +
        F.seg('flip', 'Scharnier', it.flip, [[false, 'Links'], [true, 'Rechts']]) +
        `<div class="btn-row"><button class="btn" data-act="turn180">Andere Seite aufschlagen</button></div>`);
      h += F.sec('Position', F.angle(it.angle) + F.pos(it));
      h += actions(it);
      break;
    case 'window':
      h += F.text('label', 'Bezeichnung', it.label);
      h += F.sec('Fenster', F.num('w', 'Breite', it.w, 'cm', 5, 20) + `<p class="note-small">Fenster lassen Licht durch die Wand. Zieh es auf eine Wand, dann rastet es ein.</p>`);
      h += F.sec('Position', F.angle(it.angle) + F.pos(it));
      h += actions(it);
      break;
    case 'meter': h += meterPanel(it); h += actions(it); break;
    case 'note':
      h += F.area('text', 'Text', it.text);
      h += F.sec('Aussehen', `<div class="field"><label>Farbe</label>${F.swatches('color', it.color, ['#c07a1f', '#d4553f', '#1f6266', '#2f74c8', '#7c6fd6', '#1f1e1b'])}</div>` + F.range('size', 'Schriftgröße', it.size, 9, 28, 1, 'px'));
      h += actions(it);
      break;
    case 'wall': {
      const L = dist(it.x1, it.y1, it.x2, it.y2);
      h += F.sec('Wand', F.num('_len', 'Länge (Wandmitte)', Math.round(L), 'cm', 1, 1) + `<div class="info">Innen gemessen ≈ <b>${fmtLen(wallInnerLen(it, items()))}</b></div>` + F.num('t', 'Dicke', it.t, 'cm', 1, 2, 60) + F.num('h', 'Höhe', it.h || 0, 'cm', 10, 0, 600) + `<p class="note-small">Höhe 0 = Wand bis zur Decke, kein Licht kommt drüber. Kulisse: 250 cm.</p>` +
        `<p class="note-small">Endpunkte ziehen verschiebt die Ecke samt angrenzender Wand. ⇧ = gerade.</p>`);
      h += actions(it);
      break;
    }
    case 'dim':
      h += F.sec('Maßlinie', `<div class="info">Länge: <span class="big">${fmtLen(dist(it.x1, it.y1, it.x2, it.y2))}</span></div>`);
      h += actions(it);
      break;
  }
  el.innerHTML = h;
}

function meterPanel(it) {
  const list = items(), occ = buildOccluders(list), refl = reflectorSources(list, occ);
  const r = luxAt(it.x, it.y, list, occ, refl, true);
  const cam = mainCamera(list);
  let h = F.text('label', 'Bezeichnung', it.label);
  let expo = '';
  if (cam) {
    const n = fstopFor(r.total, cam), stops = r.total > 0 ? Math.log2(r.total / luxNeeded(cam)) : null;
    expo = `<div class="info"><span class="big">${fmtFstop(n)}</span> &nbsp;bei ISO ${cam.iso}, ${cam.fps} B/s, ${cam.shutter}°${cam.nd ? ', ND ' + cam.nd : ''}<br>
      ${stops == null ? 'Kein Licht' : `Zur eingestellten Blende f/${String(cam.fstop).replace('.', ',')}: <b>${stops >= 0 ? '+' : '−'}${fmtNum(Math.abs(stops), 1)} Blenden</b> ${Math.abs(stops) < 0.4 ? '(passt)' : stops > 0 ? '(zu hell)' : '(zu dunkel)'}`}</div>`;
  } else expo = `<p class="note-small">Stell eine Kamera dazu, dann rechne ich die Blende aus.</p>`;
  const parts = r.parts.filter(p => p.lux >= 0.5).sort((a, b) => b.lux - a.lux);
  let ratio = '';
  if (parts.length >= 2) {
    const q = parts[0].lux / parts[1].lux;
    ratio = `<div class="info">Stärkste : zweitstärkste Quelle = <b>${fmtNum(q, 1)} : 1</b> (${fmtNum(Math.log2(q), 1)} Blenden Unterschied)</div>`;
  }
  h += F.sec('Messung', `<div class="info">Beleuchtungsstärke: <span class="big">${fmtNum(r.total)} lx</span></div>` + expo + ratio +
    (parts.length ? `<table class="contrib">${parts.map(p => `<tr><td>${esc(p.name)}</td><td>${fmtNum(p.lux)} lx</td></tr>`).join('')}</table>` : '<p class="note-small">Kein Licht trifft diesen Punkt.</p>') +
    `<p class="note-small" style="margin-top:8px">Schätzung aus Lux-Angaben, Abstand und Schatten – zum Planen, nicht zum Belichten am Set.</p>`);
  h += F.sec('Position', F.pos(it));
  return h;
}

function setupPanel() {
  const st = setup();
  const n = st.items.length;
  const counts = {};
  st.items.forEach(i => counts[i.type] = (counts[i.type] || 0) + 1);
  let h = `<div class="insp-title"><h3>${esc(st.name)}</h3><span>${n} Elemente</span></div>`;
  h += F.text('_setupName', 'Name des Aufbaus', st.name);
  h += F.area('_setupNotes', 'Notizen zum Aufbau', st.notes, 'z.B. Ablauf, wer was aufbaut, Strom, Besonderheiten …');
  if (!counts.wall) {
    h += `<div class="insp-sec empty-state"><h4 style="color:var(--accent);font-size:11px;letter-spacing:.08em;text-transform:uppercase;margin:0 0 6px">So fängst du an</h4><ol>
      <li><b>Raum nach Maß</b> links eingeben – oder mit <b>Wand (W)</b> selbst zeichnen</li>
      <li>Darsteller, Kamera und Lampen hineinziehen</li>
      <li>Element anklicken → hier rechts einstellen, am Punkt drehen</li>
      <li><b>Messpunkt</b> aufs Gesicht setzen → Blende und Lux</li></ol></div>`;
  }
  h += F.sec('Übersicht', `<table class="contrib">${Object.entries(counts).map(([t, c]) => `<tr><td>${esc(TYPE_NAMES[t] || t)}</td><td>${c}</td></tr>`).join('') || '<tr><td>Noch leer</td><td></td></tr>'}</table>`);
  h += `<div class="insp-sec"><div class="btn-row"><button class="btn" data-act="load-demo">Beispiel ansehen</button><button class="btn danger" data-act="clear-setup">Aufbau leeren</button></div></div>`;
  return h;
}

// Während des Ziehens nur Zahlenfelder nachführen (kein Neuaufbau → Fokus bleibt)
function liveInspector() {
  const it = selected(); if (!it) return;
  for (const k of ['x', 'y', 'angle']) {
    const inp = $(`#inspector input[data-k="${k}"]`);
    if (inp && document.activeElement !== inp && it[k] != null) inp.value = Math.round(it[k] * (k === 'angle' ? 10 : 1)) / (k === 'angle' ? 10 : 1);
  }
  const L = $('#inspector input[data-k="_len"]');
  if (L && it.type === 'wall') L.value = Math.round(dist(it.x1, it.y1, it.x2, it.y2));
}

function applyField(it, k, raw, el) {
  const isNum = el && el.dataset.num;
  let v = isNum ? parseFloat(String(raw).replace(',', '.')) : raw;
  if (isNum && !isFinite(v)) return false;
  if (k === '_setupName') { setup().name = String(v).trim() || 'Aufbau'; renderSetupTabs(); return true; }
  if (k === '_setupNotes') { setup().notes = v; return true; }
  if (!it) return false;
  if (k === '_len') {
    const L = dist(it.x1, it.y1, it.x2, it.y2) || 1, nl = Math.max(1, v);
    const links = linkedEnds(it, 2);
    it.x2 = it.x1 + (it.x2 - it.x1) / L * nl; it.y2 = it.y1 + (it.y2 - it.y1) / L * nl;
    links.forEach(([o, e]) => { o['x' + e] = it.x2; o['y' + e] = it.y2; });
    return true;
  }
  if (k === '_preset') {
    if (!v) return false;
    const [src, i] = v.split(':');
    const p = src === 'mine' ? S.presets[+i] : LIGHT_PRESETS[+i];
    if (!p) return false;
    Object.assign(it, { kind: p.kind, mod: p.mod, spread: p.spread, lux: p.lux, cct: p.cct, len: p.len, preset: p.preset });
    if (!it.label || LIGHT_PRESETS.some(q => q.preset === it.label) || S.presets.some(q => q.preset === it.label)) it.label = p.preset;
    return true;
  }
  if (k === 'mod' && it.type === 'light') {
    const old = MODIFIERS[it.mod] || MODIFIERS.ohne, nw = MODIFIERS[v] || MODIFIERS.ohne;
    it.lux = Math.round(it.lux * nw.f / old.f);
    it.spread = nw.spread;
  }
  if (k === 'kind' && it.type === 'furniture') { const f = FURNITURE[v]; if (f) { it.w = f.w; it.d = f.d; it.round = !!f.round; if (!it.label || Object.values(FURNITURE).some(q => q.name === it.label)) it.label = f.name; } }
  if (k === 'kind' && it.type === 'grip') {
    if (v === 'negativ') it.surface = 'schwarz';
    else if (it.surface === 'schwarz') it.surface = 'weiss';
    if (v === 'diffusion' && !it.strength) it.strength = 1;
    const names = { reflektor: 'Reflektor', diffusion: 'Diffusion', negativ: 'Negativ' };
    if (!it.label || Object.values(names).includes(it.label)) it.label = names[v];
  }
  if (k === 'kind' && it.type === 'light') {
    const defLen = { softbox: 90, panel: 30, tube: 120, ring: 45, lantern: 65 };
    if (defLen[v] && !it.len) it.len = defLen[v];
    if (v === 'bulb') { it.spread = 360; it.len = 0; } else if (v === 'lantern') { it.spread = 300; }
    else if (it.spread >= 180) it.spread = MODIFIERS[it.mod]?.spread || 60;
    if (v === 'spot') it.len = 0;
  }
  if (['iso', 'fps', 'shutter', 'fstop'].includes(k)) v = parseFloat(v);
  if (k === 'angle') v = normAng(v);
  it[k] = v;
  if (it.type === 'door' || it.type === 'window') { if (k === 'x' || k === 'y') snapToWall(it, 45); }
  return true;
}

function bindInspector() {
  const el = $('#inspector');
  let editing = false;
  el.addEventListener('input', e => {
    const t = e.target, k = t.dataset.k;
    if (!k || t.tagName === 'SELECT') return;
    if (!editing) { beginChange(); editing = true; }
    if (applyField(selected(), k, t.value, t)) {
      const show = el.querySelector(`[data-show="${k}"]`);
      if (show) {
        const v = parseFloat(t.value);
        show.textContent = k === 'fovLen' ? fmtLen(v) : k === 'cct' ? fmtNum(v) + ' K' : fmtNum(v) + ' ' + (t.dataset.unit || '');
      }
      S.dirtyHeat = true; requestDraw();
    }
  });
  el.addEventListener('change', e => {
    const t = e.target, k = t.dataset.k;
    if (!k) return;
    if (!editing) beginChange();
    editing = false;
    applyField(selected(), k, t.value, t);
    commit();
    if (t.tagName !== 'TEXTAREA' && k !== 'label' && k !== '_setupName') renderInspector();
    if (k === 'label') renderInspector();
    requestDraw();
  });
  el.addEventListener('click', e => {
    const b = e.target.closest('button, .swatch');
    if (!b) return;
    const it = selected();
    if (b.dataset.seg) {
      const v = JSON.parse(b.dataset.v);
      change(() => applyField(it, b.dataset.seg, v, null));
      renderInspector(); requestDraw(); return;
    }
    if (b.dataset.swatch) { change(() => { it[b.dataset.swatch] = b.dataset.c; }); renderInspector(); requestDraw(); return; }
    if (b.dataset.setk) { change(() => applyField(it, b.dataset.setk, parseFloat(b.dataset.v), { dataset: { num: 1 } })); renderInspector(); requestDraw(); return; }
    const act = b.dataset.act;
    if (!act) return;
    if (act === 'del') deleteSelected();
    if (act === 'dup') duplicateSelected();
    if (act === 'move-on') change(() => { const a = it.angle * DEG; it.move = { x: it.x + Math.cos(a) * 120, y: it.y + Math.sin(a) * 120, angle: it.angle }; });
    if (act === 'move-off') change(() => { it.move = null; });
    if (act === 'turn180') change(() => { it.angle = normAng(it.angle + 180); it.flip = !it.flip; });
    if (act === 'save-preset') {
      const name = prompt('Name für dein Equipment:', it.label || it.preset);
      if (name) {
        const np = { preset: name.trim(), kind: it.kind, mod: it.mod, spread: it.spread, lux: it.lux, cct: it.cct, len: it.len };
        S.presets.push(np);
        if (EMBED) { const own = lsGet(LS.presets, []); own.push(np); lsSet(LS.presets, own); } else savePresets(); buildPalette(); toast('Unter „Mein Equipment“ gespeichert');
      }
    }
    if (act === 'load-demo') {
      if (EMBED) { change(() => { const d = demoProject(); d.name = S.project.name; d.id = S.project.id; S.project = d; }); S.selId = null; refresh(); fitView(); toast('Beispielaufbau geladen – rückgängig mit ⌘Z'); return; }
      openProject(demoProject()); toast('Beispielprojekt geöffnet – dein vorheriges Projekt liegt unter „Projekte“'); return;
    }
    if (act === 'clear-setup') { if (confirm('Alle Elemente in diesem Aufbau löschen? (Rückgängig mit ⌘Z möglich)')) change(() => { setup().items = []; }); }
    refresh();
  });
}

// ======================================================================
// Aktionen
// ======================================================================
function deleteSelected() {
  if (!S.selId) return;
  change(() => { setup().items = items().filter(i => i.id !== S.selId); });
  S.selId = null; refresh();
}
function duplicateSelected() {
  const it = selected(); if (!it) return;
  const c = deepCopy(it); c.id = uid();
  if (c.type === 'wall' || c.type === 'dim') { c.x1 += 30; c.y1 += 30; c.x2 += 30; c.y2 += 30; }
  else { c.x += 30; c.y += 30; if (c.move) { c.move.x += 30; c.move.y += 30; } }
  change(() => items().push(c));
  S.selId = c.id; refresh();
}
function nudge(dx, dy) {
  const it = selected(); if (!it) return;
  change(() => {
    if (it.type === 'wall' || it.type === 'dim') { it.x1 += dx; it.x2 += dx; it.y1 += dy; it.y2 += dy; }
    else { it.x += dx; it.y += dy; if (it.move) { it.move.x += dx; it.move.y += dy; } }
  });
  liveInspector(); requestDraw();
}
function rotateSel(d) {
  const it = selected(); if (!it || !('angle' in it)) return;
  change(() => { it.angle = normAng(it.angle + d); });
  liveInspector(); requestDraw();
}

// ======================================================================
// Aufbauten & Projekte
// ======================================================================
function renderSetupTabs() {
  const p = S.project;
  $('#setup-tabs').innerHTML = p.setups.map((s, i) => `<button class="setup-tab ${i === p.active ? 'active' : ''}" data-i="${i}" title="Doppelklick = umbenennen">${esc(s.name)}${p.setups.length > 1 ? `<span class="x" data-del="${i}" title="Aufbau löschen">✕</span>` : ''}</button>`).join('');
}
function switchSetup(i) {
  S.project.active = i; S.selId = null; S.dirtyHeat = true; R.temp = null;
  scheduleSave(); refresh();
}
function nextSetupName() {
  const used = new Set(S.project.setups.map(s => s.name));
  for (let c = 65; c < 91; c++) { const n = 'Aufbau ' + String.fromCharCode(c); if (!used.has(n)) return n; }
  return 'Aufbau ' + (S.project.setups.length + 1);
}
function addSetup(dup) {
  const cur = setup();
  const keep = dup ? cur.items : cur.items.filter(i => ['wall', 'door', 'window', 'furniture', 'backdrop', 'dim'].includes(i.type));
  const ns = newSetup(dup ? cur.name + ' (Kopie)' : nextSetupName(), deepCopy(keep).map(i => (i.id = uid(), i)));
  change(() => { S.project.setups.push(ns); S.project.active = S.project.setups.length - 1; });
  S.selId = null; refresh();
  toast(dup ? 'Aufbau dupliziert' : 'Neuer Aufbau – Raum und Möbel übernommen');
}

function openProject(p) {
  if (S.project) Store.save(S.project);
  S.project = p; S.undo = []; S.redo = []; S.selId = null; S.dirtyHeat = true;
  Store.save(p);
  refresh(); requestAnimationFrame(fitView);
}

// ======================================================================
// Modale Fenster
// ======================================================================
function modal(title, body, footer = '') {
  const root = $('#modal-root');
  root.innerHTML = `<div class="backdrop"><div class="modal"><header><h3>${title}</h3><button class="icon-btn" data-close>✕</button></header><div class="body">${body}</div>${footer ? `<footer>${footer}</footer>` : ''}</div></div>`;
  const bd = root.firstElementChild;
  bd.addEventListener('click', e => { if (e.target === bd || e.target.closest('[data-close]')) closeModal(); });
  return bd;
}
function closeModal() { $('#modal-root').innerHTML = ''; }

function roomDialog() {
  const hasWalls = items().some(i => i.type === 'wall');
  const m = modal('Raum / Kulisse nach Maß', `
    <div class="field"><label>Form</label><div class="shape-pick">
      ${[['u', '⊔', 'U-Form'], ['l', '└', 'L-Form'], ['gerade', '—', 'Gerade'], ['rechteck', '▢', 'Raum']].map(([k, i, l], n) => `<button class="btn ${n === 0 ? 'primary' : ''}" data-shape="${k}"><b style="font-size:20px;display:block">${i}</b>${l}</button>`).join('')}
    </div></div>
    <div class="row2">${F.num('rw', 'Breite (hinten)', 250, 'cm', 10, 50)}${F.num('rd', 'Tiefe (Seiten)', 250, 'cm', 10, 50)}</div>
    <div class="row2">${F.num('rt', 'Wanddicke', 4, 'cm', 1, 1)}${F.num('rh', 'Wandhöhe', 250, 'cm', 10, 0)}</div>
    ${hasWalls ? `<label style="display:flex;gap:8px;align-items:center;font-size:12px"><input type="checkbox" id="r-replace" checked> Vorhandene Wände ersetzen</label>` : ''}
    <p class="note-small">Die offene Seite zeigt nach unten – dort steht die Kamera. Wandhöhe 0 = bis zur Decke. Danach kannst du jede Wand einzeln verschieben und drehen.</p>`,
    `<button class="btn" data-close>Abbrechen</button><button class="btn primary" id="r-ok">Anlegen</button>`);
  let shape = 'u';
  m.querySelectorAll('[data-shape]').forEach(bt => bt.onclick = () => { shape = bt.dataset.shape; m.querySelectorAll('[data-shape]').forEach(x => x.classList.toggle('primary', x === bt)); });
  m.querySelector('#r-ok').onclick = () => {
    const num = k => parseFloat(m.querySelector(`[data-k="${k}"]`).value);
    const w = num('rw'), d = num('rd'), t = num('rt') || 4, hh = num('rh') || 0;
    if (!(w > 0 && d > 0)) return;
    const replace = m.querySelector('#r-replace')?.checked;
    const cx = snapV(S.view.cx, 10), cy = snapV(S.view.cy, 10);
    const W2 = w + t, D2 = d + t / 2, x0 = cx - W2 / 2, y0 = cy - D2 / 2;
    const back = [x0, y0, x0 + W2, y0], left = [x0, y0, x0, y0 + D2], right = [x0 + W2, y0, x0 + W2, y0 + D2], front = [x0 + W2, y0 + D2, x0, y0 + D2];
    const segs = { u: [left, back, right], l: [left, back], gerade: [back], rechteck: [back, right, front, left] }[shape];
    change(() => {
      if (replace) setup().items = items().filter(i => i.type !== 'wall');
      segs.forEach(([x1, y1, x2, y2]) => items().push(Object.assign(makeItem('wall', { t, h: hh, kulisse: hh > 0 }), { x1, y1, x2, y2 })));
    });
    closeModal(); refresh(); fitView();
    toast({ u: 'U-Form', l: 'L-Form', gerade: 'Wand', rechteck: 'Raum' }[shape] + ` ${fmtLen(w)} × ${fmtLen(d)} angelegt`);
  };
}

function projectsDialog() {
  const list = Store.list();
  const fmtD = t => new Date(t).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const m = modal('Projekte', `
    <div class="btn-row" style="margin:0 0 12px"><button class="btn primary" data-p="new">Neues Projekt</button><button class="btn" data-p="demo">Beispielprojekt</button><button class="btn" data-p="import">Datei öffnen …</button></div>
    <div class="proj-list">${list.map(e => `
      <div class="proj ${e.id === S.project.id ? 'current' : ''}">
        <div class="meta"><b>${esc(e.name)}</b><small>${e.setups} Aufbau${e.setups === 1 ? '' : 'ten'} · ${fmtD(e.updated)}</small></div>
        ${e.id === S.project.id ? '<small>geöffnet</small>' : `<button class="btn" data-p="open" data-id="${e.id}">Öffnen</button>`}
        <button class="btn" data-p="dup" data-id="${e.id}" title="Duplizieren">⧉</button>
        <button class="btn danger" data-p="del" data-id="${e.id}" title="Löschen">✕</button>
      </div>`).join('')}</div>
    <p class="note-small" style="margin-top:12px">Projekte liegen nur in diesem Browser auf deinem Mac. Zum Sichern oder Weitergeben: Export → Projektdatei speichern.</p>`);
  m.addEventListener('click', e => {
    const b = e.target.closest('[data-p]'); if (!b) return;
    const id = b.dataset.id;
    switch (b.dataset.p) {
      case 'new': { const n = prompt('Name des Projekts:', 'Neues Projekt'); if (n) { openProject(newProject(n.trim())); closeModal(); } break; }
      case 'demo': openProject(demoProject()); closeModal(); break;
      case 'import': closeModal(); $('#file-input').click(); break;
      case 'open': { const p = Store.load(id); if (p) { openProject(p); closeModal(); } else toast('Projekt konnte nicht geladen werden'); break; }
      case 'dup': { const p = id === S.project.id ? deepCopy(S.project) : Store.load(id); if (p) { p.id = uid(); p.name += ' (Kopie)'; Store.save(p); Store.save(S.project); projectsDialog(); } break; }
      case 'del': {
        const e2 = list.find(x => x.id === id);
        if (!confirm(`„${e2?.name}“ endgültig löschen? Das lässt sich nicht rückgängig machen.`)) break;
        Store.remove(id);
        if (id === S.project.id) { const rest = Store.list(); openProject(rest.length ? Store.load(rest[0].id) : newProject()); }
        projectsDialog(); break;
      }
    }
  });
}

// ---------- Equipment-Liste ----------
function gearFor(list) {
  const groups = { Kamera: {}, Licht: {}, Lichtformer: {}, 'Stative & Halter': {}, 'Hintergrund & Set': {}, Darsteller: {} };
  const add = (g, k) => groups[g][k] = (groups[g][k] || 0) + 1;
  for (const i of list) {
    if (i.type === 'camera') add('Kamera', `Kamera (${SENSORS[i.sensor]?.name.split(' (')[0] || ''}) · ${i.focal} mm${i.move ? ' · mit Fahrt' : ''}`);
    if (i.type === 'light') {
      add('Licht', i.preset || 'Lampe');
      if (i.mod && i.mod !== 'ohne') add('Lichtformer', MODIFIERS[i.mod].name + (i.len ? ` ${i.len} cm` : ''));
      if (i.kind !== 'bulb') add('Stative & Halter', 'Lampenstativ');
    }
    if (i.type === 'grip') {
      const n = i.kind === 'reflektor' ? `Reflektor ${GRIP_SURFACES[i.surface]?.name || ''}` : i.kind === 'diffusion' ? 'Diffusionsrahmen' : 'Negativ / Fahne';
      add('Lichtformer', `${n} ${fmtLen(i.w)}`); add('Stative & Halter', 'C-Stand / Halter');
    }
    if (i.type === 'backdrop') { add('Hintergrund & Set', `Hintergrund ${fmtLen(i.w)}`); add('Stative & Halter', 'Hintergrundsystem (2 Stative + Querstange)'); }
    if (i.type === 'person') add('Darsteller', i.label || 'Darsteller');
  }
  return groups;
}
function gearMax(setups) {
  // Höchstbedarf: pro Teil die größte Anzahl in irgendeinem Aufbau
  const out = {};
  for (const s of setups) {
    const g = gearFor(s.items);
    for (const [grp, m] of Object.entries(g)) { out[grp] = out[grp] || {}; for (const [k, c] of Object.entries(m)) out[grp][k] = Math.max(out[grp][k] || 0, c); }
  }
  return out;
}
function gearText(groups, title) {
  let t = title + '\n';
  for (const [g, m] of Object.entries(groups)) { const e = Object.entries(m); if (!e.length) continue; t += `\n${g.toUpperCase()}\n` + e.map(([k, c]) => `${c}×  ${k}`).join('\n') + '\n'; }
  return t;
}
function gearHtml(groups) {
  const parts = Object.entries(groups).filter(([, m]) => Object.keys(m).length);
  if (!parts.length) return '<p class="empty-state">Noch nichts im Plan.</p>';
  return parts.map(([g, m]) => `<div class="gear-group"><h5>${esc(g)}</h5><table>${Object.entries(m).map(([k, c]) => `<tr><td>${c}×</td><td>${esc(k)}</td></tr>`).join('')}</table></div>`).join('');
}
function gearDialog(scope = 'setup') {
  const groups = scope === 'all' ? gearMax(S.project.setups) : gearFor(items());
  const title = scope === 'all' ? `${S.project.name} – alle Aufbauten (Höchstbedarf)` : `${S.project.name} – ${setup().name}`;
  const m = modal('Equipment-Liste', `
    ${F.seg('_scope', '', scope, [['setup', 'Dieser Aufbau'], ['all', 'Alle Aufbauten']])}
    ${scope === 'all' ? '<p class="note-small">„Alle Aufbauten“ zählt nicht doppelt: pro Teil die höchste Anzahl, die ein einzelner Aufbau braucht.</p>' : ''}
    ${gearHtml(groups)}
    <p class="note-small" style="margin-top:12px">Sobald dein Equipment eingetragen ist, zeigt die Liste auch „habe ich / muss ich leihen“.</p>`,
    `<button class="btn" data-close>Schließen</button><button class="btn primary" id="g-copy">Als Text kopieren</button>`);
  m.querySelectorAll('[data-seg="_scope"]').forEach(b => b.onclick = () => gearDialog(JSON.parse(b.dataset.v)));
  m.querySelector('#g-copy').onclick = async () => {
    try { await navigator.clipboard.writeText(gearText(groups, title)); toast('Equipment-Liste kopiert'); }
    catch (e) { toast('Kopieren nicht erlaubt – bitte markieren und kopieren'); }
  };
}

function helpDialog() {
  const k = [
    ['V / W / M', 'Auswählen / Wand / Messen'], ['Leertaste + ziehen', 'Ansicht verschieben (oder leere Fläche ziehen)'],
    ['Mausrad / Pinch', 'Zoomen'], ['0', 'Alles zeigen'], ['Entf / ⌫', 'Auswahl löschen'], ['⌘D', 'Duplizieren'],
    ['⌘Z / ⇧⌘Z', 'Rückgängig / Wiederholen'], ['Pfeiltasten', '1 cm verschieben (⇧ = 10 cm)'], ['R / ⇧R', 'um 15° drehen'],
    ['G / S', 'Raster / Einrasten'], ['L', 'Lichtkegel an/aus'], ['F', 'Falschfarben an/aus'], ['T', 'Technik-Angaben an/aus'],
    ['Esc', 'Werkzeug beenden / Auswahl aufheben'], ['⇧ beim Ziehen', 'gerade Linie · Drehen ohne Raster'],
  ];
  modal('Kürzel & Hilfe', `<table class="keys">${k.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>
    <p class="note-small" style="margin-top:12px"><b>Lichtwerte:</b> Lux und Blende sind Schätzungen aus der Lux-Angabe der Lampe (auf 1 m), dem Abstand (Abstandsgesetz), dem Abstrahlwinkel und Schatten durch Wände, Personen und Negative. Für echte Werte am Set: Belichtungsmesser oder Kamera.</p>`);
}

// ======================================================================
// Ansicht-Menü
// ======================================================================
const VIEW_TOGGLES = [['grid', 'Raster', 'G'], ['snap', 'Einrasten', 'S'], ['beams', 'Lichtkegel', 'L'], ['heat', 'Falschfarben', 'F'], ['specs', 'Technik-Angaben', 'T'], ['wallLen', 'Wandlängen', ''], ['kelvin', 'Echte Lichtfarbe statt Farbe je Lampe', '']];
function renderViewMenu() {
  $('#menu-view').innerHTML = VIEW_TOGGLES.map(([k, l, key]) => `<button data-toggle="${k}"><span>${l} ${key ? `<kbd>${key}</kbd>` : ''}</span><span class="check ${S.settings[k] ? 'on' : ''}"></span></button>`).join('');
}
function toggleSetting(k) {
  S.settings[k] = !S.settings[k];
  saveSettings(); renderViewMenu(); renderLegend();
  if (k === 'heat') S.dirtyHeat = true;
  toast(`${VIEW_TOGGLES.find(v => v[0] === k)[1]}: ${S.settings[k] ? 'an' : 'aus'}`);
  requestDraw();
}
function renderLegend() {
  const lg = $('#legend');
  if (!S.settings.heat) { lg.classList.add('hidden'); return; }
  const cam = mainCamera(items());
  const scale = cam ? FALSE_REL : FALSE_ABS;
  lg.innerHTML = `<h5>${cam ? `Falschfarben · zu f/${String(cam.fstop).replace('.', ',')}` : 'Falschfarben · Lux'}</h5>` +
    scale.slice().reverse().map(b => `<div class="row"><span class="sw" style="background:rgb(${b.c.join(',')})"></span>${b.t}</div>`).join('') +
    `<div class="row" style="color:var(--ink-3);margin-top:4px">${cam ? 'Bezogen auf die Kamera-Einstellung' : 'Ohne Kamera: reine Lux-Werte'}</div>`;
  lg.classList.remove('hidden');
}

// ======================================================================
// Export
// ======================================================================
function download(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const fileSafe = s => String(s).replace(/[^\wäöüÄÖÜß\- ]+/g, '').trim().replace(/\s+/g, '_') || 'setplan';
const today = () => new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });

function exportPng() {
  const img = renderToImage(setup(), 2400, 1600, true);
  const head = 90;
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height + head;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#faf8f3'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.drawImage(img, 0, head);
  const font = getComputedStyle(document.body).fontFamily;
  ctx.fillStyle = '#1f1e1b'; ctx.font = '700 34px ' + font; ctx.textBaseline = 'middle';
  ctx.fillText(`${S.project.name} – ${setup().name}`, 40, head / 2);
  ctx.font = '22px ' + font; ctx.fillStyle = '#5e5a52'; ctx.textAlign = 'right';
  ctx.fillText(today(), cv.width - 40, head / 2);
  ctx.fillStyle = '#1f6266'; ctx.fillRect(40, head - 4, cv.width - 80, 3);
  cv.toBlob(b => { download(`${fileSafe(S.project.name)}_${fileSafe(setup().name)}.png`, b); toast('Bild gespeichert (Downloads)'); }, 'image/png');
}

function exportPdf(all) {
  const setups = all ? S.project.setups : [setup()];
  const area = $('#print-area');
  area.innerHTML = setups.map(s => {
    const img = renderToImage(s, 2400, 1600, true).toDataURL('image/png');
    const gear = gearFor(s.items);
    const cam = mainCamera(s.items);
    const occ = buildOccluders(s.items), refl = reflectorSources(s.items, occ);
    const meters = s.items.filter(i => i.type === 'meter').map(m => {
      const e = luxAt(m.x, m.y, s.items, occ, refl, false);
      return `<tr><td>⊕</td><td>${esc(m.label)}: ${fmtNum(e)} lx${cam ? ' · ' + fmtFstop(fstopFor(e, cam)) : ''}</td></tr>`;
    }).join('');
    const lights = s.items.filter(i => i.type === 'light').map(l => `<tr><td>◗</td><td><b>${esc(l.label)}</b><br>${esc(l.preset || '')}${l.mod !== 'ohne' ? ' · ' + MODIFIERS[l.mod].name : ''} · ${l.rgb ? 'RGB' : l.cct + ' K'} · ${l.on ? l.intensity + ' %' : 'aus'}</td></tr>`).join('');
    const gearRows = Object.entries(gear).filter(([, m]) => Object.keys(m).length).map(([g, m]) => `<h4>${esc(g)}</h4><table>${Object.entries(m).map(([k, c]) => `<tr><td>${c}×</td><td>${esc(k)}</td></tr>`).join('')}</table>`).join('');
    return `<section class="print-page">
      <div class="print-head"><h1>${esc(S.project.name)} – ${esc(s.name)}</h1><span>Lichtplan · ${today()}</span></div>
      <div class="print-body"><img src="${img}" alt="">
        <div class="print-side">
          ${cam ? `<h4>Kamera</h4><p>${esc(cam.label)}: ${cam.focal} mm · ${cam.orient === 'hoch' ? 'Hochformat 9:16' : 'Querformat 16:9'} · ISO ${cam.iso} · ${cam.fps} B/s · ${cam.shutter}° · f/${String(cam.fstop).replace('.', ',')}${cam.nd ? ' · ND ' + cam.nd : ''}</p>` : ''}
          ${lights ? `<h4>Lampen</h4><table>${lights}</table>` : ''}
          ${meters ? `<h4>Messpunkte (Schätzung)</h4><table>${meters}</table>` : ''}
          ${gearRows}
          ${s.notes ? `<h4>Notizen</h4><p>${esc(s.notes)}</p>` : ''}
        </div></div></section>`;
  }).join('');
  // Bilder laden lassen, dann Druckdialog (dort „Als PDF sichern“)
  setTimeout(() => window.print(), 250);
}

function exportJson() {
  const blob = new Blob([JSON.stringify(S.project, null, 1)], { type: 'application/json' });
  download(`${fileSafe(S.project.name)}.setplan`, blob);
  toast('Projektdatei gespeichert (Downloads)');
}
function importFile(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const p = JSON.parse(r.result);
      if (!p || !Array.isArray(p.setups) || !p.setups.length) throw new Error('kein Setplan-Projekt');
      p.setups.forEach(s => { if (!Array.isArray(s.items)) throw new Error('beschädigt'); s.notes = s.notes || ''; });
      if (Store.list().some(e => e.id === p.id)) { p.id = uid(); p.name += ' (importiert)'; }
      p.active = clamp(p.active | 0, 0, p.setups.length - 1);
      openProject(p); toast('Projekt geöffnet');
    } catch (e) { toast('Datei lässt sich nicht öffnen: ' + e.message); }
  };
  r.readAsText(file);
}

// ======================================================================
// Gesamt-Aktualisierung & Start
// ======================================================================
function refresh() {
  $('#project-name').value = S.project.name;
  renderSetupTabs();
  renderInspector();
  renderLegend();
  $('#btn-undo').disabled = !S.undo.length;
  $('#btn-redo').disabled = !S.redo.length;
  $('#st-count').textContent = `${items().length} Elemente`;
  requestDraw();
}

window.onCommit = () => {
  $('#btn-undo').disabled = !S.undo.length;
  $('#btn-redo').disabled = !S.redo.length;
  $('#st-count').textContent = `${items().length} Elemente`;
  renderLegend();
};

function applyTheme() {
  document.documentElement.dataset.theme = S.settings.theme;
  readCss(); requestDraw();
}

function drawers(left, right) { document.body.classList.toggle('show-left', !!left); document.body.classList.toggle('show-right', !!right); }
function closeMenus() { $$('.menu').forEach(m => m.classList.remove('open')); }

function bindUi() {
  const cv = $('#plan');
  cv.addEventListener('pointerdown', onPointerDown);
  cv.addEventListener('pointermove', onPointerMove);
  cv.addEventListener('pointerup', onPointerUp);
  cv.addEventListener('pointercancel', onPointerUp);
  cv.addEventListener('wheel', onWheel, { passive: false });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('dblclick', () => { if (S.tool === 'wall' && !TOUCH) finishWall(); });
  $('#wall-done').addEventListener('click', e => { e.stopPropagation(); finishWall(); });
  // Handy: Werkzeugleiste immer sichtbar oben im Plan
  $('#mtools').addEventListener('click', e => {
    const b = e.target.closest('[data-mt]'); if (!b) return;
    const m = b.dataset.mt, L = document.body.classList.contains('show-left'), Rt = document.body.classList.contains('show-right');
    if (m === 'select' || m === 'wall') { setTool(m); drawers(false, false); }
    if (m === 'add') { setTool('select'); drawers(!L, false); }
    if (m === 'room') { drawers(false, false); roomDialog(); }
    if (m === 'props') drawers(false, !Rt);
  });
  cv.addEventListener('dragover', e => e.preventDefault());
  cv.addEventListener('drop', e => {
    e.preventDefault();
    const [sec, i] = (e.dataTransfer.getData('text/plain') || '').split('|');
    const p = palItem(sec, +i); if (!p) return;
    const [sx, sy] = evPos(e); const [wx, wy] = s2w(sx, sy);
    addItemAt(p.make(), wx, wy, p);
  });

  $('#palette').addEventListener('click', e => {
    const h = e.target.closest('.pal-section h4');
    if (h) {
      const id = h.parentElement.dataset.sec;
      const shut = S.settings.paletteShut;
      const i = shut.indexOf(id); i >= 0 ? shut.splice(i, 1) : shut.push(id);
      h.parentElement.classList.toggle('shut'); saveSettings(); return;
    }
    const b = e.target.closest('.pal-item');
    if (b) {
      const p = palItem(b.dataset.sec, +b.dataset.i); if (!p) return;
      // leicht versetzt, falls dort schon etwas steht
      let [wx, wy] = [S.view.cx, S.view.cy];
      while (items().some(i => i.x != null && dist(i.x, i.y, wx, wy) < 20)) { wx += 30; wy += 20; }
      addItemAt(p.make(), wx, wy, p);
      document.body.classList.remove('show-left');
      return;
    }
    const t = e.target.closest('.tool');
    if (t) { setTool(t.dataset.tool); drawers(false, false); }
  });
  // Finger: Element aus der Liste ziehen und im Plan loslassen (Tippen setzt es weiterhin in die Mitte)
  const PD = { b: null, id: null, x0: 0, y0: 0, t0: 0, on: false, ghost: null, used: false, timer: 0 };
  const pdEnd = () => { clearTimeout(PD.timer); if (PD.ghost) PD.ghost.remove(); PD.ghost = null; PD.on = false; PD.b = null; document.body.classList.remove('pal-dragging'); };
  const pdStart = () => {
    PD.on = true; PD.used = true;
    const g = document.createElement('div'); g.className = 'pal-ghost'; g.innerHTML = PD.b.querySelector('i').innerHTML + `<span>${esc(PD.b.querySelector('span').childNodes[0].textContent)}</span>`;
    document.body.appendChild(g); PD.ghost = g;
    document.body.classList.add('pal-dragging'); document.body.classList.remove('show-left');
    if (navigator.vibrate) navigator.vibrate(12);
  };
  $('#palette').addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    const b = e.target.closest('.pal-item'); if (!b) return;
    pdEnd(); PD.b = b; PD.id = e.pointerId; PD.x0 = e.clientX; PD.y0 = e.clientY; PD.used = false;
    try { b.setPointerCapture(e.pointerId); } catch (err) { }
    PD.timer = setTimeout(() => { if (PD.b && !PD.on) { pdStart(); PD.ghost.style.transform = `translate(${PD.x0}px, ${PD.y0}px)`; } }, 320);
  });
  $('#palette').addEventListener('pointermove', e => {
    if (!PD.b || e.pointerId !== PD.id) return;
    const dx = e.clientX - PD.x0, dy = e.clientY - PD.y0;
    if (!PD.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { pdEnd(); return; } // Liste scrollen
      if (Math.abs(dx) > 12) pdStart(); else return;
    }
    PD.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  });
  const pdUp = e => {
    if (!PD.b || e.pointerId !== PD.id) return;
    if (PD.on) {
      const r = R.canvas.getBoundingClientRect();
      if (e.type === 'pointerup' && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
        const p = palItem(PD.b.dataset.sec, +PD.b.dataset.i);
        if (p) { const [wx, wy] = s2w(e.clientX - r.left, e.clientY - r.top); addItemAt(p.make(), wx, wy, p); }
      }
    }
    pdEnd();
  };
  $('#palette').addEventListener('pointerup', pdUp);
  $('#palette').addEventListener('pointercancel', pdUp);
  $('#palette').addEventListener('touchmove', e => { if (PD.on || PD.b) { if (PD.on) e.preventDefault(); } }, { passive: false });
  // nach einem Zieh-Vorgang den folgenden Klick nicht auch noch werten
  $('#palette').addEventListener('click', e => { if (PD.used && e.target.closest('.pal-item')) { e.stopImmediatePropagation(); e.preventDefault(); PD.used = false; } }, true);
  $('#palette').addEventListener('dragstart', e => {
    const b = e.target.closest('.pal-item'); if (!b) return;
    e.dataTransfer.setData('text/plain', b.dataset.sec + '|' + b.dataset.i);
    e.dataTransfer.effectAllowed = 'copy';
  });
  $('#btn-room').onclick = roomDialog;

  $('#project-name').addEventListener('change', e => { change(() => { S.project.name = e.target.value.trim() || 'Projekt'; }); refresh(); });
  $('#btn-undo').onclick = () => { doUndo(); refresh(); };
  $('#btn-redo').onclick = () => { doRedo(); refresh(); };
  $('#btn-zoom-in').onclick = () => setZoom(S.view.zoom * 1.25);
  $('#btn-zoom-out').onclick = () => setZoom(S.view.zoom / 1.25);
  $('#btn-fit').onclick = fitView;
  $('#btn-theme').onclick = () => { S.settings.theme = S.settings.theme === 'dunkel' ? 'hell' : 'dunkel'; saveSettings(); applyTheme(); };
  $('#btn-help').onclick = helpDialog;
  $('#btn-gear').onclick = () => gearDialog('setup');
  $('#btn-projects').onclick = projectsDialog;

  $('#btn-view').onclick = e => { e.stopPropagation(); const m = $('#menu-view'); const o = m.classList.contains('open'); closeMenus(); if (!o) m.classList.add('open'); };
  $('#btn-export').onclick = e => { e.stopPropagation(); const m = $('#menu-export'); const o = m.classList.contains('open'); closeMenus(); if (!o) m.classList.add('open'); };
  $('#menu-view').addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('[data-toggle]'); if (b) toggleSetting(b.dataset.toggle); });
  $('#menu-export').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    closeMenus();
    ({ png: exportPng, pdf: () => exportPdf(false), 'pdf-all': () => exportPdf(true), json: exportJson, import: () => $('#file-input').click() })[b.dataset.act]();
  });
  document.addEventListener('click', closeMenus);
  $('#file-input').addEventListener('change', e => { const f = e.target.files[0]; if (f) importFile(f); e.target.value = ''; });

  $('#setup-tabs').addEventListener('click', e => {
    const del = e.target.closest('[data-del]');
    if (del) {
      e.stopPropagation();
      const i = +del.dataset.del;
      if (!confirm(`„${S.project.setups[i].name}“ löschen? (Rückgängig mit ⌘Z möglich)`)) return;
      change(() => { S.project.setups.splice(i, 1); S.project.active = clamp(S.project.active >= i ? S.project.active - 1 : S.project.active, 0, S.project.setups.length - 1); });
      S.selId = null; refresh(); return;
    }
    const t = e.target.closest('.setup-tab'); if (t) switchSetup(+t.dataset.i);
  });
  $('#setup-tabs').addEventListener('dblclick', e => {
    const t = e.target.closest('.setup-tab'); if (!t) return;
    const s = S.project.setups[+t.dataset.i];
    const n = prompt('Name des Aufbaus:', s.name);
    if (n && n.trim()) { change(() => { s.name = n.trim(); }); refresh(); }
  });
  $('#btn-add-setup').onclick = () => addSetup(false);
  $('#btn-dup-setup').onclick = () => addSetup(true);

  $('#tg-left').onclick = () => { document.body.classList.toggle('show-left'); document.body.classList.remove('show-right'); };
  $('#tg-right').onclick = () => { document.body.classList.toggle('show-right'); document.body.classList.remove('show-left'); };

  bindInspector();

  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', e => { if (e.code === 'Space') { ptr.space = false; R.canvas.style.cursor = S.tool === 'select' ? 'default' : 'crosshair'; } });
  new ResizeObserver(() => { resizeCanvas(); requestDraw(); }).observe($('#stage'));
  window.addEventListener('beforeunload', () => { if (S.project && !EMBED) Store.save(S.project); });
}

function onKey(e) {
  const tag = (e.target.tagName || '').toUpperCase();
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) { if (e.key === 'Escape') e.target.blur(); return; }
  if ($('#modal-root').innerHTML) { if (e.key === 'Escape') closeModal(); return; }
  const mod = e.metaKey || e.ctrlKey;
  const k = e.key.toLowerCase();
  if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); refresh(); return; }
  if (mod && k === 'y') { e.preventDefault(); doRedo(); refresh(); return; }
  if (mod && k === 'd') { e.preventDefault(); duplicateSelected(); return; }
  if (mod && k === 's') { e.preventDefault(); Store.save(S.project); toast('Gespeichert'); return; }
  if (mod) return;
  if (e.code === 'Space') { ptr.space = true; R.canvas.style.cursor = 'grab'; e.preventDefault(); return; }
  switch (e.key) {
    case 'Escape':
      if (S.tool === 'wall' && R.temp) { finishWall(); }
      else if (S.tool !== 'select') setTool('select');
      else if (S.selId) { S.selId = null; refresh(); }
      closeMenus(); return;
    case 'Enter':
      if (S.tool === 'wall') finishWall();
      if (S.tool === 'measure') keepMeasure();
      return;
    case 'Delete': case 'Backspace': e.preventDefault(); deleteSelected(); return;
    case 'ArrowLeft': e.preventDefault(); nudge(e.shiftKey ? -10 : -1, 0); return;
    case 'ArrowRight': e.preventDefault(); nudge(e.shiftKey ? 10 : 1, 0); return;
    case 'ArrowUp': e.preventDefault(); nudge(0, e.shiftKey ? -10 : -1); return;
    case 'ArrowDown': e.preventDefault(); nudge(0, e.shiftKey ? 10 : 1); return;
    case '?': helpDialog(); return;
    case '0': fitView(); return;
    case '+': case '=': setZoom(S.view.zoom * 1.25); return;
    case '-': setZoom(S.view.zoom / 1.25); return;
  }
  switch (k) {
    case 'v': setTool('select'); break;
    case 'w': setTool('wall'); break;
    case 'm': setTool('measure'); break;
    case 'r': rotateSel(e.shiftKey ? -15 : 15); break;
    case 'g': toggleSetting('grid'); break;
    case 's': toggleSetting('snap'); break;
    case 'l': toggleSetting('beams'); break;
    case 'f': toggleSetting('heat'); break;
    case 't': toggleSetting('specs'); break;
  }
}

function startEmbedded() {
  document.body.classList.add('embed');
  ['#btn-projects', '#btn-theme', '.brand'].forEach(s => { const el = $(s); if (el) el.style.display = 'none'; });
  $$('#menu-export [data-act="json"], #menu-export [data-act="import"], #menu-export hr').forEach(el => { el.style.display = 'none'; });
  $('#project-name').readOnly = true;
  initRender($('#plan'));
  S.project = newProject('Setplan');
  buildPalette(); renderViewMenu(); bindUi(); setTool('select'); refresh();
  const myPresets = S.presets.slice();
  window.addEventListener('message', e => {
    if (e.source !== window.parent || !e.data) return;
    if (e.data.type === 'sp-load') {
      S.settings.theme = e.data.theme || 'hell'; applyTheme();
      S.project = e.data.project && Array.isArray(e.data.project.setups) ? e.data.project : newProject(e.data.name || 'Setplan');
      S.project.name = e.data.name || S.project.name;
      S.presets = [...(e.data.presets || []), ...myPresets];
      S.undo = []; S.redo = []; S.selId = null; S.dirtyHeat = true;
      buildPalette(); refresh();
      requestAnimationFrame(() => { resizeCanvas(); fitView(); });
    }
    if (e.data.type === 'sp-theme') { S.settings.theme = e.data.theme; applyTheme(); }
  });
  window.parent.postMessage({ type: 'sp-ready' }, '*');
}

function start() {
  if (EMBED) { startEmbedded(); return; }
  applyTheme();
  initRender($('#plan'));
  let p = null;
  const cur = Store.currentId();
  if (cur) p = Store.load(cur);
  if (!p) { const l = Store.list(); if (l.length) p = Store.load(l[0].id); }
  if (!p) { p = demoProject(); Store.save(p); }
  S.project = p;
  buildPalette();
  renderViewMenu();
  bindUi();
  setTool('select');
  refresh();
  requestAnimationFrame(() => { resizeCanvas(); fitView(); });
}
document.addEventListener('DOMContentLoaded', start);
