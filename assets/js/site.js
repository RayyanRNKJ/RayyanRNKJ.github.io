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

  /* Square cursor follower: fine pointers only, off for reduced motion */
  if (finePointer.matches && !reduce.matches) {
    const sq = document.createElement('div');
    sq.className = 'cursor-sq';
    sq.setAttribute('aria-hidden', 'true');
    document.body.appendChild(sq);
    let tx = -100, ty = -100, x = tx, y = ty, raf = 0;
    const tick = () => {
      x += (tx - x) * 0.18; y += (ty - y) * 0.18;
      sq.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      raf = (Math.abs(tx - x) > 0.1 || Math.abs(ty - y) > 0.1) ? requestAnimationFrame(tick) : 0;
    };
    const HOT = 'a, button, [role="button"], .halftone';
    document.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') { sq.classList.remove('is-on'); return; }
      tx = e.clientX + 10; ty = e.clientY + 14;
      if (!sq.classList.contains('is-on')) { x = tx; y = ty; sq.classList.add('is-on'); }
      sq.classList.toggle('is-hot', !!e.target.closest?.(HOT));
      if (!raf) raf = requestAnimationFrame(tick);
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => sq.classList.remove('is-on'));
    document.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') sq.classList.remove('is-on'); });
  }

  /* Halftone lens on photos: dot-matrix tinted from the photo around the cursor */
  const photos = document.querySelectorAll('.hero__portrait, .card__img, .cs-figure');
  if (finePointer.matches && !reduce.matches && photos.length) {
    const DOT = 5; // grid pitch in css px: fine enough to keep detail readable
    const RADIUS = 88;
    photos.forEach((box) => {
      const img = box.querySelector('img');
      if (!img) return;
      box.classList.add('halftone');
      let cv, ctx, lum, rgb, cols, rows, dpr, mx = 0, my = 0, r = 0, target = 0, raf = 0;
      const prep = () => {
        const w = box.clientWidth, h = box.clientHeight;
        if (!w || !h || !img.complete || !img.naturalWidth) return false;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (!cv) {
          cv = document.createElement('canvas');
          cv.setAttribute('aria-hidden', 'true');
          box.appendChild(cv);
          ctx = cv.getContext('2d');
        }
        cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
        cols = Math.ceil(w / DOT); rows = Math.ceil(h / DOT);
        // sample the image as drawn (object-fit: cover) onto a cols x rows grid
        const s = document.createElement('canvas');
        s.width = cols; s.height = rows;
        const sc = s.getContext('2d', { willReadFrequently: true });
        const iw = img.naturalWidth, ih = img.naturalHeight;
        // place the whole image in destination space: with srcset, naturalWidth is density-corrected,
        // so source-rect cropping would read the wrong region at 2x
        const k = Math.max(w / iw, h / ih) / DOT;
        const dw = iw * k, dh = ih * k;
        sc.drawImage(img, (cols - dw) / 2, (rows - dh) / 2, dw, dh);
        const d = sc.getImageData(0, 0, cols, rows).data;
        lum = new Float32Array(cols * rows);
        rgb = d;
        for (let i = 0; i < lum.length; i++) lum[i] = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
        // stretch levels to the image's own range so faces and UI keep their shapes
        let lo = 1, hi = 0;
        for (const v of lum) { if (v < lo) lo = v; if (v > hi) hi = v; }
        const span = Math.max(0.2, hi - lo);
        for (let i = 0; i < lum.length; i++) lum[i] = (lum[i] - lo) / span;
        box.dataset.ht = `${w}x${h}`;
        return true;
      };
      const draw = () => {
        r += (target - r) * 0.16;
        const done = Math.abs(target - r) < 0.5;
        if (done) r = target;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, cv.width, cv.height);
        if (r > 1) {
          const c0 = Math.max(0, Math.floor((mx - r) / DOT)), c1 = Math.min(cols - 1, Math.ceil((mx + r) / DOT));
          const r0 = Math.max(0, Math.floor((my - r) / DOT)), r1 = Math.min(rows - 1, Math.ceil((my + r) / DOT));
          // each cell: paper square + ink dot sized by darkness, fading out toward the rim
          for (let y = r0; y <= r1; y++) for (let x = c0; x <= c1; x++) {
            const cx = x * DOT + DOT / 2, cy = y * DOT + DOT / 2;
            const dist = Math.hypot(cx - mx, cy - my);
            if (dist > r) continue;
            ctx.globalAlpha = Math.min(1, (r - dist) / 10); // short, clean edge
            const i = y * cols + x, R = rgb[i * 4], G = rgb[i * 4 + 1], B = rgb[i * 4 + 2];
            // duotone from the photo itself: light tint behind, deep tint for the dot, so the lens blends in
            const mix = (v, to, t) => Math.round(v + (to - v) * t);
            ctx.fillStyle = `rgb(${mix(R, 255, .55)},${mix(G, 255, .55)},${mix(B, 255, .55)})`;
            ctx.fillRect(x * DOT, y * DOT, DOT, DOT);
            const rad = (DOT / 2) * Math.pow(1 - lum[i], 0.8) * 0.95; // lighter midtones read clearer
            if (rad < 0.35) continue;
            ctx.fillStyle = `rgb(${mix(R, 10, .6)},${mix(G, 10, .6)},${mix(B, 10, .6)})`;
            ctx.beginPath();
            ctx.arc(cx, cy, rad, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
        raf = done ? 0 : requestAnimationFrame(draw);
      };
      const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };
      const pos = (e) => { const b = box.getBoundingClientRect(); mx = (e.clientX - b.left) * (box.clientWidth / b.width); my = (e.clientY - b.top) * (box.clientHeight / b.height); };
      box.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse') return;
        if (box.dataset.ht !== `${box.clientWidth}x${box.clientHeight}` && !prep()) return;
        pos(e); target = RADIUS; kick();
      });
      box.addEventListener('pointermove', (e) => { if (!cv || e.pointerType !== 'mouse') return; pos(e); target = RADIUS; kick(); }, { passive: true });
      box.addEventListener('pointerleave', () => { if (!cv) return; target = 0; kick(); });
    });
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
