(() => {
  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('js');
  document.querySelectorAll('.rule').forEach(r => r.textContent = (r.dataset.p || '-').repeat(500));

  // Workflow trace: lines appear once, when it scrolls into view
  const term = document.getElementById('trace');
  if (term) new IntersectionObserver((e, o) => {
    if (!e[0].isIntersecting) return;
    term.querySelectorAll('.ln').forEach((l, i) => setTimeout(() => l.classList.add('on'), rm ? 0 : i * 650));
    o.disconnect();
  }, { threshold: .4 }).observe(term);

  // ---- 3D model: the kif-symbol.svg shapes, extruded into a point cloud
  const circle = Array.from({ length: 14 }, (_, i) => [102 + 4 * Math.cos(i / 14 * 6.2832), 30 + 4 * Math.sin(i / 14 * 6.2832)]);
  const PARTS = [
    { c: 0, d: 7, p: [[22,18],[42,18],[42,55],[44,59],[42,63],[42,110],[22,110]] },
    { c: 1, d: 7, p: [[46,55],[56,55],[85,18],[109,18],[71,58],[46,60]] },
    { c: 0, d: 7, p: [[53,65],[70,65],[108,110],[83,110],[53,72]] },
    { c: 2, d: 10, p: [[57,59],[65,59],[65,69],[57,69]] },
    { c: 2, d: 8, p: circle }
  ];
  const COL = ['#F3F4F8', '#8B7CFF', '#65D9E8'];
  const pts = [];
  const add = (x, y, z, nx, ny, nz, c) => pts.push([x - 65, y - 64, z, nx, ny, nz, c]);
  const inside = (x, y, p) => {
    let o = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [a, b] = p[i], [c, d] = p[j];
      if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) o = !o;
    }
    return o;
  };
  for (const { p, d, c } of PARTS) {
    const xs = p.map(v => v[0]), ys = p.map(v => v[1]);
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++)
      for (let x = Math.min(...xs); x <= Math.max(...xs); x++)
        if (inside(x + .5, y + .5, p)) { add(x, y, d, 0, 0, 1, c); add(x, y, -d, 0, 0, -1, c); }
    for (let i = 0; i < p.length; i++) {
      const [a, b] = p[i], [e, f] = p[(i + 1) % p.length], dx = e - a, dy = f - b, L = Math.hypot(dx, dy);
      let nx = dy / L, ny = -dx / L;
      if (inside((a + e) / 2 + nx * .6, (b + f) / 2 + ny * .6, p)) { nx = -nx; ny = -ny; }
      for (let s = 0; s < L; s += .8) for (let z = -d; z <= d; z++) add(a + dx * s / L, b + dy * s / L, z, nx, ny, 0, c);
    }
  }

  const cv = document.getElementById('kif3d'), out = document.getElementById('readout');
  if (!cv) return;
  const cx = cv.getContext('2d');
  const RAMP = ' .,:;-=+*#%@', GLYPHS = '01<>/\\[]{}#$%&';
  let W, H, cols, rows, cw, ch, fs;
  let tx = 0, ty = 0, mx = 0, my = 0, px = -1, py = -1, raf = 0, t0 = performance.now();

  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2), r = cv.getBoundingClientRect();
    W = r.width; H = r.height;
    cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fs = Math.max(9, Math.min(14, W / 46));
    cx.font = `700 ${fs}px "JetBrains Mono",ui-monospace,Menlo,Consolas,monospace`;
    cx.textBaseline = 'top';
    cw = cx.measureText('M').width; ch = fs * 1.05;
    cols = Math.floor(W / cw); rows = Math.floor(H / ch);
  }

  function frame(now) {
    const t = (now - t0) / 1000;
    mx += (tx - mx) * .08; my += (ty - my) * .08;
    const ay = mx * 1.0 + (rm ? 0 : Math.sin(t * .6) * .35), ax = -my * .5 + (rm ? 0 : Math.sin(t * .45) * .08);
    const cy = Math.cos(ay), sy = Math.sin(ay), cp = Math.cos(ax), sp = Math.sin(ax);
    const n = cols * rows, zb = new Float32Array(n).fill(-1e9), br = new Float32Array(n), cc = new Uint8Array(n);
    const sc = Math.min(cols * cw, rows * ch) / 122, ox = cols * cw / 2, oy = rows * ch / 2;
    for (const q of pts) {
      const x1 = q[0] * cy + q[2] * sy, z1 = -q[0] * sy + q[2] * cy;
      const y1 = q[1] * cp - z1 * sp, z2 = q[1] * sp + z1 * cp;
      const nx = q[3] * cy + q[5] * sy, nz1 = -q[3] * sy + q[5] * cy;
      const ny = q[4] * cp - nz1 * sp, nz = q[4] * sp + nz1 * cp;
      if (nz < 0) continue;
      const f = 320 / (320 - z2), ci = ((ox + x1 * f * sc) / cw) | 0, ri = ((oy + y1 * f * sc) / ch) | 0;
      if (ci < 0 || ci >= cols || ri < 0 || ri >= rows) continue;
      const k = ri * cols + ci;
      if (z2 <= zb[k]) continue;
      zb[k] = z2; cc[k] = q[6];
      br[k] = Math.min(1, .18 + .82 * Math.max(0, -.4 * nx - .5 * ny + .77 * nz));
    }
    cx.clearRect(0, 0, W, H);
    const reveal = rm ? 1 : Math.min(1, t / 1.4) * (rows + 3);
    for (let r = 0; r < rows; r++) {
      if (r > reveal) break;
      for (let c = 0; c < cols; c++) {
        const k = r * cols + c;
        if (zb[k] < -1e8) continue;
        let b = br[k], g;
        if (reveal - r < 2.5) b = 1;
        if (px >= 0) {
          const d = Math.hypot((c + .5) * cw - px, (r + .5) * ch - py);
          if (d < 90) { const w = 1 - d / 90; b = Math.min(1, b + w * .5); if (w > .35 && Math.random() < w * .5) g = GLYPHS[(Math.random() * GLYPHS.length) | 0]; }
        }
        g = g || RAMP[(b * (RAMP.length - 1)) | 0];
        if (g === ' ') continue;
        cx.globalAlpha = .35 + .65 * b; cx.fillStyle = COL[cc[k]];
        cx.fillText(g, c * cw, r * ch);
      }
    }
    cx.globalAlpha = 1;
    out.textContent = `yaw ${(ay * 57.3).toFixed(1).padStart(6)}   pitch ${(ax * 57.3).toFixed(1).padStart(6)}   ${pts.length} points`;
    raf = requestAnimationFrame(frame);
  }

  addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect();
    tx = (e.clientX / innerWidth - .5) * 2; ty = (e.clientY / innerHeight - .5) * 2;
    px = e.clientX - r.left; py = e.clientY - r.top;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { tx = ty = 0; px = -1; });
  new ResizeObserver(size).observe(cv);
  new IntersectionObserver(e => {
    cancelAnimationFrame(raf);
    if (e[0].isIntersecting) raf = requestAnimationFrame(frame);
  }).observe(cv);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(size);
  size();
})();
