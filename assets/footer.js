/* The name in the footer is a sheet of bonded atoms (a honeycomb cut to the letters). At rest it is plain type.
   Where the pointer goes, the letters give way to the atoms under them: springs hold each bond, a bond stretched too
   far breaks (amber, dashed) and forms again when the atoms come back. With no pointer a slow visitor crosses it.
   No dependencies. Off under reduced motion, with "Pause motion", off screen, and with no script: then it is just type. */
(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  if (calm.matches || !("IntersectionObserver" in window) || !("ResizeObserver" in window)) return;
  const dc = document.getElementById("dc-root");
  let tries = 0;
  // Project pages rebuild their content once when ready (dc.js), so take the footer that is left after that.
  const go = () => {
    if (dc && !dc.hasAttribute("data-dc-ready") && tries++ < 60) return setTimeout(go, 50);
    const ft = document.querySelector("footer.ft");
    if (ft) (document.fonts ? document.fonts.load("800 80px 'Bricolage Grotesque'") : Promise.resolve()).then(() => start(ft), () => {});
  };
  if (document.readyState === "complete") go(); else addEventListener("load", go, { once: true });

  function start(ft) {
    const box = ft.querySelector(".ft-name"), link = box.querySelector("a"), cv = box.querySelector("canvas"), g = cv.getContext("2d");
    if (!g) return;
    ft.classList.add("is-live");
    const BG = getComputedStyle(ft).backgroundColor, C = ["#DCEFEE", "#5FD8CC", "#F6B84D"];
    let W = 0, H = 0, a = 8, R = 80, N = 0, lines = [], hx, hy, x, y, vx, vy, heat, kind, A, B, off;
    let raf = 0, last = 0, seen = false, wake = 0;
    const lens = { x: -999, y: -999, vx: 0, vy: 0, on: false, t: -1e9 }, ghost = { line: 0, p: 0, rest: .6 };
    const paused = () => ft.querySelector(".k-still")?.getAttribute("aria-pressed") === "true" || (() => { try { return localStorage.getItem("still") === "1"; } catch { return false; } })();

    function build() {
      const c = cv.getBoundingClientRect(), css = getComputedStyle(link), fs = parseFloat(css.fontSize), d = Math.min(2, devicePixelRatio || 1);
      W = c.width; H = c.height; if (!W || !H) return;
      cv.width = Math.round(W * d); cv.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0);
      a = Math.max(5.4, Math.min(11, fs * .043)); R = fs * .52;
      // Stamp the letters where the page put them, then keep the lattice sites that fall inside.
      const m = document.createElement("canvas"); m.width = Math.ceil(W); m.height = Math.ceil(H);
      const k = m.getContext("2d", { willReadFrequently: true }); k.font = `800 ${fs}px 'Bricolage Grotesque'`;
      const r = document.createRange(), t = k.measureText("M"); lines = [];
      for (const s of link.querySelectorAll("span")) {
        const n = s.firstChild, w = s.getBoundingClientRect(); let base = 0;
        for (let i = 0; i < n.length; i++) {
          r.setStart(n, i); r.setEnd(n, i + 1); const b = r.getBoundingClientRect();
          base = b.top - c.top + t.fontBoundingBoxAscent * b.height / (t.fontBoundingBoxAscent + t.fontBoundingBoxDescent);
          k.fillText(n.data[i], b.left - c.left, base);
        }
        const l = lines[lines.length - 1], y0 = base - fs * .34;
        if (l && Math.abs(l.y - y0) < 4) l.r = w.right - c.left; else lines.push({ l: w.left - c.left, r: w.right - c.left, y: y0 });
      }
      const px = k.getImageData(0, 0, m.width, m.height).data, sx = a * Math.sqrt(3) / 2, sy = a / 2, at = new Map(), P = [];
      for (let j = 0; j * sy < H; j++) for (let i = 0; i * sx < W; i++) {
        const q = j % 6; if (!((q === 0 || q === 4) && i % 2 === 0 || (q === 1 || q === 3) && i % 2 === 1)) continue;
        if (px[((j * sy | 0) * m.width + (i * sx | 0)) * 4 + 3] > 110) { at.set(i * 1e4 + j, P.length); P.push([i, j]); }
      }
      N = P.length; const F = () => new Float32Array(N);
      hx = F(); hy = F(); x = F(); y = F(); vx = F(); vy = F(); heat = F(); kind = new Uint8Array(N);
      const e = [];
      P.forEach(([i, j], n) => {
        x[n] = hx[n] = i * sx; y[n] = hy[n] = j * sy;
        const u = (i * 7349 + j * 9151) % 23; kind[n] = u === 3 ? 2 : u === 9 || u === 17 ? 1 : 0;
        for (const [p, q] of [[1, 1], [-1, 1], [0, 2]]) { const o = at.get((i + p) * 1e4 + j + q); if (o !== undefined) e.push(n, o); }
      });
      const M = e.length / 2; A = new Uint16Array(M); B = new Uint16Array(M); off = new Float32Array(M);
      for (let i = 0; i < M; i++) { A[i] = e[2 * i]; B[i] = e[2 * i + 1]; }
      g.clearRect(0, 0, W, H);
    }

    function visitor(dt) {
      const l = lines[ghost.line]; if (!l) return false;
      if (ghost.rest > 0) { ghost.rest -= dt; lens.on = false; return true; }
      const span = l.r - l.l + 2 * R; ghost.p += dt * Math.max(130, span / 7);
      const nx = l.l - R + ghost.p, ny = l.y + Math.sin(ghost.p / span * 9) * R * .45;
      lens.vx = (nx - lens.x) / dt; lens.vy = (ny - lens.y) / dt; if (Math.abs(lens.vx) > 900) lens.vx = lens.vy = 0;
      lens.x = nx; lens.y = ny; lens.on = true;
      if (ghost.p > span) { ghost.p = 0; ghost.line = (ghost.line + 1) % lines.length; ghost.rest = ghost.line ? .1 : 3; lens.on = false; }
      return true;
    }

    function frame(now) {
      raf = 0; if (!seen || calm.matches) return;
      const dt = Math.min(.033, Math.max(.004, (now - last) / 1000 || .016)); last = now;
      const stop = paused(), byHand = now - lens.t < 3500;
      if (stop) lens.on = false; else if (!byHand) visitor(dt);
      let hot = 0;
      const fx = new Float32Array(N), fy = new Float32Array(N), push = a * 230, lim = 1.6 * a;
      for (let i = 0; i < A.length; i++) {
        const p = A[i], q = B[i]; if (heat[p] + heat[q] < .02) { off[i] = 0; continue; }
        const dx = x[q] - x[p], dy = y[q] - y[p], L = Math.hypot(dx, dy) || 1;
        if (off[i]) { if (L < 1.2 * a) off[i] = 0; continue; }
        if (L > lim) { off[i] = 1; continue; }
        const f = 190 * (L - a) / L; fx[p] += f * dx; fy[p] += f * dy; fx[q] -= f * dx; fy[q] -= f * dy;
      }
      const damp = Math.exp(-6.5 * dt);
      for (let i = 0; i < N; i++) {
        let on = 0;
        if (lens.on) {
          const dx = hx[i] - lens.x, dy = hy[i] - lens.y, D = Math.hypot(dx, dy);
          if (D < R) {
            on = 1 - D / R; const ex = x[i] - lens.x, ey = y[i] - lens.y, E = Math.hypot(ex, ey) || 1, w = on * on * push;
            fx[i] += w * ex / E + on * lens.vx * 2; fy[i] += w * ey / E + on * lens.vy * 2;
          }
        }
        const want = Math.min(1, on * 2.6);
        heat[i] = want > heat[i] ? Math.min(want, heat[i] + dt * 7) : Math.max(want, heat[i] - dt * .75);
        if (heat[i] < .004) { heat[i] = 0; x[i] = hx[i]; y[i] = hy[i]; vx[i] = vy[i] = 0; continue; }
        hot++;
        const s = 46 + 90 * (1 - heat[i]);
        vx[i] = (vx[i] + dt * (fx[i] + s * (hx[i] - x[i]))) * damp; vy[i] = (vy[i] + dt * (fy[i] + s * (hy[i] - y[i]))) * damp;
        x[i] += vx[i] * dt; y[i] += vy[i] * dt;
      }
      lens.vx *= .86; lens.vy *= .86;
      draw();
      if (hot || lens.on || (!stop && ghost.rest < .1 && !byHand)) raf = requestAnimationFrame(frame);
      else if (!stop) { clearTimeout(wake); wake = setTimeout(() => { ghost.rest = 0; kick(); }, byHand ? 3600 : ghost.rest * 1000); }
    }

    function draw() {
      g.clearRect(0, 0, W, H);
      g.fillStyle = BG; g.beginPath();
      for (let i = 0; i < N; i++) if (heat[i]) { const r = 1.8 * a * Math.min(1, heat[i] * 1.5); g.moveTo(hx[i] + r, hy[i]); g.arc(hx[i], hy[i], r, 0, 7); }
      g.fill();
      g.lineCap = "round";
      // Four passes by strength, so the canvas changes style a handful of times and not once per bond.
      for (let s = 1; s <= 4; s++) {
        g.globalAlpha = s / 4; g.strokeStyle = "#7FB9B8"; g.lineWidth = a * .17; g.beginPath();
        for (let i = 0; i < A.length; i++) { const p = A[i], q = B[i]; if (!off[i] && Math.ceil(Math.min(heat[p], heat[q]) * 4) === s) { g.moveTo(x[p], y[p]); g.lineTo(x[q], y[q]); } }
        g.stroke();
        for (let c = 0; c < 3; c++) {
          g.fillStyle = C[c]; g.beginPath(); const r = a * (c ? .36 : .23);
          for (let i = 0; i < N; i++) if (kind[i] === c && Math.ceil(heat[i] * 4) === s) { g.moveTo(x[i] + r, y[i]); g.arc(x[i], y[i], r, 0, 7); }
          g.fill();
        }
      }
      g.globalAlpha = .9; g.strokeStyle = "#F6B84D"; g.lineWidth = a * .13; g.setLineDash([a * .28, a * .34]); g.beginPath();
      for (let i = 0; i < A.length; i++) if (off[i]) { const p = A[i], q = B[i]; if (Math.hypot(x[p] - x[q], y[p] - y[q]) < 3.2 * a) { g.moveTo(x[p], y[p]); g.lineTo(x[q], y[q]); } }
      g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    }

    const kick = () => { if (!raf && seen && !calm.matches) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const move = (e) => {
      if (paused()) return;
      const c = cv.getBoundingClientRect(), now = performance.now(), nx = e.clientX - c.left, ny = e.clientY - c.top, dt = Math.max(8, now - lens.t) / 1000;
      const v = (n, o) => dt > .12 ? 0 : Math.max(-700, Math.min(700, (n - o) / dt));
      lens.vx = v(nx, lens.x); lens.vy = v(ny, lens.y); lens.x = nx; lens.y = ny; lens.t = now; lens.on = true; kick();
    };
    ft.addEventListener("pointermove", move, { passive: true });
    ft.addEventListener("pointerdown", move, { passive: true });
    for (const n of ["pointerleave", "pointercancel"]) ft.addEventListener(n, () => { if (performance.now() - lens.t < 3500) lens.on = false; ghost.p = 0; ghost.rest = 1; });
    ft.addEventListener("click", (e) => { if (e.target.closest(".k-still")) kick(); });
    calm.addEventListener?.("change", () => { if (calm.matches) { g.clearRect(0, 0, W, H); ft.classList.remove("is-live"); } });
    new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; if (seen) kick(); }).observe(box);
    let w0 = 0, t0 = 0;
    new ResizeObserver(() => { const w = Math.round(box.clientWidth); if (w === w0) return; clearTimeout(t0); t0 = setTimeout(() => { w0 = w; build(); kick(); }, w0 ? 180 : 0); }).observe(box);
  }
})();
