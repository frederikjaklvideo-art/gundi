// ======================================================================
// Look „Set“ (Test, v7): Schalter, Wischen im Dreh-Modus, Klappen-Feedback,
// Vibration und Seitenübergänge. Lädt nach app.js und hängt sich nur ein.
// Ohne html.look-neu bleibt alles beim Alten.
// ======================================================================
const LOOK = { enter: null, lastKey: '' };
function lookPref() { return localStorageGet('gundi.look') || ''; }
function lookOn() {
  const p = lookPref();
  if (p) return p === 'neu';
  try { return isChef() && !isPreview(); } catch (e) { return false; }
}
function lookApply() {
  const on = lookOn();
  document.documentElement.classList.toggle('look-neu', on);
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = on ? (document.documentElement.dataset.theme === 'light' ? '#eeece5' : '#0a0a0a') : '#111111';
}

// Vibration: Android über vibrate, iPhone über den Schalter-Trick (Safari ab iOS 18)
const lkHapticEl = (() => {
  const l = document.createElement('label');
  l.setAttribute('aria-hidden', 'true');
  l.style.cssText = 'position:fixed;left:-99px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
  l.innerHTML = '<input type="checkbox" switch tabindex="-1">';
  document.body.appendChild(l);
  return l;
})();
function haptic(ms = 12) {
  try { if (navigator.vibrate) { navigator.vibrate(ms); return; } lkHapticEl.click(); } catch (e) { }
}

// Klappe nach jedem Take
function lookClap(good, big, small) {
  document.querySelectorAll('.lk-clap').forEach(x => x.remove());
  const d = document.createElement('div');
  d.className = 'lk-clap ' + (good ? 'good' : 'bad');
  d.innerHTML = `<div class="lk-sl"><i class="top"></i><i class="bot"></i></div><b>${h(big)}</b><small>${h(small)}</small>`;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 950);
}
// Vor dem eigentlichen Klick (Fenster-Phase) Text merken und Klappe zeigen
window.addEventListener('click', e => {
  if (!lookOn()) return;
  const b = e.target.closest('[data-act="take"]'); if (!b) return;
  const good = b.dataset.ok === '1';
  const card = b.closest('.cur-shot');
  const tn = card && card.querySelector('.take-now b');
  const isF = !tn;
  const nTxt = tn ? tn.textContent.trim() : '';
  const n = parseInt(nTxt.replace(/\D/g, ''), 10) || 1;
  const slate = card && card.querySelector('.slate');
  const shotN = slate ? slate.lastChild.textContent.trim() : '';
  if (good) lookClap(true, isF ? `${shotN} ✓` : `Take ${n}`, isF ? 'Im Kasten' : `Shot ${shotN} im Kasten`);
  else lookClap(false, isF ? 'Nochmal' : `Take ${n + 1}`, isF ? 'Nächster Versuch' : 'Nochmal');
  haptic(good ? [10, 40, 18] : 14);
  LOOK.enter = good ? 'r' : 'l';
}, true);

// ---------- Wischen auf der Shot-Karte ----------
let lkDrag = null;
function lkStamps(card) {
  if (!card.querySelector('.lk-stamp')) {
    const isF = !card.querySelector('.take-now');
    card.insertAdjacentHTML('afterbegin', `<span class="lk-stamp good">${isF ? 'Im Kasten' : 'Take gut'}</span><span class="lk-stamp bad">Nochmal</span>`);
  }
  return [card.querySelector('.lk-stamp.good'), card.querySelector('.lk-stamp.bad')];
}
document.addEventListener('pointerdown', e => {
  if (!lookOn() || (e.pointerType === 'mouse' && e.button !== 0)) return;
  const card = e.target.closest('.cur-shot'); if (!card) return;
  if (e.target.closest('input, textarea, select, button, a, .shot-strip, .take-dock')) return;
  if (!card.querySelector('[data-act="take"]')) return;
  lkDrag = { card, id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, on: false, lx: e.clientX, lt: performance.now(), v: 0 };
});
document.addEventListener('pointermove', e => {
  const d = lkDrag; if (!d || e.pointerId !== d.id) return;
  const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
  if (!d.on) {
    if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { lkDrag = null; return; }
    if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    d.on = true; d.card.classList.remove('lk-back', 'lk-enter-r', 'lk-enter-l'); d.card.classList.add('lk-drag');
    d.stamps = lkStamps(d.card);
    try { d.card.setPointerCapture(e.pointerId); } catch (err) { }
  }
  e.preventDefault();
  const now = performance.now();
  d.v = (e.clientX - d.lx) / Math.max(1, now - d.lt); d.lx = e.clientX; d.lt = now;
  d.dx = dx;
  // leichter Widerstand, kleine Drehung wie eine Karte in der Hand
  d.card.style.transform = `translateX(${dx}px) rotate(${dx / 28}deg)`;
  const k = Math.min(1, Math.abs(dx) / 110);
  d.stamps[0].style.opacity = dx > 0 ? k : 0;
  d.stamps[1].style.opacity = dx < 0 ? k : 0;
  if (!d.armed && Math.abs(dx) > d.card.offsetWidth * .33) { d.armed = true; haptic(8); }
  if (d.armed && Math.abs(dx) < d.card.offsetWidth * .33) d.armed = false;
}, { passive: false });
function lkEnd(e) {
  const d = lkDrag; if (!d || (e && e.pointerId !== d.id)) return;
  lkDrag = null;
  if (!d.on) return;
  const card = d.card, w = card.offsetWidth;
  card.classList.remove('lk-drag');
  const fling = Math.abs(d.v) > .8 && Math.abs(d.dx) > 90 && Math.sign(d.v) === Math.sign(d.dx);
  if (Math.abs(d.dx) > w * .33 || fling) {
    const dir = d.dx > 0 ? 1 : -1;
    card.classList.add('lk-fly');
    card.style.transform = `translateX(${dir * w * 1.25}px) rotate(${dir * 16}deg)`;
    card.style.opacity = '0';
    const btn = card.querySelector(dir > 0 ? '.take-good' : '.take-bad');
    setTimeout(() => { if (btn) btn.click(); }, 170);
    // Falls nichts neu gezeichnet wurde: Karte zurückholen
    setTimeout(() => { if (card.isConnected && card.classList.contains('lk-fly')) { card.classList.remove('lk-fly'); card.classList.add('lk-back'); card.style.transform = ''; card.style.opacity = ''; card.querySelectorAll('.lk-stamp').forEach(x => (x.style.opacity = 0)); } }, 700);
  } else {
    card.classList.add('lk-back');
    card.style.transform = '';
    d.stamps.forEach(s => (s.style.opacity = 0));
  }
}
document.addEventListener('pointerup', lkEnd);
document.addEventListener('pointercancel', lkEnd);

// ---------- Nach jedem Neuzeichnen ----------
function lookAfterRender() {
  lookApply();
  if (!lookOn()) return;
  const r = UI.route || {};
  const key = [r.name, r.id, r.tab, r.sub].join('/');
  const v = document.getElementById('view');
  if (v && key !== LOOK.lastKey) {
    v.classList.remove('lk-in'); void v.offsetWidth; v.classList.add('lk-in');
    LOOK.lastKey = key;
  }
  const card = document.querySelector('.cur-shot');
  if (card) {
    if (LOOK.enter) { card.classList.add(LOOK.enter === 'r' ? 'lk-enter-r' : 'lk-enter-l'); LOOK.enter = null; }
    const dock = card.querySelector('.take-dock');
    if (dock && !card.querySelector('.lk-hint')) {
      const isF = !card.querySelector('.take-now');
      dock.insertAdjacentHTML('beforebegin', `<div class="lk-hint"><b class="l">← Nochmal</b><span>Karte wischen</span><b class="r">${isF ? 'Im Kasten' : 'Take gut'} →</b></div>`);
    }
  }
}
const _lkRender = render;
render = function () { const out = _lkRender.apply(this, arguments); try { lookAfterRender(); } catch (e) { console.warn(e); } return out; };

// ---------- Schalter unter Mehr ----------
function lookToggleCard() {
  if (!canManage()) return '';
  const on = lookOn();
  return `<div class="card lk-toggle"><div><h2 style="margin:0">Neuer Look</h2><p class="faint" style="margin:4px 0 0">Test: dunkel, große Schrift, Wischen im Dreh-Modus.</p></div><button class="btn ${on ? 'warm' : ''}" data-act="look-toggle">${on ? 'An' : 'Aus'}</button></div>`;
}
const _lkMore = viewMore;
viewMore = function () { return _lkMore.apply(this, arguments).replace('<div class="stack" style="max-width:720px">', '<div class="stack" style="max-width:720px">' + lookToggleCard()); };
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act="look-toggle"]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  localStorageSet('gundi.look', lookOn() ? 'alt' : 'neu');
  haptic(10); render();
  toast(lookOn() ? 'Neuer Look an' : 'Alter Look');
}, true);

lookApply();
if (document.getElementById('view') && document.getElementById('view').innerHTML) render();
