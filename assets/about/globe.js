/* The globe on /about/: real coastlines (land.js), one pin for each place in STOPS, and a line between them.
   It turns from place to place by itself, a press on a place goes there, and a drag spins it. The picture under it
   (globe.svg, made by scripts/about_still.mjs from this same file) is what shows with no script.
   "Pause motion" and reduced motion leave it still with every pin in view; presses and drags keep working. */
((G) => {
  const INK = "#122323", SEA = "#007273", LAND = "#FFF4E0", AMBER = "#F6B84D", CLAY = "#D9694A", RAD = Math.PI / 180;
  // at: the true place, [lon, lat]. see: where the globe rests to show it. side: which way its year hangs.
  const STOPS = [
    { year: "2013", at: [-77.037, 38.907], see: [-62, 30], fill: CLAY, side: -1 },
    { year: "2015", at: [35.918, 56.859], see: [22, 42], fill: AMBER, side: 1 },
  ];
  const ALL = [-25, 42]; // every pin in view
  const W = 600, H = 640, CX = 292, CY = 292, R = 232;

  const vec = (lon, lat) => { const c = Math.cos(lat * RAD); return [c * Math.cos(lon * RAD), c * Math.sin(lon * RAD), Math.sin(lat * RAD)]; };
  const rings = (G.ABOUT_LAND || []).map((d) => {
    const pts = []; let x = 0, y = 0;
    for (let i = 0; i < d.length; i += 2) { x += d[i]; y += d[i + 1]; pts.push([x / 10, y / 10]); }
    return { pts, v: pts.map((p) => vec(...p)) };
  });
  const [A, B] = STOPS.map((s) => vec(...s.at)), GAP = Math.acos(A[0] * B[0] + A[1] * B[1] + A[2] * B[2]);
  const LINE = Array.from({ length: 73 }, (_, i) => {
    const t = i / 72, a = Math.sin((1 - t) * GAP) / Math.sin(GAP), b = Math.sin(t * GAP) / Math.sin(GAP), up = 1 + .16 * Math.sin(Math.PI * t);
    return [0, 1, 2].map((k) => (a * A[k] + b * B[k]) * up);
  });
  const onLand = (lon, lat) => {
    let hit = false;
    for (const { pts } of rings) for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [x, y] = pts[i], [u, v] = pts[j];
      if (y > lat !== v > lat && lon < ((u - x) * (lat - y)) / (v - y) + x) hit = !hit;
    }
    return hit;
  };

  /* One frame. s: { lon, lat, line (0 to 1), pins [0 to 1, 0 to 1], on (a stop or -1), dot (0 to 1 or -1) } */
  function draw(g, s) {
    const l = s.lon * RAD, p = s.lat * RAD, sl = Math.sin(l), cl = Math.cos(l), sp = Math.sin(p), cp = Math.cos(p);
    // right, up, towards you
    const put = ([x, y, z]) => { const f = x * cl + y * sl; return [y * cl - x * sl, z * cp - f * sp, f * cp + z * sp]; };
    const X = (q) => CX + q[0] * R, Y = (q) => CY - q[1] * R;
    const disc = (r) => { g.beginPath(); g.arc(CX, CY, r, 0, 2 * Math.PI); };
    const both = (fill, w) => { g.fillStyle = fill; g.fill(); g.strokeStyle = INK; g.lineWidth = w; g.stroke(); };
    g.clearRect(0, 0, W, H); g.lineJoin = g.lineCap = "round";

    // the stand
    g.beginPath(); g.moveTo(CX - 96, 622); g.bezierCurveTo(CX - 90, 588, CX - 26, 594, CX - 18, 556); g.lineTo(CX + 18, 556); g.bezierCurveTo(CX + 26, 594, CX + 90, 588, CX + 96, 622); g.closePath(); both(CLAY, 4);
    const r1 = R + 22, r2 = R + 42, a1 = -62 * RAD, a2 = 100 * RAD;
    g.beginPath(); g.arc(CX, CY, r2, a1, a2); g.arc(CX, CY, r1, a2, a1, true); g.closePath(); both(AMBER, 4);
    for (const a of [a1 + .05, a2 - .05]) { g.beginPath(); g.moveTo(CX + (R - 4) * Math.cos(a), CY + (R - 4) * Math.sin(a)); g.lineTo(CX + (R + 24) * Math.cos(a), CY + (R + 24) * Math.sin(a)); g.strokeStyle = INK; g.lineWidth = 10; g.stroke(); }

    disc(R); g.fillStyle = SEA; g.fill();

    // land: a point round the back slides to the rim, the short way, so the shapes stay whole. If the far side's
    // middle is on land, inside and outside swap, and one more disc swaps them back.
    g.beginPath();
    for (const { v } of rings) {
      let last = null, first = true;
      for (const w of v) {
        const q = put(w); let a = null;
        if (q[2] < 0) { a = Math.atan2(q[1], q[0]); q[0] = Math.cos(a); q[1] = Math.sin(a); }
        if (a !== null && last !== null) {
          let d = a - last; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI));
          for (let k = 1, n = Math.ceil(Math.abs(d) / .06); k < n; k++) g.lineTo(CX + Math.cos(last + d * k / n) * R, CY - Math.sin(last + d * k / n) * R);
        }
        first ? g.moveTo(X(q), Y(q)) : g.lineTo(X(q), Y(q));
        first = false; last = a;
      }
      g.closePath();
    }
    const far = ((s.lon + 360) % 360 + 360) % 360 - 180;
    if (onLand(far, -s.lat)) { g.moveTo(CX + R, CY); g.arc(CX, CY, R, 0, 2 * Math.PI); }
    g.fillStyle = LAND; g.fill("evenodd");

    // grid, then coasts (skipping the cuts Natural Earth makes along 180 degrees and at the pole)
    const trace = (n, at, w, c, join) => {
      g.beginPath(); let was = null;
      for (let i = 0; i < n; i++) { const q = put(at(i)); if (was && q[2] > 0 && was[2] > 0 && (!join || join(i))) { g.moveTo(X(was), Y(was)); g.lineTo(X(q), Y(q)); } was = q; }
      g.strokeStyle = c; g.lineWidth = w; g.stroke();
    };
    for (let m = -180; m < 180; m += 30) trace(33, (i) => vec(m, -80 + i * 5), 1.2, "#12232338");
    for (let m = -60; m <= 60; m += 30) trace(73, (i) => vec(i * 5, m), 1.2, "#12232338");
    for (const { pts, v } of rings) trace(v.length, (i) => v[i], 2.2, INK, (i) => {
      const [x, y] = pts[i], [u, w] = pts[i - 1];
      return !(Math.abs(x) > 179.9 && Math.abs(u) > 179.9) && !(y < -89.9 || w < -89.9);
    });

    // a flat shade on one side, and the rim
    g.beginPath(); g.arc(CX, CY, R, -35 * RAD, 125 * RAD); g.arc(CX - 40, CY - 40, R + 3, 116 * RAD, -26 * RAD, true); g.closePath(); g.fillStyle = "#12232326"; g.fill();
    disc(R); g.strokeStyle = INK; g.lineWidth = 5; g.stroke();

    // the line between the places
    const q = LINE.map(put), n = s.line * 72, up = (k) => k[2] > 0 || Math.hypot(k[0], k[1]) > 1.01;
    const at = (t) => { const i = Math.min(71, Math.floor(t)), f = t - i; return [0, 1, 2].map((k) => q[i][k] * (1 - f) + q[i + 1][k] * f); };
    if (n > 0) for (const [c, w] of [[INK, 9], [AMBER, 4.5]]) {
      g.beginPath(); let was = q[0];
      for (let i = 1; i <= Math.ceil(n); i++) { const k = i > n ? at(n) : q[i]; if (up(k) && up(was)) { g.moveTo(X(was), Y(was)); g.lineTo(X(k), Y(k)); } was = k; }
      g.strokeStyle = c; g.lineWidth = w; g.stroke();
    }
    if (s.dot >= 0) { const k = at(s.dot * 72); if (up(k)) { g.beginPath(); g.arc(X(k), Y(k), 7.5, 0, 2 * Math.PI); both("#fff", 3.5); } }

    // pins stand upright on their place
    STOPS.forEach((stop, i) => {
      const k = put(vec(...stop.at)), big = s.pins[i] * Math.min(1, Math.max(0, (k[2] - .04) / .16)); if (big <= .01) return;
      g.save(); g.translate(X(k), Y(k)); g.scale(big * (s.on === i ? 1.18 : 1), big * (s.on === i ? 1.18 : 1));
      const w = 74, x = stop.side > 0 ? 14 : -14 - w;
      g.beginPath(); g.roundRect(x, -60, w, 34, 10); both("#fff", 3);
      g.fillStyle = INK; g.font = "700 22px 'Bricolage Grotesque', system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText(stop.year, x + w / 2 + stop.side * 5, -35.5);
      g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-4, -14, -19, -24, -19, -41); g.arc(0, -41, 19, Math.PI, 0); g.bezierCurveTo(19, -24, 4, -14, 0, 0); g.closePath(); both(stop.fill, 3.5);
      g.beginPath(); g.arc(0, -41, 6.5, 0, 2 * Math.PI); both("#fff", 3);
      g.restore();
    });
  }
  const REST = () => ({ lon: ALL[0], lat: ALL[1], line: 1, pins: [1, 1], on: -1, dot: -1 });
  if (typeof document === "undefined") { G.ABOUT_GLOBE = { draw, REST, STOPS, W, H, vec }; return; }

  function start() {
    const box = document.querySelector("[data-globe]"), c = document.createElement("canvas"), g = c.getContext && c.getContext("2d");
    if (!box || !g || !g.roundRect || !rings.length) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)"), saved = () => { try { return localStorage.getItem("still") === "1"; } catch { return false; } };
    const card = box.closest("article"), stops = [...card.querySelectorAll("[data-stop]")];
    let still = calm.matches || saved(), seen = false, raf = 0, auto = true, from = 0, now = 0, move = null, wait = 0, next = 0, dotAt = 0, went = false;
    const s = still ? REST() : { lon: -165, lat: 12, line: 0, pins: [0, 0], on: -1, dot: -1 };
    c.setAttribute("role", "img"); c.setAttribute("aria-label", box.querySelector("img").alt);
    const paint = () => { g.setTransform(c.width / W, 0, 0, c.width / W, 0, 0); draw(g, s); };
    const size = () => { const w = box.clientWidth, d = Math.min(2, devicePixelRatio || 1); if (!w) return; c.width = Math.round(w * d); c.height = Math.round(w * d * H / W); paint(); };
    const mark = (i) => { s.on = i; stops.forEach((b, k) => b.setAttribute("aria-pressed", k === i)); };
    const ease = (t) => t < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2, back = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

    // i: a stop, or -1 for all of them. A visitor's press or drag ends the tour for good, even before it has begun (went).
    function go(i) {
      const to = i < 0 ? ALL : STOPS[i].see;
      mark(i);
      if (still) { Object.assign(s, REST(), { lon: to[0], lat: to[1], on: i }); move = null; return paint(); }
      const d = ((to[0] - s.lon + 540) % 360 + 360) % 360 - 180, far = Math.hypot(d, to[1] - s.lat);
      move = { t: now, ms: 1100 + far * 13, lon: s.lon, lat: s.lat, d, to: to[1], line: s.line, goal: i === 0 ? s.line : 1 };
      wait = 0; s.dot = -1; run();
    }
    function tick(t) {
      raf = 0; if (!seen) { from = 0; return; }
      now += from ? Math.min(50, t - from) : 16; from = t;
      if (move) {
        const k = Math.min(1, (now - move.t) / move.ms), e = ease(k);
        s.lon = move.lon + move.d * e; s.lat = move.lat + (move.to - move.lat) * e; s.line = Math.max(s.line, move.line + (move.goal - move.line) * e);
        if (k === 1) { move = null; wait = now + (s.on < 0 ? 5200 : 3000); dotAt = now; }
      }
      // a pin lands once the globe has brought its place round
      s.pins = s.pins.map((v, i) => v || (!move && (s.on === i || s.on < 0)) || (move && now - move.t > move.ms * .8 && s.on === i) || (!i && s.line > 0) ? pop(i) : 0);
      if (!move && s.line === 1) { const k = ((now - dotAt) % 2600) / 2600; s.dot = k < .75 ? ease(k / .75) : -1; }
      paint();
      if (auto && !move && !hold && now > wait) { next = s.on < 0 ? 0 : s.on === STOPS.length - 1 ? -1 : s.on + 1; go(next); }
      if (!still) run();
    }
    const born = []; let hold = false;
    function pop(i) { born[i] ??= now; const k = Math.min(1, (now - born[i]) / 520); return Math.max(.02, back(k)); }
    function run() { if (!raf && seen && !still) raf = requestAnimationFrame(tick); }

    stops.forEach((b, i) => b.addEventListener("click", () => { const again = !auto && s.on === i; auto = false; went = true; go(again ? -1 : i); }));
    let grab = null;
    c.addEventListener("pointerdown", (e) => { grab = [e.clientX, e.clientY, s.lon, s.lat]; auto = false; went = true; hold = true; move = null; c.setPointerCapture(e.pointerId); c.classList.add("is-held"); });
    c.addEventListener("pointermove", (e) => {
      if (!grab) return; const k = 180 / (Math.PI * R * c.clientWidth / W);
      s.lon = grab[2] - (e.clientX - grab[0]) * k; s.lat = Math.max(-60, Math.min(75, grab[3] + (e.clientY - grab[1]) * k));
      if (Math.hypot(e.clientX - grab[0], e.clientY - grab[1]) > 4) { mark(-1); STOPS.forEach((_, i) => { born[i] ??= now; }); s.line = 1; s.pins = [1, 1]; }
      if (still) paint();
    });
    for (const e of ["pointerup", "pointercancel"]) c.addEventListener(e, () => { grab = null; hold = false; c.classList.remove("is-held"); });

    const setStill = () => { const v = calm.matches || saved(); if (v === still) return; still = v; STOPS.forEach((_, i) => { born[i] = -1e4; }); if (v) { cancelAnimationFrame(raf); raf = 0; move = null; Object.assign(s, REST()); mark(-1); paint(); } else { from = 0; auto = true; wait = now + 800; dotAt = now; run(); } };
    document.addEventListener("click", (e) => { if (e.target.closest?.(".k-still")) setTimeout(setStill, 0); });
    calm.addEventListener("change", setStill);

    box.append(c); box.classList.add("is-live"); size();
    new ResizeObserver(size).observe(box); document.fonts?.ready.then(paint);
    if (!("IntersectionObserver" in window)) return;
    new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen && !went && !still) { went = true; go(0); } run(); }, { threshold: .25 }).observe(box);
  }
  // dc.js rebuilds the page's content once, so wait until it has.
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true }); else start();
})(globalThis);
