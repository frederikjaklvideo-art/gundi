/* EXAKT Planer – Storyboard-Skizzen. Zeichnet aus den Angaben eines Shots eine Skizze im Stil eines Film-Storyboards:
   Einstellungsgröße oben links, Kamera (STATIV/HAND …) oben rechts,
   weißer Pfeil IM Bild = Motiv bewegt sich, schwarzer Pfeil AUSSERHALB = Kamera bewegt sich, Zoom = Pfeile an den Ecken.
   Alles als SVG, offline, ohne KI. Eigene Fingerstriche und Fotos kommen obendrauf. */
'use strict';

const SB_SIZES = ['Weit', 'Totale', 'Halbtotale', 'Amerikanisch', 'Halbnah', 'Nah', 'Groß', 'Detail', 'Italienisch'];
const SB_RIGS = ['Stativ', 'Hand', 'Gimbal', 'Slider', 'Drohne'];
const SB_POSES = [['steht', 'steht'], ['geht', 'geht'], ['sitzt', 'sitzt']];
const SB_POS = [['links', 'links'], ['mitte', 'Mitte'], ['rechts', 'rechts']];
const SB_MOTION = [['', 'keine'], ['links', '← nach links'], ['rechts', '→ nach rechts'], ['hin', '↓ zur Kamera'], ['weg', '↑ von der Kamera weg'], ['hoch', '↑ nach oben'], ['runter', '↓ nach unten']];
const SB_CAM = [['', 'keine'], ['schwenk-l', 'Schwenk ←'], ['schwenk-r', 'Schwenk →'], ['neigen-h', 'Neigen ↑'], ['neigen-r', 'Neigen ↓'], ['ran', 'Ranfahrt'], ['raus', 'Rausfahrt'], ['fahrt-l', 'Fahrt ←'], ['fahrt-r', 'Fahrt →'], ['zoom-rein', 'Zoom rein'], ['zoom-raus', 'Zoom raus'], ['kreis', 'Kreisfahrt']];
const SB_ANGLE = [['', 'normal'], ['unten', 'Untersicht'], ['oben', 'Vogelperspektive']];

// Standardwerte aus dem Shot (alte Shots ohne Storyboard-Angaben bekommen sinnvolle Vorgaben)
function sbOf(shot, p) {
  const sb = Object.assign({ persons: 1, pose: 'steht', pos: 'mitte', motion: '', cam: '', rig: '', angle: '', orient: '', product: true, own: false, strokes: [] }, shot.sb || {});
  if (!sb.orient) sb.orient = p && p.format === '9:16' ? '9:16' : '16:9';
  if (!sb.rig) { const m = shot.move || ''; sb.rig = /hand/i.test(m) ? 'Hand' : /gimbal/i.test(m) ? 'Gimbal' : /slider/i.test(m) ? 'Slider' : /drohne/i.test(m) ? 'Drohne' : /statisch|stativ/i.test(m) ? 'Stativ' : ''; }
  return sb;
}

// Kleiner Zufall mit festem Startwert → jede Skizze wackelt immer gleich (wirkt gezeichnet, springt aber nicht)
function sbRand(seed) { let s = 0; for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// Figur in Körper-Einheiten: Kopf oben bei 0, Füße bei 180, Mitte x = 0
function sbJoints(pose) {
  if (pose === 'geht') return { head: [0, 12], neck: [0, 26], sh: [[-17, 32], [17, 32]], el: [[-24, 60], [20, 58]], ha: [[-16, 86], [30, 82]], hip: [[-10, 96], [10, 96]], kn: [[-16, 136], [14, 134]], ft: [[-26, 178], [24, 176]] };
  if (pose === 'sitzt') return { head: [0, 12], neck: [0, 26], sh: [[-17, 32], [17, 32]], el: [[-23, 60], [23, 60]], ha: [[-14, 86], [14, 86]], hip: [[-11, 96], [11, 96]], kn: [[-22, 112], [22, 112]], ft: [[-20, 150], [20, 150]], seat: true };
  return { head: [0, 12], neck: [0, 26], sh: [[-17, 32], [17, 32]], el: [[-22, 61], [22, 61]], ha: [[-21, 89], [21, 89]], hip: [[-10, 96], [10, 96]], kn: [[-11, 137], [11, 137]], ft: [[-12, 178], [12, 178]] };
}
// Welcher Teil des Körpers ist bei welcher Einstellungsgröße im Bild (oben, unten in Körper-Einheiten)
const SB_WIN = { Weit: [-260, 200], Totale: [-140, 200], Halbtotale: [-14, 194], Amerikanisch: [-12, 142], Halbnah: [-10, 108], Nah: [-8, 70], 'Groß': [-5, 36], Detail: [40, 84], Italienisch: [5, 21] };

function sketchSVG(shot, p, opt = {}) {
  const sb = sbOf(shot, p);
  const vert = sb.orient === '9:16';
  const FW = vert ? 90 : 160, FH = vert ? 160 : 90;
  const M = opt.bare ? 0 : 16; // Rand für Kamera-Pfeile
  const VW = FW + M * 2, VH = FH + M * 2;
  const R = sbRand(shot.id || shot.title || 'x');
  const j = (v, a = 0.6) => v + (R() - 0.5) * a;
  const ink = '#1d1c1a', paper = '#fbfaf6', pencil = '#8d8a83', accent = '#e8572a';
  const size = SB_SIZES.includes(shot.size) ? shot.size : (shot.size === 'Amerikanisch' ? 'Amerikanisch' : 'Halbnah');
  let g = '';
  const line = (x1, y1, x2, y2, w = 0.8, c = ink) => `<path d="M${j(x1).toFixed(1)} ${j(y1).toFixed(1)} Q${j((x1 + x2) / 2, 1.2).toFixed(1)} ${j((y1 + y2) / 2, 1.2).toFixed(1)} ${j(x2).toFixed(1)} ${j(y2).toFixed(1)}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;

  // ---- Hintergrund im Bild
  const [wt, wb] = SB_WIN[size] || SB_WIN.Halbnah;
  const sc = FH / (wb - wt);                       // Körper-Einheit → Bild-Einheit
  const yOf = by => (by - wt) * sc;                 // Körper-y → Bild-y
  const horizon = sb.angle === 'unten' ? FH * 0.82 : sb.angle === 'oben' ? FH * 0.18 : yOf(150);
  if (['Weit', 'Totale', 'Halbtotale', 'Amerikanisch'].includes(size) && !shot.blobUrl) {
    const hy = Math.max(FH * 0.25, Math.min(FH * 0.92, horizon));
    g += line(0, hy, FW, hy, 0.5, pencil);
    for (const k of [-1.2, -0.5, 0.5, 1.2]) g += line(FW / 2 + k * FW * 0.18, hy, FW / 2 + k * FW * 0.9, FH, 0.35, pencil); // Boden-Fluchtlinien
  } else if (!shot.blobUrl) {
    for (let i = 0; i < 4; i++) { const x = FW * (0.08 + R() * 0.84); g += line(x, FH * 0.08, x + 3, FH * 0.3, 0.3, pencil); } // angedeutete Wand
  }

  // ---- Figuren
  const nP = Math.max(0, Math.min(3, sb.persons === '' || sb.persons == null ? 1 : +sb.persons));
  if (!sb.own && !shot.blobUrl && nP) {
    const n = nP;
    const cx0 = { links: 0.32, mitte: 0.5, rechts: 0.68 }[sb.pos] || 0.5;
    const spread = n === 1 ? [0] : n === 2 ? [-0.14, 0.14] : [-0.22, 0, 0.22];
    const J = sbJoints(sb.pose);
    for (let i = 0; i < n; i++) {
      const gap = Math.max(FW * (n === 3 ? 0.24 : 0.3), 44 * sc);
      const cx = FW * cx0 + (i - (n - 1) / 2) * gap;
      const X = bx => cx + bx * sc, Y = by => yOf(by);
      const tube = (a, b, w) => `<path d="M${X(a[0]).toFixed(1)} ${Y(a[1]).toFixed(1)} L${X(b[0]).toFixed(1)} ${Y(b[1]).toFixed(1)}" stroke="${ink}" stroke-width="${(w + 1.6) * sc}" stroke-linecap="round"/><path d="M${X(a[0]).toFixed(1)} ${Y(a[1]).toFixed(1)} L${X(b[0]).toFixed(1)} ${Y(b[1]).toFixed(1)}" stroke="${paper}" stroke-width="${w * sc}" stroke-linecap="round"/>`;
      let f = '';
      if (J.seat) f += `<rect x="${X(-26).toFixed(1)}" y="${Y(100).toFixed(1)}" width="${(52 * sc).toFixed(1)}" height="${(48 * sc).toFixed(1)}" fill="none" stroke="${pencil}" stroke-width="${0.8 * sc + 0.3}"/>`;
      // Beine (Hose dunkler)
      for (const s of [0, 1]) { f += tube(J.hip[s], J.kn[s], 11).replace(new RegExp(paper, 'g'), '#d9d6ce'); f += tube(J.kn[s], J.ft[s], 9.5).replace(new RegExp(paper, 'g'), '#d9d6ce'); }
      // Arme hinter dem Körper
      for (const s of [0, 1]) { f += tube(J.sh[s], J.el[s], 9); f += tube(J.el[s], J.ha[s], 8); }
      // Hoodie-Körper
      const tp = [[-19, 30], [19, 30], [16, 98], [-16, 98]];
      f += `<path d="M${tp.map(q => `${X(j(q[0], 1.5)).toFixed(1)} ${Y(j(q[1], 1.5)).toFixed(1)}`).join(' L')} Z" fill="${paper}" stroke="${ink}" stroke-width="${1.1 * sc + 0.35}" stroke-linejoin="round"/>`;
      f += `<path d="M${X(-8).toFixed(1)} ${Y(30).toFixed(1)} Q${X(0).toFixed(1)} ${Y(40).toFixed(1)} ${X(8).toFixed(1)} ${Y(30).toFixed(1)}" stroke="${ink}" stroke-width="${0.8 * sc + 0.3}" fill="none"/>`; // Kapuzenrand
      if (sb.product) f += `<text x="${X(0).toFixed(1)}" y="${Y(58).toFixed(1)}" font-family="Impact, 'Arial Black', sans-serif" font-size="${(7.5 * sc).toFixed(1)}" text-anchor="middle" fill="${accent}" transform="rotate(-4 ${X(0).toFixed(1)} ${Y(58).toFixed(1)})">EXAKT</text>`;
      // Hände
      for (const s of [0, 1]) f += `<circle cx="${X(J.ha[s][0]).toFixed(1)}" cy="${Y(J.ha[s][1]).toFixed(1)}" r="${(4.6 * sc).toFixed(1)}" fill="${paper}" stroke="${ink}" stroke-width="${0.9 * sc + 0.3}"/>`;
      // Kopf mit Gesicht
      f += `<ellipse cx="${X(0).toFixed(1)}" cy="${Y(13).toFixed(1)}" rx="${(10.5 * sc).toFixed(1)}" ry="${(12.5 * sc).toFixed(1)}" fill="${paper}" stroke="${ink}" stroke-width="${1.1 * sc + 0.35}"/>`;
      f += `<path d="M${X(-10).toFixed(1)} ${Y(9).toFixed(1)} Q${X(0).toFixed(1)} ${Y(-6).toFixed(1)} ${X(10).toFixed(1)} ${Y(8).toFixed(1)}" stroke="${ink}" stroke-width="${2.2 * sc}" fill="none" stroke-linecap="round"/>`; // Haare
      if (sc > 0.35) {
        f += `<circle cx="${X(-4).toFixed(1)}" cy="${Y(13).toFixed(1)}" r="${(1.1 * sc).toFixed(2)}" fill="${ink}"/><circle cx="${X(4).toFixed(1)}" cy="${Y(13).toFixed(1)}" r="${(1.1 * sc).toFixed(2)}" fill="${ink}"/>`;
        f += `<path d="M${X(-3).toFixed(1)} ${Y(19.5).toFixed(1)} Q${X(0).toFixed(1)} ${Y(21).toFixed(1)} ${X(3).toFixed(1)} ${Y(19.5).toFixed(1)}" stroke="${ink}" stroke-width="${0.6 * sc + 0.2}" fill="none" stroke-linecap="round"/>`;
      }
      g += f;
    }
  }
  if (shot.blobUrl) g = `<image href="${shot.blobUrl}" x="0" y="0" width="${FW}" height="${FH}" preserveAspectRatio="xMidYMid slice"/>`;

  // ---- eigene Fingerstriche
  for (const s of sb.strokes || []) {
    if (!s.pts || s.pts.length < 2) continue;
    const d = s.pts.map((q, i) => `${i ? 'L' : 'M'}${(q[0] * FW).toFixed(1)} ${(q[1] * FH).toFixed(1)}`).join(' ');
    g += `<path d="${d}" stroke="${s.c || ink}" stroke-width="${s.w || 1.4}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  // ---- weißer Pfeil im Bild = Motiv bewegt sich
  const whiteArrow = (x1, y1, x2, y2) => {
    const a = Math.atan2(y2 - y1, x2 - x1), L = Math.hypot(x2 - x1, y2 - y1), w = 3.2, hw = 7, hl = 8;
    const pts = [[0, -w / 2], [L - hl, -w / 2], [L - hl, -hw / 2], [L, 0], [L - hl, hw / 2], [L - hl, w / 2], [0, w / 2]];
    return `<path d="M${pts.map(q => `${(x1 + q[0] * Math.cos(a) - q[1] * Math.sin(a)).toFixed(1)} ${(y1 + q[0] * Math.sin(a) + q[1] * Math.cos(a)).toFixed(1)}`).join(' L')} Z" fill="#fff" stroke="${ink}" stroke-width="1" stroke-linejoin="round"/>`;
  };
  if (sb.motion) {
    const cx = FW * ({ links: 0.32, mitte: 0.5, rechts: 0.68 }[sb.pos] || 0.5);
    const wide = ['Weit', 'Totale', 'Halbtotale', 'Amerikanisch'].includes(size);
    const cy = Math.max(FH * 0.18, Math.min(FH * 0.82, wide ? yOf(60) : FH * 0.55));
    const side = Math.min(FW * 0.3, 26 * sc + 4), L = Math.min(FW, FH) * 0.3;
    const cl = v => Math.max(5, Math.min(FW - 5, v)), ch = v => Math.max(5, Math.min(FH - 5, v));
    const m = { links: [cx - side, cy, cx - side - L, cy], rechts: [cx + side, cy, cx + side + L, cy],
      hin: [cx + side, cy - L * 0.4, cx + side + L * 0.35, cy + L * 0.6], weg: [cx + side + L * 0.35, cy + L * 0.5, cx + side, cy - L * 0.5],
      hoch: [cx + side, cy + L * 0.5, cx + side, cy - L * 0.5], runter: [cx + side, cy - L * 0.5, cx + side, cy + L * 0.5] }[sb.motion];
    if (m) g += whiteArrow(cl(m[0]), ch(m[1]), cl(m[2]), ch(m[3]));
  }

  // ---- Rahmen + Beschriftungen
  let o = `<rect x="0" y="0" width="${FW}" height="${FH}" fill="${paper}"/><g clip-path="url(#c${opt.uid || ''})">${g}</g><rect x="0" y="0" width="${FW}" height="${FH}" fill="none" stroke="${ink}" stroke-width="1.4"/>`;
  const fs = vert ? 6.2 : 7;
  const label = [size === 'Weit' ? 'WEIT' : size.toUpperCase(), sb.angle === 'unten' ? 'UNTERSICHT' : sb.angle === 'oben' ? 'VOGEL' : ''].filter(Boolean).join(' · ');
  o += `<text x="3.5" y="${fs + 2}" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="${fs}" fill="${ink}" paint-order="stroke" stroke="${paper}" stroke-width="2.4">${label}</text>`;
  if (sb.rig) { const t = sb.rig.toUpperCase(), tw = t.length * fs * 0.62 + 5; o += `<rect x="${FW - tw - 3}" y="2.5" width="${tw}" height="${fs + 3}" fill="${ink}"/><text x="${FW - tw / 2 - 3}" y="${fs + 3.2}" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="${fs * 0.9}" text-anchor="middle" fill="#fff">${t}</text>`; }

  // ---- schwarze Pfeile außerhalb = Kamera bewegt sich
  let out = '';
  if (!opt.bare && sb.cam) {
    const blk = (x1, y1, x2, y2) => { const a = Math.atan2(y2 - y1, x2 - x1); return `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/><path d="M${x2} ${y2} L${(x2 - 5 * Math.cos(a - 0.45)).toFixed(1)} ${(y2 - 5 * Math.sin(a - 0.45)).toFixed(1)} L${(x2 - 5 * Math.cos(a + 0.45)).toFixed(1)} ${(y2 - 5 * Math.sin(a + 0.45)).toFixed(1)} Z" fill="${ink}"/>`; };
    const curve = (x1, y1, cx, cy, x2, y2) => { const a = Math.atan2(y2 - cy, x2 - cx); return `<path d="M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}" stroke="${ink}" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M${x2} ${y2} L${(x2 - 5 * Math.cos(a - 0.45)).toFixed(1)} ${(y2 - 5 * Math.sin(a - 0.45)).toFixed(1)} L${(x2 - 5 * Math.cos(a + 0.45)).toFixed(1)} ${(y2 - 5 * Math.sin(a + 0.45)).toFixed(1)} Z" fill="${ink}"/>`; };
    const txt = (x, y, t, anchor = 'middle') => `<text x="${x}" y="${y}" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="5.6" text-anchor="${anchor}" fill="${ink}">${t}</text>`;
    const T = -M * 0.45, B = FH + M * 0.62, Lx = -M * 0.5, Rx = FW + M * 0.5;
    switch (sb.cam) {
      case 'schwenk-l': out = curve(FW * 0.7, T, FW * 0.5, T - 6, FW * 0.3, T) + txt(FW / 2, T - 6.5, 'SCHWENK'); break;
      case 'schwenk-r': out = curve(FW * 0.3, T, FW * 0.5, T - 6, FW * 0.7, T) + txt(FW / 2, T - 6.5, 'SCHWENK'); break;
      case 'neigen-h': out = curve(Lx, FH * 0.72, Lx - 6, FH * 0.5, Lx, FH * 0.28) + `<text transform="translate(${Lx - 8} ${FH / 2}) rotate(-90)" font-family="Helvetica, Arial" font-weight="700" font-size="5.6" text-anchor="middle" fill="${ink}">NEIGEN</text>`; break;
      case 'neigen-r': out = curve(Lx, FH * 0.28, Lx - 6, FH * 0.5, Lx, FH * 0.72) + `<text transform="translate(${Lx - 8} ${FH / 2}) rotate(-90)" font-family="Helvetica, Arial" font-weight="700" font-size="5.6" text-anchor="middle" fill="${ink}">NEIGEN</text>`; break;
      case 'ran': out = blk(FW / 2, FH + M - 2, FW / 2, FH + 3) + txt(FW / 2 + 5, FH + M - 4, 'RAN', 'start'); break;
      case 'raus': out = blk(FW / 2, FH + 3, FW / 2, FH + M - 2) + txt(FW / 2 + 5, FH + M - 4, 'RAUS', 'start'); break;
      case 'fahrt-l': out = blk(FW * 0.68, B, FW * 0.32, B) + txt(FW / 2, B + 6.5, 'FAHRT'); break;
      case 'fahrt-r': out = blk(FW * 0.32, B, FW * 0.68, B) + txt(FW / 2, B + 6.5, 'FAHRT'); break;
      case 'zoom-rein': case 'zoom-raus': {
        const inn = sb.cam === 'zoom-rein', d = 9;
        for (const [cx, cy, sx, sy] of [[0, 0, -1, -1], [FW, 0, 1, -1], [0, FH, -1, 1], [FW, FH, 1, 1]]) {
          const far = [cx + sx * d, cy + sy * d], near = [cx + sx * 2, cy + sy * 2];
          out += inn ? blk(far[0], far[1], near[0], near[1]) : blk(near[0], near[1], far[0], far[1]);
        }
        out += txt(FW / 2, FH + M - 3, inn ? 'ZOOM REIN' : 'ZOOM RAUS'); break;
      }
      case 'kreis': out = curve(FW * 0.15, T + 2, FW * 0.5, T - 12, FW * 0.85, T + 2) + txt(FW / 2, T - 8, 'KREISFAHRT'); break;
    }
  }
  const W = opt.width ? `width="${opt.width}"` : '';
  return `<svg class="sketch" viewBox="${-M} ${-M} ${VW} ${VH}" ${W} xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Skizze Shot ${shot.n || ''}"><defs><clipPath id="c${opt.uid || ''}"><rect x="0" y="0" width="${FW}" height="${FH}"/></clipPath></defs>${o}${out}</svg>`;
}

// Bild-URLs für Fotos-Shots nachladen (Blob → URL), dann Skizzen in einem Bereich zeichnen
async function sbHydrate(root, p) {
  for (const el of root.querySelectorAll('[data-sketch]')) {
    const s = Store.get('shots', el.dataset.sketch); if (!s) continue;
    const shot = Object.assign({}, s);
    if (s.blob && (s.sb || {}).photo !== false) shot.blobUrl = await Store.blobUrl(s.blob);
    el.innerHTML = sketchSVG(shot, p, { bare: el.dataset.bare === '1', uid: el.dataset.sketch + (el.dataset.bare || '') });
  }
}

// ---------- Zeichenfläche im Shot-Fenster (Finger/Maus) ----------
function sbPad(box, getShot, onChange) {
  const cv = document.createElement('canvas'); cv.className = 'sb-pad';
  box.appendChild(cv);
  let draw = false, cur = null, color = '#1d1c1a';
  const size = () => { const r = box.querySelector('.sketch rect') ? box.querySelector('svg').getBoundingClientRect() : box.getBoundingClientRect(); return r; };
  const frameRect = () => {
    const svg = box.querySelector('svg'); if (!svg) return null;
    const r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
    const k = r.width / vb.width;
    const sb = sbOf(getShot(), null); const vert = sb.orient === '9:16';
    const FW = vert ? 90 : 160, FH = vert ? 160 : 90;
    return { x: r.left + (-vb.x) * k, y: r.top + (-vb.y) * k, w: FW * k, h: FH * k };
  };
  const pos = e => { const f = frameRect(); return f ? [Math.max(0, Math.min(1, (e.clientX - f.x) / f.w)), Math.max(0, Math.min(1, (e.clientY - f.y) / f.h))] : [0, 0]; };
  cv.addEventListener('pointerdown', e => { if (!box.classList.contains('drawing')) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); draw = true; cur = { c: color, w: 1.4, pts: [pos(e)] }; getShot().sb.strokes.push(cur); });
  cv.addEventListener('pointermove', e => { if (!draw) return; const p = pos(e), l = cur.pts[cur.pts.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.006) { cur.pts.push(p); onChange(); } });
  const up = () => { if (!draw) return; draw = false; if (cur && cur.pts.length > 2) cur.pts = sbSmooth(cur.pts); onChange(); cur = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  return { setColor: c => { color = c; } };
}
// Striche glätten (Chaikin) → sieht weniger zittrig aus
function sbSmooth(pts) {
  let p = pts;
  for (let k = 0; k < 2; k++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); }
    q.push(p[p.length - 1]); p = q;
  }
  return p.map(q => [+q[0].toFixed(4), +q[1].toFixed(4)]);
}

// ---------- Storyboard als PDF (A4 quer, 6 Shots pro Seite) ----------
async function storyboardPdf(p) {
  const shots = shotsOf(p.id); if (!shots.length) { toast('Noch keine Shots'); return; }
  toast('PDF wird erstellt …');
  const PW = 1754, PH = 1240, per = 6, pages = [];
  const blobToData = b => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
  const svgImg = svg => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
  for (let pg = 0; pg * per < shots.length; pg++) {
    const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH;
    const c = cv.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, PW, PH);
    c.fillStyle = '#1d1c1a'; c.font = 'bold 40px Helvetica, Arial, sans-serif'; c.fillText(`Storyboard · ${p.name}`, 70, 86);
    c.font = '22px Helvetica, Arial, sans-serif'; c.fillStyle = '#6b6862';
    c.fillText(`${projDate(p) ? fmtDate(projDate(p)) + ' · ' : ''}Weißer Pfeil im Bild = Motiv bewegt sich · Schwarzer Pfeil außerhalb = Kamera bewegt sich · Seite ${pg + 1}`, 70, 124);
    const cols = 3, cw = (PW - 140) / cols, ch = (PH - 190) / 2;
    const part = shots.slice(pg * per, pg * per + per);
    for (let i = 0; i < part.length; i++) {
      const s = part[i], col = i % cols, row = Math.floor(i / cols);
      const x0 = 70 + col * cw, y0 = 160 + row * ch;
      const shot = Object.assign({}, s);
      if (s.blob) { const b = await Store.getBlob(s.blob); if (b) shot.blobUrl = await blobToData(b); }
      const svg = sketchSVG(shot, p, { uid: 'pdf' + i });
      const img = await svgImg(svg);
      const boxW = cw - 30, boxH = ch - 130;
      const k = Math.min(boxW / img.width, boxH / img.height);
      const iw = img.width * k, ih = img.height * k;
      c.drawImage(img, x0 + (boxW - iw) / 2, y0, iw, ih);
      c.fillStyle = '#1d1c1a'; c.font = 'bold 26px Helvetica, Arial, sans-serif';
      c.fillText(`${s.n}  ${(s.title || 'Shot').slice(0, 38)}`, x0, y0 + ih + 36);
      c.font = '20px Helvetica, Arial, sans-serif'; c.fillStyle = '#55524c';
      const meta = [s.size, s.dur ? 'ca. ' + fmtSec(s.dur) : '', (SB_CAM.find(m => m[0] === (s.sb || {}).cam) || ['', ''])[1] === 'keine' ? '' : (SB_CAM.find(m => m[0] === (s.sb || {}).cam) || ['', ''])[1]].filter(Boolean).join(' · ');
      c.fillText(meta, x0, y0 + ih + 64);
      if (s.desc) { c.fillStyle = '#6b6862'; c.fillText(s.desc.replace(/\s+/g, ' ').slice(0, 58), x0, y0 + ih + 90); }
    }
    pages.push(new Uint8Array(await (await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.88))).arrayBuffer()));
  }
  const pdf = jpegPagesToPdf(pages, PW, PH, 841.89, 595.28);
  await download(`Storyboard_${p.name.replace(/[^\w\-äöüÄÖÜß ]/g, '').replace(/\s+/g, '-')}.pdf`, pdf);
}
// Mehrere JPEG-Seiten → eine PDF (eigener kleiner PDF-Bauer, ohne fremde Bibliothek)
function jpegPagesToPdf(jpgs, iw, ih, W, H) {
  const enc = s => new TextEncoder().encode(s);
  const n = jpgs.length, objs = [];
  objs.push(enc('<< /Type /Catalog /Pages 2 0 R >>'));
  objs.push(enc(`<< /Type /Pages /Kids [${jpgs.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] /Count ${n} >>`));
  jpgs.forEach((jpg, i) => {
    const pg = 3 + i * 3, im = pg + 1, ct = pg + 2, content = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
    objs.push(enc(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${ct} 0 R >>`));
    objs.push({ jpg });
    objs.push(enc(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
  });
  const parts = [enc('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')]; let off = parts[0].length; const xref = [];
  const push = u => { parts.push(u); off += u.length; };
  objs.forEach((o, i) => {
    xref.push(off); push(enc(`${i + 1} 0 obj\n`));
    if (o.jpg) { push(enc(`<< /Type /XObject /Subtype /Image /Width ${iw} /Height ${ih} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${o.jpg.length} >>\nstream\n`)); push(o.jpg); push(enc('\nendstream')); }
    else push(o);
    push(enc('\nendobj\n'));
  });
  const xrefPos = off;
  push(enc(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${xref.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`));
  return new Blob(parts, { type: 'application/pdf' });
}
