/* Pixel scene on the home page. The portrait rests on screen, breaks into pixels, the pixels turn ink
   and Selected work opens out of the black. Native scroll. Off for reduced motion. */
(() => {
  const root = document.documentElement;
  const photo = document.querySelector('.hero__portrait'), hold = document.querySelector('.hero__hold'), stick = document.querySelector('.hero__stick');
  if (!photo || !hold || !stick) return;
  const img = photo.querySelector('img');
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  const cv = document.createElement('canvas'); cv.className = 'scene'; cv.setAttribute('aria-hidden', 'true');
  stick.appendChild(cv);
  const ctx = cv.getContext('2d');
  let g = null, p = 0, tp = 0, raf = 0, last = 0, drawn = -1;

  const measure = () => {
    if (mq.matches) return;
    const W = root.clientWidth, wide = W >= 700, stickH = stick.offsetHeight;
    root.style.setProperty('--stick', stickH + 'px');
    // The sticky offset is 100svh minus the block's height, which gives the small viewport height without mobile toolbar jumps
    const vh = parseFloat(getComputedStyle(stick).top) + stickH || innerHeight;
    const holdLen = hold.offsetHeight - stickH, rest = (wide ? .4 : .15) * vh; // rest: portrait left untouched
    const key = [W, vh, stickH, img.currentSrc, img.naturalWidth, devicePixelRatio].join();
    if (g && g.key === key) return;
    const b = photo.getBoundingClientRect(), sb = stick.getBoundingClientRect(), y0 = b.top, y1 = sb.bottom;
    const h0 = hold.getBoundingClientRect().top + scrollY + stickH - vh; // scroll where the hold begins
    const cols = W < 700 ? 26 : 60, z = W / cols, rows = Math.ceil((y1 - y0) / z), H = y1 - y0;
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.style.top = (y0 - sb.top) + 'px'; cv.style.left = -sb.left + 'px'; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    // average grey of the photo under each cell
    const off = document.createElement('canvas'); off.width = cols; off.height = rows;
    const o = off.getContext('2d', { willReadFrequently: true });
    o.imageSmoothingQuality = 'high'; o.fillStyle = '#ddd'; o.fillRect(0, 0, cols, rows);
    const k = Math.max(b.width / img.naturalWidth, b.height / img.naturalHeight);
    const sw = b.width / k, sh = b.height / k, shift = rows * z - H;
    if (img.naturalWidth) o.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, b.left / z, shift / z, b.width / z, b.height / z);
    const px = o.getImageData(0, 0, cols, rows).data, cells = [];
    let s = 11;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      s = s * 16807 % 2147483647;
      const up = 1 - (r + .5) / rows;
      const X = v => Math.round(v * dpr) / dpr, x = X(c * z), y = X(r * z - shift);
      cells.push({ x, y, w: X((c + 1) * z) - x, h: X((r + 1) * z - shift) - y, t: .7 * (up * .72 + s / 2147483647 * .28), v: px[(r * cols + c) * 4] });
    }
    const start = Math.max(8, h0 + rest), end = h0 + holdLen + .45 * vh; // ends as Selected work reaches mid screen
    g = { key, cells, W, H, dpr, start, end, ph: { x: b.left, w: b.width, h: b.height } };
    drawn = -1; onScroll(); p = tp; draw();
  };

  const draw = () => {
    if (p === drawn) return; drawn = p;
    const { cells, W, H, dpr, ph } = g;
    root.classList.toggle('scene-on', p > .45);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    if (p <= 0) return;
    if (p >= 1) { ctx.fillStyle = '#0a0a0a'; ctx.fillRect(0, 0, W, H); return; }
    ctx.save(); ctx.beginPath(); ctx.rect(ph.x, 0, ph.w, ph.h); ctx.clip();
    for (const c of cells) {
      const q = (p - c.t) / .3; if (q < 0 || q >= .67) continue;
      const v = q < .4 ? c.v : Math.round(c.v * .42 + 6);
      ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(c.x, c.y, c.w, c.h);
    }
    ctx.restore(); ctx.fillStyle = '#0a0a0a';
    for (const c of cells) if ((p - c.t) / .3 >= .67) ctx.fillRect(c.x, c.y, c.w, c.h);
  };
  const tick = (now) => {
    const dt = Math.min(.05, (now - (last || now - 16)) / 1000); last = now;
    p += (tp - p) * (1 - Math.exp(-dt / .07));
    if (Math.abs(tp - p) < .002) p = tp;
    draw(); raf = p === tp ? 0 : requestAnimationFrame(tick);
  };
  const onScroll = () => {
    if (!g) return;
    tp = Math.min(1, Math.max(0, (scrollY - g.start) / (g.end - g.start)));
    if (tp > .995) tp = 1;
    if (!raf && tp !== p) { last = 0; raf = requestAnimationFrame(tick); }
  };
  const setMotion = () => {
    root.classList.toggle('hold', !mq.matches);
    if (!mq.matches) return measure();
    cancelAnimationFrame(raf); raf = 0; g = null; p = tp = 0; drawn = -1;
    root.classList.remove('scene-on'); ctx.clearRect(0, 0, cv.width, cv.height);
  };
  mq.addEventListener('change', setMotion);
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', measure);
  new ResizeObserver(measure).observe(hold);
  img.addEventListener('load', measure);
  setMotion();
  document.fonts?.ready.then(measure);
})();
