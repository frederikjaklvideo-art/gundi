/* Gundi – Sucher (wie FrameUp, vereinfacht): Handykamera + Bildrahmen der A6700 mit gewählter Brennweite.
   Näherung: Brennweite × 1,55 (APS-C) wird mit der Kleinbild-Brennweite der Handy-Hauptkamera verglichen.
   Weiter als das Handy-Objektiv geht nicht – dann zeigt der Sucher einen Hinweis. */
'use strict';

const VF_LENSES = [18, 24, 35, 50, 85, 135, 200, 300];
const APSC_CROP = 36 / 23.3;

function openViewfinder(pid) {
  const proj = pid ? project(pid) : null;
  const st = {
    focal: UI.vfFocal || 35,
    orient: proj && proj.format === '16:9' ? '16:9' : '9:16',
    phoneEq: parseFloat(localStorageGet('gundi.phoneEq')) || 24,
    stream: null,
  };
  const root = document.createElement('div');
  root.className = 'vf';
  root.innerHTML = `
    <div class="vf-stage"><video playsinline muted autoplay></video><div class="vf-frame"></div><div class="vf-info"></div><div class="vf-msg" hidden></div></div>
    <div class="vf-bar">
      <div class="lenses">${VF_LENSES.map(f => `<button data-f="${f}">${f} mm</button>`).join('')}</div>
      <input type="range" min="10" max="300" step="1" aria-label="Brennweite">
      <div class="vf-row">
        <button class="btn small" data-vf="close">Schließen</button>
        <button class="btn small" data-vf="orient"></button>
        <button class="vf-shoot" data-vf="shoot" aria-label="Foto speichern"></button>
        <button class="btn small" data-vf="phone">Handy ${st.phoneEq} mm</button>
      </div>
    </div>`;
  document.body.appendChild(root);
  const video = root.querySelector('video'), frame = root.querySelector('.vf-frame'), info = root.querySelector('.vf-info'), msg = root.querySelector('.vf-msg'), range = root.querySelector('input[type=range]'), stage = root.querySelector('.vf-stage');

  const layout = () => {
    const W = stage.clientWidth, H = stage.clientHeight, A = st.orient === '16:9' ? 16 / 9 : 9 / 16, m = 18;
    let fw = W - m * 2, fh = fw / A;
    if (fh > H - m * 2) { fh = H - m * 2; fw = fh * A; }
    Object.assign(frame.style, { width: fw + 'px', height: fh + 'px', left: (W - fw) / 2 + 'px', top: (H - fh) / 2 + 'px' });
    const k = st.focal * APSC_CROP / st.phoneEq;
    video.style.transform = `scale(${Math.max(1, k)})`;
    info.textContent = `A6700 · ${st.focal} mm · ${st.orient}${k < 1 ? ' · weiter als Handy' : ''}`;
    root.querySelectorAll('[data-f]').forEach(b => b.classList.toggle('on', +b.dataset.f === st.focal));
    range.value = st.focal;
    root.querySelector('[data-vf=orient]').textContent = st.orient === '9:16' ? 'Hochformat' : 'Querformat';
    UI.vfFocal = st.focal;
  };
  const close = () => { if (st.stream) st.stream.getTracks().forEach(t => t.stop()); window.removeEventListener('resize', layout); root.remove(); };

  root.addEventListener('click', async e => {
    const f = e.target.closest('[data-f]'); if (f) { st.focal = +f.dataset.f; layout(); return; }
    const a = e.target.closest('[data-vf]'); if (!a) return;
    if (a.dataset.vf === 'close') close();
    if (a.dataset.vf === 'orient') { st.orient = st.orient === '9:16' ? '16:9' : '9:16'; layout(); }
    if (a.dataset.vf === 'phone') {
      const opts = [13, 24, 26, 28];
      st.phoneEq = opts[(opts.indexOf(st.phoneEq) + 1) % opts.length];
      localStorageSet('gundi.phoneEq', String(st.phoneEq)); a.textContent = `Handy ${st.phoneEq} mm`; layout();
      toast('Kleinbild-Brennweite der Handykamera: bei den meisten iPhones 24 oder 26 mm');
    }
    if (a.dataset.vf === 'shoot') await snap();
  });
  range.addEventListener('input', () => { st.focal = +range.value; layout(); });
  window.addEventListener('resize', layout);

  async function snap() {
    if (!video.videoWidth) { toast('Kamera läuft noch nicht'); return; }
    const W = stage.clientWidth, H = stage.clientHeight, vw = video.videoWidth, vh = video.videoHeight;
    const c = Math.max(W / vw, H / vh), s = Math.max(1, st.focal * APSC_CROP / st.phoneEq), dispW = vw * c * s, dispH = vh * c * s;
    const r = frame.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    const fx = r.left - sr.left, fy = r.top - sr.top;
    const sx = (fx - (W - dispW) / 2) / (c * s), sy = (fy - (H - dispH) / 2) / (c * s), sw = r.width / (c * s), sh = r.height / (c * s);
    const cv = document.createElement('canvas');
    const outW = st.orient === '16:9' ? 1920 : 1080; cv.width = outW; cv.height = Math.round(outW * r.height / r.width);
    cv.getContext('2d').drawImage(video, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
    const blob = await new Promise(res => cv.toBlob(res, 'image/jpeg', 0.85));
    const id = await Store.putBlob(blob);
    const label = `Sucher · A6700 ${st.focal} mm · ${st.orient}`;
    if (pid) { Store.put('board', { pid, kind: 'bild', blob: id, section: 'Location', text: label }); toast('Bild unter Location gespeichert'); }
    else { Store.put('refs', { blob: id, title: label, tags: ['Sucher'], note: '' }); toast('Bild in den Referenzen gespeichert'); }
    root.animate([{ opacity: .3 }, { opacity: 1 }], { duration: 180 });
  }

  layout();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    msg.hidden = false; msg.textContent = 'Dieses Gerät oder dieser Browser gibt die Kamera hier nicht frei. In Safari (nicht als App) klappt es meist.';
    return;
  }
  navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } }, audio: false })
    .then(s => { st.stream = s; video.srcObject = s; return video.play(); })
    .catch(err => { msg.hidden = false; msg.textContent = 'Kein Kamerazugriff (' + (err && err.name || 'Fehler') + '). In den Einstellungen Kamera für Safari erlauben oder den EXAKT Planer einmal direkt in Safari öffnen.'; });
}
