/* Writing page: starts each block's drawings when it is on screen, and turns the globe. The page is complete without it. */
(() => {
  const root = document.documentElement, calm = matchMedia("(prefers-reduced-motion: reduce)");
  if (calm.matches || !("IntersectionObserver" in window)) return;
  calm.addEventListener("change", () => { if (calm.matches) location.reload(); });

  // One pause switch, shared with kinetic.js (same saved key). Where that script is on the page, its button is the one shown.
  let still = false;
  const read = () => { try { still = localStorage.getItem("still") === "1"; } catch {} root.classList.toggle("wb-still", still); };
  read();
  const foot = document.querySelector("footer > div:last-child");
  if (foot && !document.querySelector('script[src*="kinetic"]')) {
    const b = document.createElement("button"); b.type = "button"; b.className = "wb-pause";
    const say = () => { b.textContent = still ? "Play motion" : "Pause motion"; };
    b.onclick = () => { try { localStorage.setItem("still", still ? "0" : "1"); } catch {} root.classList.toggle("wb-still", still = !still); say(); };
    say(); foot.append(b);
  }
  document.addEventListener("click", (e) => { if (e.target.closest(".k-still")) read(); });

  const see = new IntersectionObserver((es) => { for (const e of es) { e.target.classList.toggle("is-on", e.isIntersecting); if (e.isIntersecting) e.target.classList.add("is-seen"); } }, { rootMargin: "0px 0px -12% 0px" });
  const cards = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add("is-in"); cards.unobserve(e.target); } }, { rootMargin: "0px 0px -6% 0px" });
  root.classList.add("wb-live");
  document.querySelectorAll(".wb-series").forEach((s) => see.observe(s));
  document.querySelectorAll(".wb-card").forEach((c) => cards.observe(c));

  /* ---- the globe: buckminsterfullerene, sixty atoms and ninety bonds */
  const svg = document.querySelector(".wb-globe"), g = svg && svg.querySelector(".wm-globe");
  if (!g) return;
  const lines = [...g.querySelectorAll("line[data-e]")], atoms = [...g.querySelectorAll("circle[data-v]")];
  const V = atoms.map((c) => c.dataset.v.split(" ").map(Number)), E = lines.map((l) => l.dataset.e.split(" ").map(Number));
  const near = V.map(() => []); for (const [a, b] of E) { near[a].push(b); near[b].push(a); }
  const walker = g.querySelector(".wb-walk"), trail = g.querySelector(".wb-trail"), block = svg.closest(".wb-series");
  let ry = .5, rx = .35, vy = .0055, k = 0, drag = null, last = 0;
  const path = trail.dataset.walk.split(" ").map(Number).slice(0, -1);
  let at = path[path.length - 1], to = Number(trail.dataset.walk.split(" ").pop());
  const turn = ([x, y, z]) => {
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), X = x * cy + z * sy, Z = z * cy - x * sy;
    const z2 = y * sx + Z * cx, s = 158 * (1 + z2 * .13); return [X * s, (y * cx - Z * sx) * s, z2];
  };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const shade = (z) => Math.min(1, Math.max(.13, .5 + z * 1.6)).toFixed(2);
  const draw = () => {
    const P = V.map(turn);
    lines.forEach((l, i) => { const a = P[E[i][0]], b = P[E[i][1]]; l.setAttribute("x1", a[0].toFixed(1)); l.setAttribute("y1", a[1].toFixed(1)); l.setAttribute("x2", b[0].toFixed(1)); l.setAttribute("y2", b[1].toFixed(1)); l.setAttribute("opacity", shade((a[2] + b[2]) / 2)); });
    atoms.forEach((c, i) => { c.setAttribute("cx", P[i][0].toFixed(1)); c.setAttribute("cy", P[i][1].toFixed(1)); c.setAttribute("opacity", P[i][2] > -.1 ? 1 : 0); });
    const w = turn(mix(V[at], V[to], k));
    walker.setAttribute("cx", w[0].toFixed(1)); walker.setAttribute("cy", w[1].toFixed(1)); walker.setAttribute("opacity", w[2] > -.15 ? 1 : .25);
    trail.setAttribute("points", [...path.map((i) => P[i]), w].map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" "));
    trail.setAttribute("opacity", w[2] > -.15 ? 1 : .25);
  };
  const step = () => {
    k += .016;
    if (k < 1) return;
    const from = at; at = to; k = 0; path.push(at); if (path.length > 5) path.shift();
    // Keep walking on the side that faces the reader, and never straight back.
    to = near[at].filter((n) => n !== from).sort((a, b) => turn(V[b])[2] - turn(V[a])[2] + (Math.random() - .5) * .3)[0];
  };
  const loop = (t) => {
    requestAnimationFrame(loop);
    if (still || document.hidden || !block.classList.contains("is-on") || t - last < 30) return;
    last = t; if (!drag) { ry += vy; vy += (.0055 - vy) * .03; } step(); draw();
  };
  svg.addEventListener("pointerdown", (e) => { drag = [e.clientX, e.clientY]; svg.setPointerCapture(e.pointerId); });
  svg.addEventListener("pointermove", (e) => { if (!drag) return; vy = (e.clientX - drag[0]) * .006; ry += vy; rx = Math.max(-1.1, Math.min(1.1, rx - (e.clientY - drag[1]) * .004)); drag = [e.clientX, e.clientY]; if (still) draw(); });
  for (const n of ["pointerup", "pointercancel"]) svg.addEventListener(n, () => { drag = null; });
  requestAnimationFrame(loop);
})();
