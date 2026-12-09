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
        i.style.setProperty('--r', TOTAL - d);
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
