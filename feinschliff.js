/* EXAKT Planer – Feinschliff (08.12.2026): nur Optik, keine Abläufe.
   Welle beim Tippen, Erfolgs-Funken beim Abhaken, weiche Ränder an Scroll-Leisten,
   Mond/Sonne-Wechsel am Hell/Dunkel-Knopf. */
'use strict';
(function () {
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- Welle beim Tippen (Arbeitsansicht; die Model-Ansicht hat ihre eigene) ----
  const RIPPLE = '.btn, .chip, .icon-btn, .proj-card, .tile, .shot, .gear-row, .road-card, .nav-link, #tabbar a, .menu-tile, .vid-head, .take-good';
  document.addEventListener('pointerdown', e => {
    if (calm()) return;
    const t = e.target.closest(RIPPLE);
    if (!t || t.closest('.gm-page, .gm-invite, .gm-welcome') || t.disabled) return;
    const r = t.getBoundingClientRect(), s = Math.max(r.width, r.height) * 1.25;
    const w = document.createElement('span');
    w.className = 'gm-ripple';
    w.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
    t.classList.add('has-ripple');
    t.appendChild(w); setTimeout(() => w.remove(), 650);
  }, { passive: true });

  // ---- Erfolgs-Moment: Funken + Pop, wenn etwas erledigt wird ----
  const COLORS = ['oklch(0.75 0.14 67)', 'oklch(0.63 0.14 62)', 'oklch(0.60 0.13 150)', 'oklch(0.85 0.09 80)'];
  function sparks(x, y, n = 14) {
    if (calm()) return;
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + Math.random() * .5, d = 26 + Math.random() * 30;
      const el = document.createElement('i');
      el.className = 'spark';
      el.style.cssText = `left:${x - 3}px;top:${y - 3}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 8}px;--rot:${Math.round(Math.random() * 360)}deg;--c:${COLORS[i % COLORS.length]}`;
      document.body.appendChild(el); setTimeout(() => el.remove(), 750);
    }
  }
  // Nach dem Neuzeichnen das passende Element wiederfinden und kurz poppen lassen
  function popLater(sel) { setTimeout(() => { const el = document.querySelector(sel); if (el) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } }, 40); }
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act="toggle-shot"], [data-fx="task-toggle"], [data-fx="check-toggle"], [data-act="pack-toggle"], [data-act="take"][data-ok="1"], [data-fx="cast-toggle"]');
    if (!t) return;
    const id = t.dataset.id, key = t.dataset.act ? `[data-act="${t.dataset.act}"]` : `[data-fx="${t.dataset.fx}"]`;
    const becomesDone = t.matches('input') ? t.checked : t.matches('[data-act="take"]') ? true : t.matches('[data-fx="cast-toggle"]') ? !t.classList.contains('on') : !t.classList.contains('ok');
    if (becomesDone) sparks(e.clientX || t.getBoundingClientRect().left + 14, e.clientY || t.getBoundingClientRect().top + 14);
    if (id) popLater(`${key}[data-id="${id}"]`);
    else if (t.dataset.cid) popLater(`${key}[data-cid="${t.dataset.cid}"]`);
  }, true);
  // Auswahl-Chips (Format, Größe, Bewegung …) poppen beim Wählen
  document.addEventListener('click', e => {
    const c = e.target.closest('.chip'); if (!c || calm()) return;
    setTimeout(() => { if (c.isConnected && c.classList.contains('on')) { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); } }, 10);
  });
  // Leiste unten: Symbol hüpft beim Wechseln
  document.addEventListener('click', e => {
    const a = e.target.closest('#tabbar a'); if (!a) return;
    const href = a.getAttribute('href');
    setTimeout(() => { const n = href && document.querySelector(`#tabbar a[href="${href}"]`); if (n) { n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); } }, 30);
  });

  // ---- Weiche Ränder an waagerechten Leisten, nur wo noch Inhalt kommt ----
  const SCROLLERS = '.shot-strip, .sub-chips, .dm-top';
  function fade(el) {
    const max = el.scrollWidth - el.clientWidth;
    el.classList.toggle('fade-l', max > 2 && el.scrollLeft > 2);
    el.classList.toggle('fade-r', max > 2 && el.scrollLeft < max - 2);
  }
  let raf = 0;
  const scan = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => document.querySelectorAll(SCROLLERS).forEach(fade)); };
  document.addEventListener('scroll', e => { if (e.target.matches && e.target.matches(SCROLLERS)) fade(e.target); }, true);
  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  addEventListener('resize', scan);

  // ---- Mond ↔ Sonne am Hell/Dunkel-Knopf ----
  const MOON = '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>';
  const SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>';
  const setIcon = () => { const s = document.querySelector('#btn-theme svg'); if (s) s.innerHTML = themeIsDark() ? SUN : MOON; };
  document.addEventListener('click', e => {
    const b = e.target.closest('#btn-theme'); if (!b) return;
    b.classList.remove('swap-in'); b.classList.add('swap-out');
    setTimeout(() => { setIcon(); b.classList.remove('swap-out'); void b.offsetWidth; b.classList.add('swap-in'); }, calm() ? 0 : 160);
  }, true);
  if (document.readyState !== 'loading') setIcon(); else addEventListener('DOMContentLoaded', setIcon);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', setIcon);
})();
