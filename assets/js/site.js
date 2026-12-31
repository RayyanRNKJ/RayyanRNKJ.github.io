(() => {
  const doc = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  /* Mobile menu */
  const btn = document.querySelector('.menu-btn');
  const menu = document.getElementById('menu');
  if (btn && menu) {
    const setOpen = (open) => {
      doc.classList.toggle('menu-open', open);
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      menu.toggleAttribute('inert', !open);
      if (open) menu.querySelector('a')?.focus();
    };
    setOpen(false);
    btn.addEventListener('click', () => setOpen(!doc.classList.contains('menu-open')));
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && doc.classList.contains('menu-open')) { setOpen(false); btn.focus(); }
    });
    window.matchMedia('(min-width: 900px)').addEventListener('change', (e) => { if (e.matches) setOpen(false); });
  }

  /* Pixel dissolve on primary buttons */
  const CELL = 8;
  const TOTAL = 260; // ms for the sweep
  const build = (el) => {
    let layer = el.querySelector('.btn__px');
    if (!layer) {
      layer = document.createElement('span');
      layer.className = 'btn__px';
      layer.setAttribute('aria-hidden', 'true');
      el.prepend(layer);
    }
    const w = el.offsetWidth, h = el.offsetHeight;
    if (!w || !h) return;
    const cols = Math.ceil(w / CELL), rows = Math.ceil(h / CELL);
    if (layer.dataset.size === `${cols}x${rows}`) return;
    layer.dataset.size = `${cols}x${rows}`;
    layer.style.gridTemplateColumns = `repeat(${cols}, ${CELL}px)`;
    layer.style.gridAutoRows = `${CELL}px`;
    const frag = document.createDocumentFragment();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const d = Math.round(((c / cols) * 0.7 + Math.random() * 0.3) * TOTAL);
        const i = document.createElement('i');
        i.style.setProperty('--d', d);
        frag.appendChild(i);
      }
    }
    layer.replaceChildren(frag);
  };
  const primaries = [...document.querySelectorAll('.btn--primary')];
  if (primaries.length) {
    const ro = 'ResizeObserver' in window ? new ResizeObserver((entries) => entries.forEach((e) => build(e.target))) : null;
    primaries.forEach((el) => {
      if (ro) ro.observe(el); else build(el);
      const on = () => el.classList.add('is-lit');
      const off = () => el.classList.remove('is-lit');
      el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' || finePointer.matches) on(); });
      el.addEventListener('pointerleave', off);
      el.addEventListener('focus', () => { if (el.matches(':focus-visible')) on(); });
      el.addEventListener('blur', off);
    });
  } else {
    doc.classList.add('no-px');
  }

  /* Square cursor follower: fine pointers only, off for reduced motion.
     Centred on the pointer, eases behind it with time-based smoothing (same feel at 60Hz and 120Hz),
     grows over links and buttons, and opens into a cyanotype window on the hero portrait. */
  if (finePointer.matches && !reduce.matches) {
    const sq = document.createElement('div');
    sq.className = 'cursor-sq';
    sq.setAttribute('aria-hidden', 'true');
    const dot = document.createElement('span');
    sq.appendChild(dot);
    document.body.appendChild(sq);

    const BASE = 10, LINK = 32, WIN = 160;
    const TAU_POS = 0.085, TAU_SIZE = 0.075; // seconds: lower is snappier
    const HOT = 'a, button, [role="button"]';

    // Cyanotype window on the portrait (wide layout only, where the desktop crop is shown)
    const portrait = document.querySelector('.hero__portrait');
    const wide = window.matchMedia('(min-width: 700px)');
    let cy = null, cyReady = false, cyLoading = false;
    const loadCy = () => {
      if (cyLoading || !portrait) return;
      cyLoading = true;
      const url = portrait.dataset.reveal;
      if (!url) return;
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => {
        cy = document.createElement('span');
        cy.className = 'cy-window';
        cy.setAttribute('aria-hidden', 'true');
        cy.style.backgroundImage = `url("${url}")`;
        portrait.appendChild(cy);
        cyReady = true;
        if (inPhoto) ts = WIN;
        kick();
      };
      im.src = url;
    };

    let tx = -100, ty = -100, x = tx, y = ty, s = BASE, ts = BASE, inPhoto = false, winMode = false, raf = 0, last = 0;
    const tick = (now) => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      const kp = 1 - Math.exp(-dt / TAU_POS), ks = 1 - Math.exp(-dt / TAU_SIZE);
      x += (tx - x) * kp; y += (ty - y) * kp; s += (ts - s) * ks;
      const settled = Math.abs(tx - x) < 0.05 && Math.abs(ty - y) < 0.05 && Math.abs(ts - s) < 0.05;
      if (settled) { x = tx; y = ty; s = ts; }
      sq.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      // the square becomes the window inside the photo, and stays one while it shrinks back on leave
      if (inPhoto && cyReady) winMode = true;
      else if (winMode && s < BASE + 1) winMode = false;
      dot.style.transform = `scale(${winMode ? 0 : s / BASE})`;
      if (cy) {
        if (winMode) {
          const b = portrait.getBoundingClientRect(), h = s / 2, cx = x - b.left, cyy = y - b.top;
          cy.style.clipPath = `inset(${cyy - h}px ${b.width - cx - h}px ${b.height - cyy - h}px ${cx - h}px)`;
        }
        cy.classList.toggle('is-open', winMode);
      }
      raf = settled ? 0 : requestAnimationFrame(tick);
    };
    const kick = () => { if (!raf) { last = 0; raf = requestAnimationFrame(tick); } };

    const target = (el) => {
      inPhoto = !!(portrait && !doc.classList.contains('scene-on') && wide.matches && el?.closest?.('.hero__portrait'));
      if (inPhoto) { loadCy(); ts = cyReady ? WIN : BASE; }
      else ts = el?.closest?.(HOT) ? LINK : BASE;
    };

    document.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') { sq.classList.remove('is-on'); return; }
      tx = e.clientX; ty = e.clientY;
      if (!sq.classList.contains('is-on')) { x = tx; y = ty; sq.classList.add('is-on'); }
      target(e.target);
      kick();
    }, { passive: true });
    // the page scrolls under a still mouse, so check again what is below it
    window.addEventListener('scroll', () => {
      if (!sq.classList.contains('is-on')) return;
      target(document.elementFromPoint(tx, ty)); kick();
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { sq.classList.remove('is-on'); ts = BASE; inPhoto = false; kick(); });
    document.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') sq.classList.remove('is-on'); });
  }

  /* Section fade-up, once */
  const items = document.querySelectorAll('.reveal, .silver-text');
  if (reduce.matches || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-in'));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.05 });
    items.forEach((el) => io.observe(el));
  }
})();
