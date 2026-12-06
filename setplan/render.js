/* Setplan – Zeichnen auf der Fläche (Canvas 2D). */
'use strict';

const R = {
  canvas: null, ctx: null, w: 0, h: 0, dpr: 1,
  css: {},
  temp: null,   // Vorschau beim Wand-Zeichnen / Messen
  hover: null,
  noteBoxes: new Map(),
};

function readCss() {
  const cs = getComputedStyle(document.documentElement);
  ['plan-bg', 'grid-minor', 'grid-major', 'wall', 'wall-fill', 'select', 'ink', 'ink-2', 'ink-3', 'furn', 'furn-line', 'accent', 'panel', 'line', 'danger']
    .forEach(k => R.css[k] = cs.getPropertyValue('--' + k).trim());
  R.dark = document.documentElement.dataset.theme === 'dunkel';
}

function initRender(canvas) {
  R.canvas = canvas;
  R.ctx = canvas.getContext('2d');
  readCss();
  resizeCanvas();
}
function resizeCanvas() {
  const r = R.canvas.getBoundingClientRect();
  R.dpr = window.devicePixelRatio || 1;
  R.w = r.width; R.h = r.height;
  R.canvas.width = Math.round(r.width * R.dpr);
  R.canvas.height = Math.round(r.height * R.dpr);
}

// Welt (cm) ↔ Bildschirm (px)
function w2s(x, y, v = S.view, W = R.w, H = R.h) { return [(x - v.cx) * v.zoom + W / 2, (y - v.cy) * v.zoom + H / 2]; }
function s2w(sx, sy) { return [(sx - R.w / 2) / S.view.zoom + S.view.cx, (sy - R.h / 2) / S.view.zoom + S.view.cy]; }

let _raf = 0;
function requestDraw() { if (!_raf) _raf = requestAnimationFrame(() => { _raf = 0; draw(); }); }

function draw() {
  const ctx = R.ctx;
  ctx.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
  ctx.fillStyle = R.css['plan-bg'];
  ctx.fillRect(0, 0, R.w, R.h);
  if (S.settings.grid) drawGrid(ctx, S.view, R.w, R.h);
  const mob = document.body.classList.contains('m');
  drawScene(ctx, items(), S.view, R.w, R.h, { selId: S.selId, ui: true, specs: S.settings.specs && !mob, beams: S.settings.beams, heat: S.settings.heat, wallLen: S.settings.wallLen && !mob });
  if (R.temp) drawTemp(ctx);
  drawScaleBar(ctx, S.view, R.w, R.h);
}

// ---------- Raster ----------
function drawGrid(ctx, v, W, H) {
  const steps = [10, 25, 50, 100, 200, 500, 1000, 2000];
  let minor = steps.find(s => s * v.zoom >= 14) || 2000;
  let major = minor < 100 ? 100 : minor * 5;
  const [x0, y0] = [(0 - W / 2) / v.zoom + v.cx, (0 - H / 2) / v.zoom + v.cy];
  const [x1, y1] = [(W - W / 2) / v.zoom + v.cx, (H - H / 2) / v.zoom + v.cy];
  const line = (step, color) => {
    ctx.beginPath();
    for (let x = Math.floor(x0 / step) * step; x <= x1; x += step) { const sx = Math.round((x - v.cx) * v.zoom + W / 2) + 0.5; ctx.moveTo(sx, 0); ctx.lineTo(sx, H); }
    for (let y = Math.floor(y0 / step) * step; y <= y1; y += step) { const sy = Math.round((y - v.cy) * v.zoom + H / 2) + 0.5; ctx.moveTo(0, sy); ctx.lineTo(W, sy); }
    ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.stroke();
  };
  line(minor, R.css['grid-minor']);
  line(major, R.css['grid-major']);
}

function drawScaleBar(ctx, v, W, H, ls = 1) {
  const opts = [10, 20, 50, 100, 200, 500, 1000, 2000];
  const len = opts.find(o => o * v.zoom >= 70 * ls) || 2000;
  const px = len * v.zoom, x = 14 * ls, y = H - 34 * ls;
  ctx.strokeStyle = R.css['ink-2']; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x, y); ctx.lineTo(x + px, y); ctx.lineTo(x + px, y - 4); ctx.stroke();
  ctx.fillStyle = R.css['ink-2']; ctx.font = (11 * ls) + 'px ' + getComputedStyle(document.body).fontFamily;
  ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
  ctx.fillText(fmtLen(len), x + 2, y - 5);
}

// ---------- Szene ----------
// opt: { selId, ui, specs, beams, heat, wallLen, colors? }
function drawScene(ctx, list, v, W, H, opt) {
  const z = v.zoom;
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(z, z);
  ctx.translate(-v.cx, -v.cy);

  // 1) Falschfarben
  if (opt.heat) {
    if (S.dirtyHeat || !heatCache) { heatCache = computeHeat(list); S.dirtyHeat = false; }
    if (heatCache) {
      ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = 0.85;
      ctx.drawImage(heatCache.canvas, heatCache.x, heatCache.y, heatCache.w, heatCache.h);
      ctx.globalAlpha = 1;
    }
  }

  R.walls = list.filter(i => i.type === 'wall');
  // 2) Bodenelemente (Teppich, Möbel, Hintergrund)
  const order = { furniture: 1, backdrop: 2, dim: 3, wall: 4, window: 5, door: 5, grip: 6, light: 7, meter: 8, person: 9, camera: 10, note: 11 };
  const sorted = list.slice().sort((a, b) => (order[a.type] || 5) - (order[b.type] || 5) - ((a.kind === 'teppich') - (b.kind === 'teppich')) * 10);

  for (const it of sorted) if (it.type === 'furniture' || it.type === 'backdrop') drawItem(ctx, it, z, opt);

  // 3) Lichtkegel
  if (opt.beams && !opt.heat) {
    const occ = buildOccluders(list);
    ctx.save();
    ctx.globalCompositeOperation = R.dark ? 'lighter' : 'multiply';
    for (const L of list) if (L.type === 'light' && L.on && L.showBeam !== false) drawBeam(ctx, L, occ, list);
    if (list.some(i => i.type === 'grip' && i.kind === 'reflektor')) {
      for (const src of reflectorSources(list, occ)) drawBounce(ctx, src, occ);
    }
    ctx.restore();
  }

  // 4) Kamera-Bildwinkel unter den Symbolen
  for (const it of list) if (it.type === 'camera' && it.showFov) drawFov(ctx, it, z, list);

  // 5) Bewegungen 1 → 2
  for (const it of list) if ((it.type === 'camera' || it.type === 'person') && it.move) drawMove(ctx, it, z, opt);

  // 6) Alles andere
  for (const it of sorted) if (it.type !== 'furniture' && it.type !== 'backdrop') drawItem(ctx, it, z, opt);

  // 7) Auswahl
  if (opt.ui && opt.selId) {
    const it = list.find(i => i.id === opt.selId);
    if (it) drawSelection(ctx, it, z);
  }
  ctx.restore();

  // 8) Beschriftungen in Bildschirmgröße
  drawLabels(ctx, list, v, W, H, opt);
}

// Sichtbare Länge innen: an verbundenen Ecken die halbe Wanddicke abziehen (wie mit dem Maßband gemessen)
function wallInnerLen(w, list) {
  let L = dist(w.x1, w.y1, w.x2, w.y2);
  for (const [x, y] of [[w.x1, w.y1], [w.x2, w.y2]]) {
    const other = list.find(o => o.type === 'wall' && o.id !== w.id && (dist(o.x1, o.y1, x, y) < 0.6 || dist(o.x2, o.y2, x, y) < 0.6));
    if (other) L -= other.t / 2;
  }
  return L;
}
function rgba(c, a) { return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }

function drawBeam(ctx, L, occ, list) {
  const b = beamPolygon(L, occ);
  if (b.hit.length < 2) return;
  const own = lampColor(L, list);
  const c = own || lightRgb(L);
  const strength = clamp(0.25 + L.intensity / 160, 0.25, 0.85);
  const a0 = R.dark ? strength * 0.55 : strength * (own ? 0.6 : 0.75);
  const r0 = b.g.vOff, r1 = b.g.vOff + b.reach;
  const grad = ctx.createRadialGradient(b.ox, b.oy, Math.max(0, r0 - 1), b.ox, b.oy, r1);
  const tint = own ? c : R.dark ? c : mixForPaper(c);
  grad.addColorStop(0, rgba(tint, a0));
  grad.addColorStop(0.12, rgba(tint, a0 * 0.75));
  grad.addColorStop(0.35, rgba(tint, a0 * 0.35));
  grad.addColorStop(0.7, rgba(tint, a0 * 0.12));
  grad.addColorStop(1, rgba(tint, 0));
  const poly = (st, ht) => {
    ctx.beginPath();
    ctx.moveTo(st[0][0], st[0][1]);
    for (const p of st) ctx.lineTo(p[0], p[1]);
    for (let i = ht.length - 1; i >= 0; i--) ctx.lineTo(ht[i][0], ht[i][1]);
    ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
  };
  poly(b.start, b.hit);
  if (b.start2 && b.start2.some((p, i) => Math.hypot(p[0] - b.hit2[i][0], p[1] - b.hit2[i][1]) > 1)) poly(b.start2, b.hit2);
}
// Auf hellem Papier sieht reines Weiß/Warmweiß unsichtbar aus → Lichtfarbe in kräftigen Ton übersetzen
function mixForPaper(c) {
  const [r, g, b] = c;
  // Warmes Licht → Bernstein, kaltes → Hellblau, RGB bleibt gesättigt
  const sat = Math.max(r, g, b) - Math.min(r, g, b);
  if (sat > 120 && g < 200) return c.map(v => Math.round(v * 0.85)); // echte RGB-Farbe
  const warm = clamp((r - b) / 200, 0, 1); // 0 = kalt (Tageslicht), 1 = warm (Kunstlicht)
  return [Math.round(110 + 135 * warm), Math.round(165 + 5 * warm), Math.round(245 - 185 * warm)];
}

function drawBounce(ctx, src, occ) {
  const pseudo = { id: src.item.id, x: src.x, y: src.y, angle: src.item.angle, spread: 150, len: src.item.w, kind: 'panel', on: true, intensity: 100, lux: src.power, rgb: false, cct: 5600 };
  if (src.item.surface === 'gold') pseudo.cct = 3200;
  const b = beamPolygon(pseudo, occ);
  const tint = R.dark ? lightRgb(pseudo) : mixForPaper(lightRgb(pseudo));
  const a0 = clamp(src.power / 400, 0.06, 0.35);
  const grad = ctx.createRadialGradient(b.ox, b.oy, Math.max(0, b.g.vOff - 1), b.ox, b.oy, b.g.vOff + b.reach);
  grad.addColorStop(0, rgba(tint, a0));
  grad.addColorStop(0.4, rgba(tint, a0 * 0.3));
  grad.addColorStop(1, rgba(tint, 0));
  ctx.beginPath();
  ctx.moveTo(b.start[0][0], b.start[0][1]);
  for (const p of b.start) ctx.lineTo(p[0], p[1]);
  for (let i = b.hit.length - 1; i >= 0; i--) ctx.lineTo(b.hit[i][0], b.hit[i][1]);
  ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
}

function drawFov(ctx, cam, z, list) {
  const poly = fovPolygon(cam, list);
  const col = '#d4553f';
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cam.x, cam.y);
  poly.forEach(p => ctx.lineTo(p[0], p[1]));
  ctx.closePath();
  ctx.fillStyle = 'rgba(212,85,63,0.07)'; ctx.fill();
  ctx.setLineDash([6 / z, 5 / z]);
  ctx.strokeStyle = col; ctx.lineWidth = 1.2 / z;
  ctx.beginPath();
  const a = poly[0], b = poly[poly.length - 1];
  ctx.moveTo(a[0], a[1]); ctx.lineTo(cam.x, cam.y); ctx.lineTo(b[0], b[1]);
  ctx.stroke();
  ctx.restore();
}

function drawMove(ctx, it, z, opt) {
  const m = it.move;
  ctx.save();
  ctx.setLineDash([5 / z, 4 / z]);
  ctx.strokeStyle = it.type === 'camera' ? '#d4553f' : (it.color || '#7c6fd6');
  ctx.lineWidth = 1.5 / z;
  ctx.beginPath(); ctx.moveTo(it.x, it.y); ctx.lineTo(m.x, m.y); ctx.stroke();
  ctx.setLineDash([]);
  // Pfeilspitze
  const ang = Math.atan2(m.y - it.y, m.x - it.x), s = 10 / z;
  const tx = m.x - Math.cos(ang) * 26, ty = m.y - Math.sin(ang) * 26;
  ctx.beginPath(); ctx.moveTo(tx, ty);
  ctx.lineTo(tx - Math.cos(ang - 0.45) * s, ty - Math.sin(ang - 0.45) * s);
  ctx.moveTo(tx, ty); ctx.lineTo(tx - Math.cos(ang + 0.45) * s, ty - Math.sin(ang + 0.45) * s); ctx.stroke();
  // Geist an Position 2
  ctx.globalAlpha = 0.45;
  const ghost = Object.assign({}, it, { x: m.x, y: m.y, angle: m.angle, move: null, showFov: false });
  drawItem(ctx, ghost, z, opt);
  ctx.restore();
}

// ---------- Einzelne Elemente ----------
function drawItem(ctx, it, z, opt) {
  const C = R.css;
  ctx.save();
  switch (it.type) {
    case 'wall': {
      // Saubere Ecken: an verbundenen Enden rund (passt bei jedem Winkel), freie Enden gerade abgeschnitten
      ctx.lineCap = 'butt';
      ctx.strokeStyle = it.kulisse ? C.kulisse || '#6b5a45' : C.wall; ctx.lineWidth = Math.max(it.t, 1.5 / z);
      ctx.beginPath(); ctx.moveTo(it.x1, it.y1); ctx.lineTo(it.x2, it.y2); ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      for (const [x, y] of [[it.x1, it.y1], [it.x2, it.y2]]) {
        const joined = (R.walls || []).some(o => o.id !== it.id && (Math.hypot(o.x1 - x, o.y1 - y) < 1 || Math.hypot(o.x2 - x, o.y2 - y) < 1));
        if (joined) { ctx.beginPath(); ctx.arc(x, y, Math.max(it.t, 1.5 / z) / 2, 0, Math.PI * 2); ctx.fill(); }
      }
      if (it.h && z * it.t > 0) { /* Höhe steht im Etikett */ }
      break;
    }
    case 'window': {
      ctx.translate(it.x, it.y); ctx.rotate(it.angle * DEG);
      const t = 14;
      ctx.fillStyle = C['plan-bg']; ctx.fillRect(-it.w / 2, -t / 2 - 1, it.w, t + 2);
      ctx.strokeStyle = C.wall; ctx.lineWidth = 1.2 / z;
      ctx.strokeRect(-it.w / 2, -t / 2, it.w, t);
      ctx.beginPath(); ctx.moveTo(-it.w / 2, 0); ctx.lineTo(it.w / 2, 0); ctx.strokeStyle = '#5aa0c8'; ctx.lineWidth = 2 / z; ctx.stroke();
      break;
    }
    case 'door': {
      const d = doorLeaf(it);
      ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.angle * DEG);
      ctx.fillStyle = C['plan-bg']; ctx.fillRect(-it.w / 2, -8, it.w, 16);
      ctx.restore();
      ctx.strokeStyle = C.wall; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(d.hx, d.hy); ctx.lineTo(d.ex, d.ey); ctx.stroke();
      // Schwenkbogen
      const startA = Math.atan2(d.uy * d.dirU, d.ux * d.dirU);
      const endA = Math.atan2(d.ey - d.hy, d.ex - d.hx);
      ctx.setLineDash([4 / z, 4 / z]); ctx.lineWidth = 1 / z; ctx.strokeStyle = C['ink-3'];
      ctx.beginPath(); ctx.arc(d.hx, d.hy, it.w, startA, endA, angleCCW(startA, endA)); ctx.stroke();
      break;
    }
    case 'furniture': {
      ctx.translate(it.x, it.y); ctx.rotate(it.angle * DEG);
      ctx.fillStyle = C.furn; ctx.strokeStyle = C['furn-line']; ctx.lineWidth = 1.2 / z;
      if (it.kind === 'teppich') ctx.setLineDash([3 / z, 3 / z]);
      ctx.beginPath();
      if (it.round) ctx.ellipse(0, 0, it.w / 2, it.d / 2, 0, 0, Math.PI * 2);
      else roundRect(ctx, -it.w / 2, -it.d / 2, it.w, it.d, Math.min(8, it.w / 6, it.d / 6));
      ctx.fill(); ctx.stroke();
      if (it.kind === 'sofa' || it.kind === 'sessel') { ctx.beginPath(); ctx.rect(-it.w / 2, -it.d / 2, it.w, it.d * 0.25); ctx.stroke(); }
      if (it.kind === 'bett') { ctx.beginPath(); ctx.rect(-it.w / 2 + 8, -it.d / 2 + 8, it.w - 16, it.d * 0.18); ctx.stroke(); }
      if (it.kind === 'auto') { ctx.beginPath(); roundRect(ctx, -it.w * 0.18, -it.d / 2 + 12, it.w * 0.42, it.d - 24, 10); ctx.stroke(); }
      break;
    }
    case 'backdrop': {
      ctx.translate(it.x, it.y); ctx.rotate(it.angle * DEG);
      ctx.fillStyle = it.color; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.moveTo(-6, -it.w / 2); ctx.lineTo(-6, it.w / 2); ctx.quadraticCurveTo(-6, it.w / 2, 60, it.w / 2); ctx.lineTo(60, -it.w / 2); ctx.closePath();
      ctx.fill(); ctx.globalAlpha = 1;
      ctx.strokeStyle = C['furn-line']; ctx.lineWidth = 1 / z; ctx.stroke();
      ctx.fillStyle = C.wall; ctx.fillRect(-12, -it.w / 2 - 6, 8, it.w + 12);
      break;
    }
    case 'grip': {
      ctx.translate(it.x, it.y); ctx.rotate(it.angle * DEG);
      const surf = GRIP_SURFACES[it.surface] || GRIP_SURFACES.weiss;
      if (it.kind === 'diffusion') {
        ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.strokeStyle = C['ink-2']; ctx.lineWidth = 1 / z;
        ctx.setLineDash([4 / z, 3 / z]);
        ctx.fillRect(-2, -it.w / 2, 4, it.w); ctx.strokeRect(-2, -it.w / 2, 4, it.w);
      } else {
        ctx.fillStyle = it.kind === 'negativ' ? '#1b1b1b' : surf.color;
        ctx.strokeStyle = C.wall; ctx.lineWidth = 1 / z;
        ctx.fillRect(-3, -it.w / 2, 6, it.w); ctx.strokeRect(-3, -it.w / 2, 6, it.w);
        if (it.kind === 'reflektor') { // Pfeil zeigt die reflektierende Seite
          ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(14, 0); ctx.moveTo(10, -4); ctx.lineTo(14, 0); ctx.lineTo(10, 4);
          ctx.strokeStyle = C['ink-2']; ctx.lineWidth = 1.5 / z; ctx.stroke();
        }
      }
      break;
    }
    case 'light': drawLightSymbol(ctx, it, z); break;
    case 'camera': {
      ctx.translate(it.x, it.y); ctx.rotate(it.angle * DEG);
      ctx.fillStyle = '#d4553f'; ctx.strokeStyle = C.wall; ctx.lineWidth = 1.2 / z;
      roundRect(ctx, -18, -14, 26, 28, 4); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, -8); ctx.lineTo(22, -12); ctx.lineTo(22, 12); ctx.lineTo(8, 8); ctx.closePath();
      ctx.fillStyle = '#9e3a2b'; ctx.fill(); ctx.stroke();
      if (it.orient === 'hoch') { ctx.fillStyle = '#fff'; ctx.fillRect(-12, -7, 6, 14); }
      else { ctx.fillStyle = '#fff'; ctx.fillRect(-14, -4, 14, 8); }
      break;
    }
    case 'person': {
      ctx.translate(it.x, it.y); ctx.rotate(it.angle * DEG);
      ctx.fillStyle = it.color; ctx.strokeStyle = C.wall; ctx.lineWidth = 1.2 / z;
      ctx.beginPath(); ctx.ellipse(0, 0, 13, 25, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(2, 0, 10, 0, Math.PI * 2); ctx.fillStyle = '#f1d3b8'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(12, -4); ctx.lineTo(19, 0); ctx.lineTo(12, 4); ctx.closePath(); ctx.fillStyle = C.wall; ctx.fill();
      break;
    }
    case 'meter': {
      ctx.translate(it.x, it.y);
      ctx.strokeStyle = C.accent; ctx.lineWidth = 2 / z;
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(12, 0); ctx.moveTo(0, -12); ctx.lineTo(0, 12); ctx.lineWidth = 1 / z; ctx.stroke();
      break;
    }
    case 'dim': {
      const a = Math.atan2(it.y2 - it.y1, it.x2 - it.x1), nx = -Math.sin(a) * 8 / z, ny = Math.cos(a) * 8 / z;
      ctx.strokeStyle = C.accent; ctx.lineWidth = 1.2 / z;
      ctx.beginPath(); ctx.moveTo(it.x1, it.y1); ctx.lineTo(it.x2, it.y2);
      ctx.moveTo(it.x1 - nx, it.y1 - ny); ctx.lineTo(it.x1 + nx, it.y1 + ny);
      ctx.moveTo(it.x2 - nx, it.y2 - ny); ctx.lineTo(it.x2 + nx, it.y2 + ny); ctx.stroke();
      break;
    }
    case 'note': break; // Text kommt bei den Beschriftungen
  }
  ctx.restore();
}
function angleCCW(a, b) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d < 0; }

function drawLightSymbol(ctx, it, z) {
  const C = R.css;
  const c = lightRgb(it);
  ctx.translate(it.x, it.y); ctx.rotate(it.angle * DEG);
  ctx.strokeStyle = C.wall; ctx.lineWidth = 1.3 / z;
  const on = it.on;
  const glow = on ? rgba(c, 1) : C['ink-3'];
  ctx.fillStyle = R.dark ? '#262b2b' : '#ffffff';
  switch (it.kind) {
    case 'spot':
      roundRect(ctx, -16, -11, 22, 22, 4); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(6, -9); ctx.lineTo(14, -14); ctx.lineTo(14, 14); ctx.lineTo(6, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(14, -12); ctx.lineTo(14, 12); ctx.strokeStyle = glow; ctx.lineWidth = 3 / z; ctx.stroke();
      break;
    case 'softbox': {
      const h = it.len / 2;
      ctx.beginPath(); ctx.moveTo(-14, -8); ctx.lineTo(22, -h); ctx.lineTo(22, h); ctx.lineTo(-14, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(22, -h); ctx.lineTo(22, h); ctx.strokeStyle = glow; ctx.lineWidth = 4 / z; ctx.stroke();
      break;
    }
    case 'panel': case 'tube': {
      const h = it.len / 2, t = it.kind === 'tube' ? 3 : 4;
      ctx.fillRect(-t, -h, t * 2, it.len); ctx.strokeRect(-t, -h, t * 2, it.len);
      ctx.beginPath(); ctx.moveTo(t, -h + 1); ctx.lineTo(t, h - 1); ctx.strokeStyle = glow; ctx.lineWidth = 3 / z; ctx.stroke();
      break;
    }
    case 'ring': {
      const r = it.len / 2;
      ctx.beginPath(); ctx.ellipse(0, 0, 5, r, 0, 0, Math.PI * 2); ctx.lineWidth = 4 / z; ctx.strokeStyle = glow; ctx.stroke();
      ctx.lineWidth = 1 / z; ctx.strokeStyle = C.wall; ctx.stroke();
      break;
    }
    case 'lantern': {
      const r = it.len / 2;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = on ? rgba(c, 0.35) : ctx.fillStyle; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2); ctx.fillStyle = glow; ctx.fill();
      break;
    }
    case 'bulb':
    default: {
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fillStyle = on ? rgba(c, 0.9) : ctx.fillStyle; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-5, -5); ctx.lineTo(5, 5); ctx.moveTo(5, -5); ctx.lineTo(-5, 5); ctx.stroke();
    }
  }
}

function roundRect(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// ---------- Auswahl & Griffe ----------
function itemRadius(it) {
  switch (it.type) {
    case 'light': return Math.max(20, (it.len || 0) / 2 + 6);
    case 'camera': return 24;
    case 'person': return 27;
    case 'grip': case 'backdrop': case 'door': case 'window': return it.w / 2 + 4;
    case 'furniture': return Math.hypot(it.w, it.d) / 2;
    case 'meter': return 14;
    default: return 18;
  }
}
function rotHandle(it, z) {
  if (!('angle' in it) || it.type === 'note' || it.type === 'meter') return null;
  const r = itemRadius(it) + 26 / z;
  return { x: it.x + Math.cos(it.angle * DEG) * r, y: it.y + Math.sin(it.angle * DEG) * r };
}
function drawSelection(ctx, it, z) {
  const C = R.css;
  ctx.save();
  ctx.strokeStyle = C.select; ctx.fillStyle = C.panel; ctx.lineWidth = 1.5 / z;
  const handle = (x, y) => { ctx.beginPath(); ctx.arc(x, y, 5.5 / z, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); };
  if (it.type === 'wall' || it.type === 'dim') {
    ctx.setLineDash([4 / z, 3 / z]);
    ctx.beginPath(); ctx.moveTo(it.x1, it.y1); ctx.lineTo(it.x2, it.y2); ctx.stroke();
    ctx.setLineDash([]);
    handle(it.x1, it.y1); handle(it.x2, it.y2);
  } else if (it.type === 'note') {
    // Rahmen wird bei Beschriftung gezeichnet
  } else {
    ctx.setLineDash([4 / z, 3 / z]);
    ctx.beginPath(); ctx.arc(it.x, it.y, itemRadius(it) + 4 / z, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    const h = rotHandle(it, z);
    if (h) {
      ctx.beginPath(); ctx.moveTo(it.x + Math.cos(it.angle * DEG) * (itemRadius(it) + 4 / z), it.y + Math.sin(it.angle * DEG) * (itemRadius(it) + 4 / z));
      ctx.lineTo(h.x, h.y); ctx.stroke();
      ctx.fillStyle = C.select; ctx.beginPath(); ctx.arc(h.x, h.y, 6 / z, 0, Math.PI * 2); ctx.fill();
    }
    if (it.move) { ctx.fillStyle = C.panel; handle(it.move.x, it.move.y); }
  }
  ctx.restore();
}

// ---------- Beschriftungen (feste Bildschirmgröße) ----------
function drawLabels(ctx, list, v, W, H, opt) {
  const C = R.css, font = getComputedStyle(document.body).fontFamily;
  const ls = opt.labelScale || 1;
  const ff = s => (s * ls) + 'px ' + font;
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  const occ = (opt.specs || opt.selId) ? buildOccluders(list) : null;
  const refl = occ ? reflectorSources(list, occ) : [];
  const cam = mainCamera(list);
  const pill = (text, x, y, size, color, bg) => {
    ctx.font = ff(size);
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = bg || (R.dark ? 'rgba(13,16,16,.75)' : 'rgba(250,248,243,.82)');
    ctx.fillRect(x - tw / 2 - 3 * ls, y - ls, tw + 6 * ls, (size + 3) * ls);
    ctx.fillStyle = color || C.ink; ctx.fillText(text, x, y);
  };
  for (const it of list) {
    if (it.type === 'wall') {
      if (!opt.wallLen && it.id !== opt.selId) continue;
      const L = wallInnerLen(it, list);
      if (L * v.zoom < 50) continue;
      const [sx, sy] = w2s((it.x1 + it.x2) / 2, (it.y1 + it.y2) / 2, v, W, H);
      let a = Math.atan2(it.y2 - it.y1, it.x2 - it.x1);
      if (a > Math.PI / 2 || a < -Math.PI / 2) a += Math.PI;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(a);
      ctx.textBaseline = 'bottom'; ctx.font = ff(10); ctx.fillStyle = C['ink-3'];
      ctx.fillText(fmtLen(L), 0, -it.t * v.zoom / 2 - 3 * ls);
      ctx.restore();
      continue;
    }
    if (it.type === 'dim') {
      const L = dist(it.x1, it.y1, it.x2, it.y2);
      const [sx, sy] = w2s((it.x1 + it.x2) / 2, (it.y1 + it.y2) / 2, v, W, H);
      let a = Math.atan2(it.y2 - it.y1, it.x2 - it.x1);
      if (a > Math.PI / 2 || a < -Math.PI / 2) a += Math.PI;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(a);
      ctx.textBaseline = 'bottom'; ctx.font = ff(11); ctx.fillStyle = C.accent;
      ctx.fillText(fmtLen(L), 0, -4 * ls); ctx.restore();
      continue;
    }
    if (it.type === 'note') {
      const [sx, sy] = w2s(it.x, it.y, v, W, H);
      ctx.font = 'italic 500 ' + ff(it.size);
      const lines = String(it.text).split('\n');
      let wmax = 0; lines.forEach(l => wmax = Math.max(wmax, ctx.measureText(l).width));
      ctx.textAlign = 'left';
      lines.forEach((l, i) => { ctx.fillStyle = it.color; ctx.fillText(l, sx, sy + i * (it.size + 3) * ls); });
      ctx.textAlign = 'center';
      if (opt.ui && opt.selId === it.id) {
        ctx.strokeStyle = C.select; ctx.setLineDash([4, 3]);
        ctx.strokeRect(sx - 4, sy - 3, wmax + 8, lines.length * (it.size + 3) + 4); ctx.setLineDash([]);
      }
      if (opt.ui) R.noteBoxes.set(it.id, { sx, sy, w: wmax, h: lines.length * (it.size + 3) });
      continue;
    }
    if (it.type === 'furniture' && it.kind !== 'auto' && !opt.furnLabels) {
      if (!it.label || it.w * v.zoom < 60) continue;
      const [sx, sy] = w2s(it.x, it.y, v, W, H);
      ctx.font = ff(10); ctx.fillStyle = C['ink-3']; ctx.textBaseline = 'middle'; ctx.fillText(it.label, sx, sy); ctx.textBaseline = 'top';
      continue;
    }
    if (it.x == null || !('label' in it)) continue;
    const r = itemRadius(it) * v.zoom;
    const [sx, sy] = w2s(it.x, it.y, v, W, H);
    let y = sy + Math.min(r, 40 * ls) + 6 * ls;
    if (it.type === 'window' || it.type === 'door') y = sy + 14 * ls;
    if (it.label && it.type !== 'window' && it.type !== 'door') {
      pill(it.label, sx, y, 11, C.ink);
      const lc = it.type === 'light' ? lampColor(it, list) : null;
      if (lc) { ctx.font = ff(11); const tw = ctx.measureText(it.label).width; ctx.fillStyle = rgba(lc, 1); ctx.beginPath(); ctx.arc(sx - tw / 2 - 9 * ls, y + 6 * ls, 4.5 * ls, 0, Math.PI * 2); ctx.fill(); }
      y += 15 * ls;
    }
    if (opt.specs || it.id === opt.selId) {
      let spec = '';
      if (it.type === 'light') spec = [MODIFIERS[it.mod] && it.mod !== 'ohne' ? MODIFIERS[it.mod].name : null, it.rgb ? 'RGB' : it.cct + ' K', it.on ? it.intensity + ' %' : 'aus', it.z != null ? fmtLen(it.z) + ' hoch' : ''].filter(Boolean).join(' · ');
      if (it.type === 'camera') spec = `${it.focal} mm · ${Math.round(camFov(it))}° · ${it.orient === 'hoch' ? '9:16' : '16:9'}`;
      if (it.type === 'grip') spec = it.kind === 'reflektor' ? (GRIP_SURFACES[it.surface] || {}).name + ' · ' + fmtLen(it.w) : fmtLen(it.w);
      if (it.type === 'meter' && occ) {
        const e = luxAt(it.x, it.y, list, occ, refl, false);
        spec = (cam ? fmtFstop(fstopFor(e, cam)) + ' · ' : '') + fmtNum(e) + ' lx';
        pill(spec, sx, y, 11, C.accent); y += 15 * ls; spec = '';
      }
      if (spec) { pill(spec, sx, y, 9.5, C['ink-2']); }
    }
  }
  ctx.restore();
}

// ---------- Vorschau (Wand zeichnen / Messen) ----------
function drawTemp(ctx) {
  const t = R.temp, C = R.css;
  ctx.save();
  const font = getComputedStyle(document.body).fontFamily;
  if (t.kind === 'wall' && t.pts.length) {
    ctx.strokeStyle = C.select; ctx.lineWidth = Math.max(2, 12 * S.view.zoom); ctx.globalAlpha = 0.5; ctx.lineCap = 'square';
    ctx.beginPath();
    t.pts.forEach((p, i) => { const [sx, sy] = w2s(p[0], p[1]); i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); });
    if (t.cur) { const [sx, sy] = w2s(t.cur[0], t.cur[1]); ctx.lineTo(sx, sy); }
    ctx.stroke(); ctx.globalAlpha = 1;
    if (t.cur) {
      const p = t.pts[t.pts.length - 1];
      const [sx, sy] = w2s((p[0] + t.cur[0]) / 2, (p[1] + t.cur[1]) / 2);
      const txt = fmtLen(dist(p[0], p[1], t.cur[0], t.cur[1]));
      ctx.font = '600 12px ' + font;
      const tw = ctx.measureText(txt).width;
      ctx.fillStyle = C.select; ctx.fillRect(sx - tw / 2 - 5, sy - 22, tw + 10, 18);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, sx, sy - 13);
    }
    t.pts.forEach((p, i) => { const [sx, sy] = w2s(p[0], p[1]); ctx.beginPath(); ctx.arc(sx, sy, i === 0 ? 6 : 4, 0, Math.PI * 2); ctx.fillStyle = C.select; ctx.fill(); });
  }
  if (t.kind === 'measure' && t.a && t.b) {
    const [ax, ay] = w2s(t.a[0], t.a[1]), [bx, by] = w2s(t.b[0], t.b[1]);
    ctx.strokeStyle = C.danger; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.setLineDash([]);
    [[ax, ay], [bx, by]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fillStyle = C.danger; ctx.fill(); });
    const txt = fmtLen(dist(t.a[0], t.a[1], t.b[0], t.b[1]));
    ctx.font = '600 12px ' + font;
    const tw = ctx.measureText(txt).width;
    const mx = (ax + bx) / 2, my = (ay + by) / 2;
    ctx.fillStyle = C.danger; ctx.fillRect(mx - tw / 2 - 5, my - 22, tw + 10, 18);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, mx, my - 13);
  }
  if (t.snapPt) { const [sx, sy] = w2s(t.snapPt[0], t.snapPt[1]); ctx.strokeStyle = C.select; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx, sy, 9, 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();
}

// ---------- Export-Bild ----------
function sceneBounds(list) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const add = (x, y, r = 0) => { minX = Math.min(minX, x - r); minY = Math.min(minY, y - r); maxX = Math.max(maxX, x + r); maxY = Math.max(maxY, y + r); };
  for (const it of list) {
    if (it.type === 'wall' || it.type === 'dim') { add(it.x1, it.y1); add(it.x2, it.y2); }
    else if (it.x != null) {
      add(it.x, it.y, itemRadius(it) + 40);
      if (it.move) add(it.move.x, it.move.y, 40);
      if (it.type === 'note') add(it.x + 200, it.y + 30);
    }
  }
  if (minX === Infinity) return { minX: 0, minY: 0, maxX: 500, maxY: 400 };
  return { minX, minY, maxX, maxY };
}
function renderToImage(setupObj, widthPx = 2200, heightPx = 1500, paper = true) {
  const cv = document.createElement('canvas');
  cv.width = widthPx; cv.height = heightPx;
  const ctx = cv.getContext('2d');
  const prevTheme = document.documentElement.dataset.theme;
  if (paper && prevTheme === 'dunkel') { document.documentElement.dataset.theme = 'hell'; readCss(); }
  const list = setupObj.items;
  const b = sceneBounds(list);
  const pad = 60;
  const zoom = Math.min((widthPx - pad * 2) / Math.max(b.maxX - b.minX, 50), (heightPx - pad * 2) / Math.max(b.maxY - b.minY, 50));
  const v = { cx: (b.minX + b.maxX) / 2, cy: (b.minY + b.maxY) / 2, zoom };
  ctx.fillStyle = R.css['plan-bg']; ctx.fillRect(0, 0, widthPx, heightPx);
  if (S.settings.grid) drawGrid(ctx, v, widthPx, heightPx);
  const prevDirty = S.dirtyHeat, prevCache = heatCache;
  S.dirtyHeat = true;
  drawScene(ctx, list, v, widthPx, heightPx, { labelScale: widthPx / 1300, selId: null, ui: false, specs: S.settings.specs, beams: S.settings.beams, heat: S.settings.heat, wallLen: S.settings.wallLen });
  heatCache = prevCache; S.dirtyHeat = true; void prevDirty;
  drawScaleBar(ctx, v, widthPx, heightPx, widthPx / 1300);
  if (paper && prevTheme === 'dunkel') { document.documentElement.dataset.theme = prevTheme; readCss(); }
  return cv;
}
