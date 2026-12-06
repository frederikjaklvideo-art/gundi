/* Setplan – Lichtberechnung: Hindernisse, Lichtkegel mit Schatten, Lux, Blende, Falschfarben.
   Alles Näherungen für die Planung – kein Ersatz für einen echten Belichtungsmesser. */
'use strict';

const INCIDENT_C = 250;           // Kalibrierkonstante Lichtmesser (Lux·s)
const PERSON_R = 24;              // Schulterbreite/2 in cm für Schattenwurf
const FACE_OFF = { spot: 14, softbox: 22, panel: 4, tube: 3, ring: 0, bulb: 0, lantern: 0 };

// ---------- Geometrie eines Lichts ----------
function lightGeom(L) {
  const a = L.angle * DEG, dx = Math.cos(a), dy = Math.sin(a);
  const fo = FACE_OFF[L.kind] ?? 0;
  const fx = L.x + dx * fo, fy = L.y + dy * fo;
  const omni = L.spread >= 180;
  const vOff = (!omni && L.len > 0) ? (L.len / 2) / Math.tan((L.spread / 2) * DEG) : 0;
  return { dx, dy, fx, fy, vx: fx - dx * vOff, vy: fy - dy * vOff, vOff, omni };
}
function lightPower(L) { return L.on ? L.lux * (L.intensity / 100) : 0; }
function lightReach(L) { return clamp(Math.sqrt(Math.max(lightPower(L), 1) / 25) * 100, 120, 1500); }

// ---------- Hindernisse ----------
// Wände werden an Fenstern und Türen aufgeschnitten. Liefert Strecken + Kreise (Personen).
function buildOccluders(list) {
  const segs = [], circles = [];
  const openings = list.filter(i => i.type === 'window' || i.type === 'door');
  for (const w of list) {
    if (w.type !== 'wall') continue;
    const L = dist(w.x1, w.y1, w.x2, w.y2);
    if (L < 1) continue;
    const cuts = [];
    for (const o of openings) {
      const r = distToSeg(o.x, o.y, w.x1, w.y1, w.x2, w.y2);
      if (r.d <= w.t / 2 + 20) {
        const half = (o.w / 2) / L;
        cuts.push([clamp(r.t - half, 0, 1), clamp(r.t + half, 0, 1)]);
      }
    }
    cuts.sort((a, b) => a[0] - b[0]);
    let t0 = 0;
    const push = (a, b) => {
      if (b - a < 1e-4) return;
      segs.push({ x1: w.x1 + (w.x2 - w.x1) * a, y1: w.y1 + (w.y2 - w.y1) * a, x2: w.x1 + (w.x2 - w.x1) * b, y2: w.y1 + (w.y2 - w.y1) * b, k: 'opaque', id: w.id, h: w.h || 0 });
    };
    for (const [a, b] of cuts) { push(t0, a); t0 = Math.max(t0, b); }
    push(t0, 1);
  }
  for (const it of list) {
    if (it.type === 'door') {
      const leaf = doorLeaf(it);
      segs.push({ x1: leaf.hx, y1: leaf.hy, x2: leaf.ex, y2: leaf.ey, k: 'opaque', id: it.id });
    } else if (it.type === 'grip' || it.type === 'backdrop') {
      const p = panelEnds(it);
      let k = 'opaque';
      if (it.type === 'grip' && it.kind === 'diffusion') k = 'diff';
      if (it.type === 'grip' && it.kind === 'reflektor') k = 'refl';
      segs.push({ x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2, k, id: it.id, strength: it.strength || 1 });
    } else if (it.type === 'person' && it.shadow) {
      circles.push({ x: it.x, y: it.y, r: PERSON_R, id: it.id });
    }
  }
  return { segs, circles };
}

// Platte (Reflektor, Negativ, Diffusion, Hintergrund): steht quer zur Blickrichtung „angle“
function panelEnds(it) {
  const a = (it.angle + 90) * DEG, h = it.w / 2;
  return { x1: it.x - Math.cos(a) * h, y1: it.y - Math.sin(a) * h, x2: it.x + Math.cos(a) * h, y2: it.y + Math.sin(a) * h };
}
// Türblatt: Scharnier an einer Seite, geöffnet um „swing“ Grad
function doorLeaf(d) {
  const a = d.angle * DEG, ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux;
  const side = d.flip ? 1 : -1;
  const hx = d.x + ux * side * d.w / 2, hy = d.y + uy * side * d.w / 2;
  const dirU = -side, s = d.swing * DEG;
  const lx = ux * dirU * Math.cos(s) + vx * Math.sin(s), ly = uy * dirU * Math.cos(s) + vy * Math.sin(s);
  return { hx, hy, ex: hx + lx * d.w, ey: hy + ly * d.w, ux, uy, vx, vy, dirU };
}

// Strahl gegen Strecke: liefert t (Strahlparameter) oder Infinity
function raySeg(ox, oy, dx, dy, s) {
  const ex = s.x2 - s.x1, ey = s.y2 - s.y1;
  const den = dx * ey - dy * ex;
  if (Math.abs(den) < 1e-9) return Infinity;
  const t = ((s.x1 - ox) * ey - (s.y1 - oy) * ex) / den;
  const u = ((s.x1 - ox) * dy - (s.y1 - oy) * dx) / den;
  return (t > 0 && u >= 0 && u <= 1) ? t : Infinity;
}
function rayCircle(ox, oy, dx, dy, c) {
  const fx = ox - c.x, fy = oy - c.y;
  const b = fx * dx + fy * dy, cc = fx * fx + fy * fy - c.r * c.r;
  const disc = b * b - cc;
  if (disc < 0) return Infinity;
  const t = -b - Math.sqrt(disc);
  return t > 0 ? t : Infinity;
}

// ---------- Licht über Wände ----------
// Steht die Lampe höher als eine Wand (Kulisse), leuchtet sie drüber. Direkt hinter der Wand bleibt ein Schatten:
// auf Kopfhöhe (150 cm) ist alles dunkel bis zum Abstand t · (Lampe − 150) / (Lampe − Wand).
const TARGET_H = 150;
let _lfLamp = null; // Lampe, für die gerade gerechnet wird (Höhe zählt bei Wänden)
function overWall(L, s) { const z = L && L.z != null ? L.z : 200; return s.h > 0 && z > s.h + 1; }
function shadowEnd(L, s, t) { const z = L.z != null ? L.z : 200; return t * (z - TARGET_H) / (z - s.h); }

// ---------- Lichtkegel (Sichtbarkeits-Polygon) ----------
function beamPolygon(L, occ) {
  const g = lightGeom(L);
  const reach = lightReach(L);
  const spread = Math.min(L.spread, 360);
  const n = Math.max(32, Math.round(spread * 1.6));
  const a0 = L.angle - spread / 2;
  const angles = [];
  for (let i = 0; i <= n; i++) angles.push(a0 + spread * i / n);
  // zusätzliche Strahlen genau an Hindernis-Ecken → saubere Schattenkanten
  const ox = g.omni ? g.fx : g.vx, oy = g.omni ? g.fy : g.vy;
  for (const s of occ.segs) {
    if (s.k === 'diff') continue;
    for (const [px, py] of [[s.x1, s.y1], [s.x2, s.y2]]) {
      if (dist(ox, oy, px, py) > reach + g.vOff) continue;
      const ang = Math.atan2(py - oy, px - ox) / DEG;
      for (const off of [-0.15, 0.15]) {
        let rel = normAng(ang + off - a0);
        if (spread >= 360 || rel <= spread) angles.push(a0 + rel);
      }
    }
  }
  angles.sort((a, b) => a - b);
  const start = [], hit = [], start2 = [], hit2 = [];
  const tmin = g.vOff;
  for (const ang of angles) {
    const r = ang * DEG, dx = Math.cos(r), dy = Math.sin(r);
    let t = tmin + reach;
    const overs = [];
    for (const s of occ.segs) {
      if (s.k === 'diff' || s.id === L.id) continue;
      const tt = raySeg(ox, oy, dx, dy, s);
      if (!(tt > tmin + 0.5)) continue;
      if (overWall(L, s)) { overs.push([tt, s]); continue; }
      if (tt < t) t = tt;
    }
    for (const c of occ.circles) {
      const tt = rayCircle(ox, oy, dx, dy, c);
      if (tt > tmin + 0.5 && tt < t) t = tt;
    }
    // Teil 1: Lampe bis zur ersten Wand, über die das Licht drübergeht
    let first = t, back = null;
    for (const [tt, s] of overs) if (tt < t) { first = Math.min(first, tt); back = Math.max(back ?? 0, shadowEnd(L, s, tt)); }
    start.push([ox + dx * tmin, oy + dy * tmin]);
    hit.push([ox + dx * first, oy + dy * first]);
    // Teil 2: hinter dem Schatten der Wand wieder Licht (bis zum nächsten echten Hindernis)
    const b = back == null ? t : Math.min(back, t);
    start2.push([ox + dx * b, oy + dy * b]);
    hit2.push([ox + dx * t, oy + dy * t]);
  }
  return { g, reach, ox, oy, start, hit, start2, hit2 };
}

// Bildwinkel der Kamera, an Wänden abgeschnitten
function fovPolygon(cam, list) {
  const fov = camFov(cam), L = cam.fovLen;
  const ids = new Set(list.filter(i => i.type === 'wall' || i.type === 'door').map(i => i.id));
  const segs = buildOccluders(list).segs.filter(s => ids.has(s.id));
  const n = Math.max(16, Math.round(fov));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const r = (cam.angle - fov / 2 + fov * i / n) * DEG, dx = Math.cos(r), dy = Math.sin(r);
    let t = L;
    for (const s of segs) { const tt = raySeg(cam.x, cam.y, dx, dy, s); if (tt < t) t = tt; }
    pts.push([cam.x + dx * t, cam.y + dy * t]);
  }
  return pts;
}

// ---------- Beleuchtungsstärke ----------
// Prüft Sichtlinie a→b, gibt Faktor zurück (0 = verdeckt, 0.5 = durch Diffusion …)
function lineFactor(ax, ay, bx, by, occ, ignoreId) {
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
  if (len < 1) return 1;
  const ux = dx / len, uy = dy / len;
  let f = 1;
  for (const s of occ.segs) {
    if (s.id === ignoreId) continue;
    const t = raySeg(ax, ay, ux, uy, s);
    if (t < len - 0.5 && t > 0.5) {
      if (s.k === 'diff') f *= Math.pow(0.5, s.strength || 1);
      else if (_lfLamp && overWall(_lfLamp, s)) { if (len < shadowEnd(_lfLamp, s, t)) return 0; }
      else return 0;
    }
  }
  for (const c of occ.circles) {
    if (c.id === ignoreId) continue;
    if (dist(c.x, c.y, bx, by) < c.r || dist(c.x, c.y, ax, ay) < c.r) continue; // Punkt sitzt in der Person (z.B. Gesicht)
    const t = rayCircle(ax, ay, ux, uy, c);
    if (t < len) return 0;
  }
  return f;
}

function directLux(L, px, py, occ) {
  _lfLamp = L;
  const P = lightPower(L);
  if (P <= 0) return 0;
  const g = lightGeom(L);
  let f = 1;
  if (!g.omni) {
    const ax = px - g.vx, ay = py - g.vy;
    const phi = Math.abs(((Math.atan2(ay, ax) / DEG - L.angle + 540) % 360) - 180);
    const half = L.spread / 2;
    if (phi <= half * 0.7) f = 1;
    else if (phi <= half) { const k = (phi - half * 0.7) / (half * 0.3); f = 1 - 0.85 * k * k * (3 - 2 * k); }
    else if (phi <= half + 15) f = 0.15 * (1 - (phi - half) / 15);
    else return 0;
    // hinter der Lampe kommt nichts an
    if ((px - g.fx) * g.dx + (py - g.fy) * g.dy < -5) return 0;
  }
  const dm = dist(g.fx, g.fy, px, py) / 100;
  const d2 = dm * dm + Math.pow((L.len || 0) / 200, 2);
  const lf = lineFactor(g.fx, g.fy, px, py, occ, L.id);
  _lfLamp = null;
  if (!lf) return 0;
  return P * f * lf / Math.max(d2, 0.04);
}

// Reflektoren: empfangen Licht und strahlen einen Teil davon weich zurück
function reflectorSources(list, occ) {
  const out = [];
  for (const r of list) {
    if (r.type !== 'grip' || r.kind !== 'reflektor') continue;
    const surf = GRIP_SURFACES[r.surface] || GRIP_SURFACES.weiss;
    if (!surf.refl) continue;
    const nx = Math.cos(r.angle * DEG), ny = Math.sin(r.angle * DEG);
    const rx = r.x + nx * 2, ry = r.y + ny * 2;
    let recv = 0;
    for (const L of list) {
      if (L.type !== 'light') continue;
      const tx = L.x - r.x, ty = L.y - r.y, tl = Math.hypot(tx, ty) || 1;
      const cos = (tx * nx + ty * ny) / tl;
      if (cos <= 0) continue;
      recv += directLux(L, rx, ry, occ) * cos;
    }
    if (recv > 0.5) {
      const area = Math.pow(r.w / 100, 2);
      out.push({ item: r, x: rx, y: ry, nx, ny, recv, power: recv * surf.refl * area / Math.PI });
    }
  }
  return out;
}
function bounceLux(src, px, py, occ) {
  const tx = px - src.x, ty = py - src.y, tl = Math.hypot(tx, ty) || 1;
  const cos = (tx * src.nx + ty * src.ny) / tl;
  if (cos <= 0) return 0;
  const lf = lineFactor(src.x, src.y, px, py, occ, src.item.id);
  if (!lf) return 0;
  const dm = tl / 100;
  return src.power * cos * lf / Math.max(dm * dm, 0.04);
}

// Gesamtwert an einem Punkt, optional mit Aufschlüsselung
function luxAt(px, py, list, occ, refl, detail) {
  let total = 0;
  const parts = [];
  for (const L of list) {
    if (L.type !== 'light') continue;
    const e = directLux(L, px, py, occ);
    total += e;
    if (detail) parts.push({ name: L.label || L.preset || 'Licht', lux: e, item: L });
  }
  for (const s of refl) {
    const e = bounceLux(s, px, py, occ);
    total += e;
    if (detail) parts.push({ name: (s.item.label || 'Reflektor') + ' (Aufheller)', lux: e, item: s.item });
  }
  return detail ? { total, parts } : total;
}

// ---------- Belichtung ----------
const FSTOPS = [1, 1.1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.5, 2.8, 3.2, 3.5, 4, 4.5, 5, 5.6, 6.3, 7.1, 8, 9, 10, 11, 13, 14, 16, 18, 20, 22];
function camShutterSec(cam) { return (cam.shutter / 360) / cam.fps; }
// Lux, die für korrekte Belichtung bei der eingestellten Blende nötig sind
function luxNeeded(cam) { return cam.fstop * cam.fstop * INCIDENT_C * Math.pow(2, cam.nd || 0) / (cam.iso * camShutterSec(cam)); }
function fstopFor(lux, cam) {
  if (lux <= 0) return null;
  return Math.sqrt(lux * cam.iso * camShutterSec(cam) / (INCIDENT_C * Math.pow(2, cam.nd || 0)));
}
function fmtFstop(n) {
  if (n == null) return '–';
  if (n < 1) return 'unter f/1';
  if (n > 22) return 'über f/22';
  let best = FSTOPS[0];
  for (const f of FSTOPS) if (Math.abs(Math.log2(f / n)) < Math.abs(Math.log2(best / n))) best = f;
  return 'f/' + String(best).replace('.', ',');
}
function mainCamera(list) { return list.find(i => i.type === 'camera') || null; }

// ---------- Falschfarben ----------
const FALSE_REL = [
  { max: -4.5, c: [58, 30, 120], t: '−5 Blenden und dunkler' },
  { max: -3.5, c: [44, 63, 158], t: '−4' },
  { max: -2.5, c: [47, 116, 200], t: '−3' },
  { max: -1.5, c: [58, 167, 201], t: '−2' },
  { max: -0.5, c: [95, 183, 154], t: '−1' },
  { max: 0.5, c: [63, 174, 74], t: '0 = richtig belichtet' },
  { max: 1.5, c: [216, 210, 58], t: '+1' },
  { max: 2.5, c: [240, 160, 48], t: '+2' },
  { max: 3.5, c: [229, 82, 44], t: '+3' },
  { max: Infinity, c: [176, 16, 42], t: '+4 und heller' },
];
const FALSE_ABS = [
  { max: 10, c: [58, 30, 120], t: 'unter 10 lx' },
  { max: 50, c: [47, 116, 200], t: '10–50 lx' },
  { max: 150, c: [58, 167, 201], t: '50–150 lx' },
  { max: 400, c: [63, 174, 74], t: '150–400 lx' },
  { max: 1000, c: [216, 210, 58], t: '400–1.000 lx' },
  { max: 3000, c: [240, 160, 48], t: '1.000–3.000 lx' },
  { max: Infinity, c: [229, 82, 44], t: 'über 3.000 lx' },
];

let heatCache = null;
function computeHeat(list) {
  const walls = list.filter(i => i.type === 'wall');
  let pts = [];
  if (walls.length) walls.forEach(w => pts.push([w.x1, w.y1], [w.x2, w.y2]));
  else list.forEach(i => { if (i.x != null) pts.push([i.x, i.y]); });
  if (!pts.length || !list.some(i => i.type === 'light')) return null;
  let minX = Math.min(...pts.map(p => p[0])) - 60, maxX = Math.max(...pts.map(p => p[0])) + 60;
  let minY = Math.min(...pts.map(p => p[1])) - 60, maxY = Math.max(...pts.map(p => p[1])) + 60;
  const size = Math.max(maxX - minX, maxY - minY);
  const cell = Math.max(5, size / 140);
  const nx = Math.ceil((maxX - minX) / cell), ny = Math.ceil((maxY - minY) / cell);
  const occ = buildOccluders(list);
  const refl = reflectorSources(list, occ);
  const cam = mainCamera(list);
  const need = cam ? luxNeeded(cam) : null;
  const scale = cam ? FALSE_REL : FALSE_ABS;
  const cv = document.createElement('canvas');
  cv.width = nx; cv.height = ny;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(nx, ny);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const x = minX + (i + 0.5) * cell, y = minY + (j + 0.5) * cell;
      const e = luxAt(x, y, list, occ, refl, false);
      const o = (j * nx + i) * 4;
      if (e < 0.5) { img.data[o + 3] = 0; continue; }
      const v = cam ? Math.log2(e / need) : e;
      const band = scale.find(b => v <= b.max);
      img.data[o] = band.c[0]; img.data[o + 1] = band.c[1]; img.data[o + 2] = band.c[2]; img.data[o + 3] = 150;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { canvas: cv, x: minX, y: minY, w: nx * cell, h: ny * cell, rel: !!cam, need, cam };
}
