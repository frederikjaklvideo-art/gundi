/* Setplan – Datenmodell, Katalog, Speicher, Rückgängig.
   Alle Längen intern in Zentimetern, Winkel in Grad (0° = nach rechts, im Uhrzeigersinn). */
'use strict';

// ---------- Hilfsfunktionen ----------
const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
const normAng = a => ((a % 360) + 360) % 360;
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const deepCopy = o => JSON.parse(JSON.stringify(o));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function fmtLen(cm) {
  const a = Math.abs(cm);
  if (a < 100) return Math.round(cm) + ' cm';
  return (cm / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' m';
}
function fmtNum(v, d = 0) { return Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }); }

// Abstand Punkt–Strecke
function distToSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - x1) * dx + (py - y1) * dy) / l2 : 0;
  t = clamp(t, 0, 1);
  return { d: dist(px, py, x1 + t * dx, y1 + t * dy), t, x: x1 + t * dx, y: y1 + t * dy };
}

// Farbtemperatur → RGB (Näherung nach Tanner Helland)
function cctToRgb(k) {
  const t = clamp(k, 1000, 12000) / 100;
  let r, g, b;
  if (t <= 66) { r = 255; g = 99.4708 * Math.log(t) - 161.1196; }
  else { r = 329.699 * Math.pow(t - 60, -0.1332); g = 288.122 * Math.pow(t - 60, -0.0755); }
  if (t >= 66) b = 255; else if (t <= 19) b = 0; else b = 138.518 * Math.log(t - 10) - 305.045;
  return [clamp(r, 0, 255) | 0, clamp(g, 0, 255) | 0, clamp(b, 0, 255) | 0];
}
function hexToRgb(h) {
  const m = /^#?([0-9a-f]{6})$/i.exec(h || '');
  if (!m) return [255, 255, 255];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function lightRgb(it) { return it.rgb ? hexToRgb(it.color) : cctToRgb(it.cct); }
// Jede Lampe ihre eigene Farbe, damit man sieht, wo welches Licht hinfällt und wo sie sich mischen
const LAMP_COLORS = [[255, 122, 0], [0, 132, 255], [0, 176, 80], [230, 40, 150], [235, 190, 0], [0, 185, 200], [140, 80, 255], [235, 60, 50]];
function lampColor(L, list) {
  if (S.settings.kelvin) return null;
  const lamps = (list || []).filter(i => i.type === 'light');
  const i = Math.max(0, lamps.findIndex(x => x.id === L.id));
  return LAMP_COLORS[i % LAMP_COLORS.length];
}

// ---------- Kamera ----------
// Sensorbreite in mm. A6700: APS-C 23,3 mm; 4K 120p schneidet ca. 1,58× zu.
const SENSORS = {
  apsc: { name: 'APS-C (A6700, 4K bis 60p)', w: 23.3 },
  apsc120: { name: 'APS-C 4K 120p (Crop 1,58×)', w: 23.3 / 1.58 },
  ff: { name: 'Vollformat', w: 36 },
};
// Videobild 16:9 → sichtbare Breite/Höhe auf dem Sensor
function frameDims(cam) {
  const sw = (SENSORS[cam.sensor] || SENSORS.apsc).w;
  const sh = sw * 9 / 16;
  return cam.orient === 'hoch' ? { w: sh, h: sw } : { w: sw, h: sh };
}
function camFov(cam) { return 2 * Math.atan(frameDims(cam).w / (2 * cam.focal)) / DEG; }
function shotSize(heightCm) {
  // Grobe Einstellungsgröße aus der sichtbaren Bildhöhe am Darsteller
  if (heightCm > 260) return 'Totale';
  if (heightCm > 170) return 'Halbtotale';
  if (heightCm > 120) return 'Amerikanisch';
  if (heightCm > 80) return 'Halbnah';
  if (heightCm > 45) return 'Nah';
  if (heightCm > 22) return 'Groß';
  return 'Detail';
}

// ---------- Lichtformer ----------
// f = Faktor auf die Helligkeit gegenüber dem Standard-Reflektor, spread = typischer Abstrahlwinkel
const MODIFIERS = {
  ohne: { name: 'Ohne / Standard', f: 1, spread: 55 },
  softbox: { name: 'Softbox', f: 0.3, spread: 100 },
  octa: { name: 'Octabox', f: 0.25, spread: 110 },
  laterne: { name: 'Laterne', f: 0.15, spread: 300 },
  schirm: { name: 'Schirm', f: 0.35, spread: 120 },
  wabe: { name: 'Softbox + Wabe', f: 0.22, spread: 45 },
  fresnel: { name: 'Fresnel', f: 1.6, spread: 30 },
  spot: { name: 'Spotvorsatz', f: 2.2, spread: 26 },
};

// ---------- Katalog (Beispielwerte – werden durch das eigene Equipment ersetzt) ----------
// lux = Beleuchtungsstärke auf 1 m Abstand bei 100 %, Schätzung
const LIGHT_PRESETS = [
  { preset: 'COB-Spot 60 W', kind: 'spot', mod: 'ohne', spread: 55, lux: 5000, cct: 5600, len: 0 },
  { preset: 'COB 300 W + Softbox', kind: 'softbox', mod: 'softbox', spread: 100, lux: 3000, cct: 5600, len: 90 },
  { preset: 'COB + Laterne', kind: 'lantern', mod: 'laterne', spread: 300, lux: 700, cct: 5600, len: 65 },
  { preset: 'LED-Panel', kind: 'panel', mod: 'ohne', spread: 60, lux: 1500, cct: 5600, len: 30 },
  { preset: 'Lichtstab 120 cm', kind: 'tube', mod: 'ohne', spread: 120, lux: 400, cct: 5600, len: 120 },
  { preset: 'Ringlicht', kind: 'ring', mod: 'ohne', spread: 90, lux: 800, cct: 5600, len: 45 },
  { preset: 'Glühbirne (Praktikabel)', kind: 'bulb', mod: 'ohne', spread: 360, lux: 65, cct: 2700, len: 0 },
];

const GRIP_SURFACES = {
  weiss: { name: 'Weiß', refl: 0.7, color: '#f4f2ec' },
  silber: { name: 'Silber', refl: 0.85, color: '#c9ced2' },
  gold: { name: 'Gold', refl: 0.75, color: '#d9b25a' },
  schwarz: { name: 'Schwarz (Negativ)', refl: 0, color: '#1b1b1b' },
};

const FURNITURE = {
  tisch: { name: 'Tisch', w: 160, d: 90 },
  stuhl: { name: 'Stuhl', w: 45, d: 50 },
  sofa: { name: 'Sofa', w: 210, d: 90 },
  sessel: { name: 'Sessel', w: 85, d: 85 },
  bett: { name: 'Bett', w: 160, d: 200 },
  schrank: { name: 'Schrank', w: 120, d: 60 },
  regal: { name: 'Regal', w: 90, d: 35 },
  kueche: { name: 'Küchenzeile', w: 240, d: 60 },
  theke: { name: 'Theke / Tresen', w: 200, d: 60 },
  teppich: { name: 'Teppich', w: 200, d: 140 },
  pflanze: { name: 'Pflanze', w: 50, d: 50, round: true },
  rund: { name: 'Runder Tisch', w: 90, d: 90, round: true },
  auto: { name: 'Auto', w: 450, d: 180 },
  kasten: { name: 'Kiste / Podest', w: 100, d: 100 },
};

// ---------- Neue Elemente ----------
function makeItem(type, opt = {}) {
  const base = { id: uid(), type, x: 0, y: 0, angle: 0, label: '' };
  let it;
  switch (type) {
    case 'light': {
      const p = opt.presetData || LIGHT_PRESETS[0];
      it = { ...base, kind: p.kind, mod: p.mod, spread: p.spread, lux: p.lux, cct: p.cct, len: p.len, preset: p.preset,
        intensity: 80, rgb: false, color: '#ff4d6d', on: true, label: p.preset, showBeam: true, z: 300 };
      break;
    }
    case 'camera':
      it = { ...base, angle: 270, focal: 35, sensor: 'apsc', orient: 'quer', iso: 800, shutter: 180, fps: 25, nd: 0, fstop: 2.8,
        showFov: true, fovLen: 450, label: 'A-Kamera', move: null };
      break;
    case 'person':
      it = { ...base, angle: 90, color: '#7c6fd6', label: 'Darsteller', shadow: true, move: null };
      break;
    case 'grip':
      it = { ...base, kind: opt.kind || 'reflektor', w: opt.w || 100, surface: opt.kind === 'negativ' ? 'schwarz' : 'weiss',
        label: { reflektor: 'Reflektor', diffusion: 'Diffusion', negativ: 'Negativ' }[opt.kind || 'reflektor'] };
      if (it.kind === 'diffusion') it.strength = 1; // Blendenstufen Verlust
      break;
    case 'furniture': {
      const f = FURNITURE[opt.kind] || FURNITURE.tisch;
      it = { ...base, kind: opt.kind || 'tisch', w: f.w, d: f.d, round: !!f.round, label: f.name };
      break;
    }
    case 'backdrop':
      it = { ...base, w: 272, color: '#e8e4da', label: 'Hintergrund' };
      break;
    case 'door':
      it = { ...base, w: 90, swing: 90, flip: false, label: 'Tür' };
      break;
    case 'window':
      it = { ...base, w: 120, label: 'Fenster' };
      break;
    case 'meter':
      it = { ...base, label: 'Messpunkt' };
      break;
    case 'note':
      it = { ...base, text: 'Notiz', color: '#c07a1f', size: 13 };
      break;
    case 'wall':
      it = { id: uid(), type: 'wall', x1: 0, y1: 0, x2: 100, y2: 0, t: opt.t || 12, h: opt.h || 0, kulisse: !!opt.kulisse };
      break;
    case 'dim':
      it = { id: uid(), type: 'dim', x1: 0, y1: 0, x2: 100, y2: 0 };
      break;
    default:
      it = base;
  }
  return Object.assign(it, opt.props || {});
}

const TYPE_NAMES = {
  light: 'Licht', camera: 'Kamera', person: 'Darsteller', grip: 'Lichtformer', furniture: 'Möbel', backdrop: 'Hintergrund',
  door: 'Tür', window: 'Fenster', meter: 'Messpunkt', note: 'Notiz', wall: 'Wand', dim: 'Maßlinie',
};

// ---------- Projekt ----------
function newSetup(name, items = []) { return { id: uid(), name, notes: '', items }; }

function newProject(name = 'Neues Projekt') {
  return { v: 1, id: uid(), name, created: Date.now(), updated: Date.now(), active: 0, setups: [newSetup('Aufbau A')] };
}

function demoProject() {
  const p = newProject('Beispiel: Interview');
  const items = [];
  // Raum innen 5,00 × 4,00 m
  const W = 512, D = 412; // Wandmitte → innen 5,00 × 4,00 m
  [[0, 0, W, 0], [W, 0, W, D], [W, D, 0, D], [0, D, 0, 0]].forEach(([x1, y1, x2, y2]) => items.push(Object.assign(makeItem('wall'), { x1, y1, x2, y2 })));
  items.push(Object.assign(makeItem('window'), { x: 150, y: 0, angle: 0, w: 140 }));
  items.push(Object.assign(makeItem('door'), { x: 420, y: D, angle: 180, w: 90 }));
  items.push(Object.assign(makeItem('person'), { x: 250, y: 170, angle: 90, label: 'Gast' }));
  items.push(Object.assign(makeItem('furniture', { kind: 'stuhl' }), { x: 250, y: 165 }));
  items.push(Object.assign(makeItem('camera'), { x: 250, y: 330, angle: 270, focal: 50, iso: 400, fstop: 5.6, label: 'A-Kamera' }));
  items.push(Object.assign(makeItem('light', { presetData: LIGHT_PRESETS[1] }), { x: 120, y: 260, angle: 320, label: 'Führungslicht' }));
  items.push(Object.assign(makeItem('light', { presetData: LIGHT_PRESETS[0] }), { x: 400, y: 60, angle: 145, intensity: 40, cct: 3200, label: 'Spitzlicht' }));
  items.push(Object.assign(makeItem('grip', { kind: 'reflektor' }), { x: 360, y: 230, angle: 210, w: 80 }));
  items.push(Object.assign(makeItem('light', { presetData: LIGHT_PRESETS[6] }), { x: 80, y: 80, label: 'Stehlampe' }));
  items.push(Object.assign(makeItem('meter'), { x: 250, y: 185, label: 'Gesicht' }));
  items.push(Object.assign(makeItem('note'), { x: 560, y: 120, text: 'Fenster mit Molton abhängen' }));
  p.setups[0].items = items;
  p.setups[0].notes = 'Beispielaufbau – kann gelöscht werden.';
  return p;
}

// ---------- Speicher (Browser) ----------
const LS = {
  index: 'setplan.index', proj: id => 'setplan.p.' + id, current: 'setplan.current', settings: 'setplan.settings',
  presets: 'setplan.presets',
};
function lsGet(k, fallback = null) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { } }

const Store = {
  list() { return lsGet(LS.index, []); },
  save(p) {
    p.updated = Date.now();
    const ok = lsSet(LS.proj(p.id), p);
    const list = this.list().filter(e => e.id !== p.id);
    list.unshift({ id: p.id, name: p.name, updated: p.updated, setups: p.setups.length });
    lsSet(LS.index, list);
    lsSet(LS.current, p.id);
    return ok;
  },
  load(id) { return lsGet(LS.proj(id)); },
  remove(id) { lsDel(LS.proj(id)); lsSet(LS.index, this.list().filter(e => e.id !== id)); },
  currentId() { return lsGet(LS.current); },
};

// ---------- Zustand ----------
const S = {
  project: null,
  settings: Object.assign({ grid: true, snap: true, beams: true, specs: true, heat: false, wallLen: true, kelvin: false, theme: 'hell', paletteShut: [] }, lsGet(LS.settings, {})),
  presets: lsGet(LS.presets, []), // „Mein Equipment“
  view: { cx: 250, cy: 200, zoom: 1.4 }, // zoom = Pixel pro cm
  selId: null,
  tool: 'select',
  undo: [], redo: [],
  dirtyHeat: true,
};
function setup() { return S.project.setups[S.project.active]; }
function items() { return setup().items; }
function byId(id) { return items().find(i => i.id === id); }
function selected() { return S.selId ? byId(S.selId) : null; }
function saveSettings() { lsSet(LS.settings, S.settings); }
function savePresets() { lsSet(LS.presets, S.presets); }

// Rückgängig: vor jeder Änderung Momentaufnahme ablegen
let _lastSnap = null;
function snapshot() { return JSON.stringify(S.project); }
function beginChange() { _lastSnap = snapshot(); }
function commit() {
  const now = snapshot();
  const before = _lastSnap;
  _lastSnap = null;
  if (before && before !== now) {
    S.undo.push(before);
    if (S.undo.length > 150) S.undo.shift();
    S.redo = [];
  }
  S.dirtyHeat = true;
  scheduleSave();
  if (window.onCommit) window.onCommit();
}
// Für Änderungen in einem Schritt
function change(fn) { beginChange(); fn(); commit(); }

// Eingebettet in Gundi: Speichern übernimmt die App (Nachricht an das Elternfenster)
const EMBED = new URLSearchParams(location.search).has('embed') && window.parent !== window;
let _saveT = null;
function scheduleSave() {
  clearTimeout(_saveT);
  if (EMBED) { _saveT = setTimeout(() => { _saveT = null; window.parent.postMessage({ type: 'sp-save', project: JSON.parse(JSON.stringify(S.project)) }, '*'); }, 250); return; }
  _saveT = setTimeout(() => { if (!Store.save(S.project) && window.toast) toast('Speichern im Browser fehlgeschlagen – bitte Projektdatei sichern'); }, 300);
}
function flushSave() {
  if (!EMBED || !_saveT) return;
  clearTimeout(_saveT); _saveT = null;
  try { window.parent.postMessage({ type: 'sp-save', project: JSON.parse(JSON.stringify(S.project)) }, '*'); } catch (e) { }
}
addEventListener('pagehide', flushSave);
document.addEventListener('visibilitychange', () => { if (document.hidden) flushSave(); });
function doUndo() {
  if (!S.undo.length) return;
  S.redo.push(snapshot());
  S.project = JSON.parse(S.undo.pop());
  S.dirtyHeat = true; scheduleSave();
  if (S.selId && !byId(S.selId)) S.selId = null;
}
function doRedo() {
  if (!S.redo.length) return;
  S.undo.push(snapshot());
  S.project = JSON.parse(S.redo.pop());
  S.dirtyHeat = true; scheduleSave();
  if (S.selId && !byId(S.selId)) S.selId = null;
}
