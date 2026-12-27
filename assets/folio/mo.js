/* Patterns that grow. The rules come from the generator's own code; this file runs them in the page. No dependencies. */
(function () {
"use strict";
// Gray-Scott reaction-diffusion (Turing 1952, Pearson 1993), the same rule and presets as the generator's coral,
// run live. Two chemicals spread at different speeds and feed on each other; the pattern is what is left standing.
function Field(gx, gy, seed) {
  var N = gx * gy, A = new Float32Array(N).fill(1), B = new Float32Array(N), A2 = new Float32Array(N), B2 = new Float32Array(N),
    K = new Float32Array(N), age = new Float32Array(N), s = seed >>> 0;
  function rnd() { s = s + 0x6d2b79f5 >>> 0; var t = Math.imul(s ^ s >>> 15, s | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  var me = {
    gx: gx, gy: gy, f: .0545, k: .062, t: 0, K: K, rnd: rnd,
    B: function () { return B },
    drop: function (cx, cy, r) {
      for (var j = -r; j <= r; j++) for (var i = -r; i <= r; i++) if (i * i + j * j <= r * r) {
        var x = cx + i | 0, y = cy + j | 0; if (x > 0 && y > 0 && x < gx - 1 && y < gy - 1) { B[y * gx + x] = 1; A[y * gx + x] = .5 }
      }
    },
    wipe: function (cx, cy, r) {
      for (var j = -r; j <= r; j++) for (var i = -r; i <= r; i++) if (i * i + j * j <= r * r) {
        var x = cx + i | 0, y = cy + j | 0; if (x > 0 && y > 0 && x < gx - 1 && y < gy - 1) { B[y * gx + x] *= .55; age[y * gx + x] = 0 }
      }
    },
    step: function (n) {
      var f = me.f, k = me.k, x, y, id, a, b, q;
      while (n-- > 0) {
        for (y = 1; y < gy - 1; y++) for (x = 1, id = y * gx + 1; x < gx - 1; x++, id++) {
          a = A[id]; b = B[id]; q = a * b * b;
          A2[id] = a + .2 * (A[id - 1] + A[id + 1] + A[id - gx] + A[id + gx]) + .05 * (A[id - gx - 1] + A[id - gx + 1] + A[id + gx - 1] + A[id + gx + 1]) - a - q + f * (1 - a);
          B2[id] = b + .5 * (.2 * (B[id - 1] + B[id + 1] + B[id - gx] + B[id + gx]) + .05 * (B[id - gx - 1] + B[id - gx + 1] + B[id + gx - 1] + B[id + gx + 1]) - b) + q - (f + k + K[id]) * b;
          if (B2[id] < 1e-6) B2[id] = 0; // tiny leftovers would only slow the machine down
        }
        for (x = 0; x < gx; x++) { A2[x] = A2[x + gx]; B2[x] = B2[x + gx]; id = N - gx + x; A2[id] = A2[id - gx]; B2[id] = B2[id - gx] }
        for (y = 0; y < gy; y++) { id = y * gx; A2[id] = A2[id + 1]; B2[id] = B2[id + 1]; id += gx - 1; A2[id] = A2[id - 1]; B2[id] = B2[id - 1] }
        q = A; A = A2; A2 = q; q = B; B = B2; B2 = q; me.t++;
      }
    },
    grow: function (d) { for (var i = 0; i < N; i++) { if (B[i] > .03) age[i] += (1 - age[i]) * d; else age[i] *= 1 - d * .6 } },
    age: function () { return age }
  };
  return me;
}
// Paint the field as lit relief: smooth (quadratic B-spline) height, light from the top left, new growth warm.
function Painter(F, W, H, c) { // c: bg, old, top, neu, and how hard the light is (lo, hi, sp). Swap c with paint.set() once a wave has crossed.
  var gx = F.gx, gy = F.gy, xi = new Int32Array(W), wx = new Float32Array(W * 3), ra = [0, 1, 2].map(function () { return new Float32Array(W) }), rg = [0, 1, 2].map(function () { return new Float32Array(W) }), have = [-1, -1, -1],
    h0 = new Float32Array(W + 1), h1 = new Float32Array(W + 1), g1 = new Float32Array(W);
  function basis(u, n) { var i = Math.min(n - 2, Math.max(1, Math.round(u))), t = u - i; return [i, .5 * (.5 - t) * (.5 - t), .75 - t * t, .5 * (.5 + t) * (.5 + t)] }
  for (var x = 0; x < W; x++) { var b = basis((x + .5) / W * gx - .5, gx); xi[x] = b[0]; wx[x * 3] = b[1]; wx[x * 3 + 1] = b[2]; wx[x * 3 + 2] = b[3] }
  function row(j, B, G) {
    var s = j % 3; if (have[s] === j) return s; have[s] = j;
    for (var x = 0, o = j * gx, p = ra[s], q = rg[s]; x < W; x++) { var i = o + xi[x], u = wx[x * 3], v = wx[x * 3 + 1], w = wx[x * 3 + 2]; p[x] = u * B[i - 1] + v * B[i] + w * B[i + 1]; q[x] = u * G[i - 1] + v * G[i] + w * G[i + 1] }
    return s;
  }
  var S = H / gy, amp = 7.6 * S;
  var paint = function (px, next, r, wx0, wy0) {
    var wave = next && r > 0, rr = r * r, band = 2 * r * W * .06 + 1, ox = wx0, dy = 0, B = F.B(), G = F.age(), o = 0, y, x; have[0] = have[1] = have[2] = -1;
    for (y = 0; y < H; y++) {
      var b = basis((y + .5) / H * gy - .5, gy), p = row(b[0] - 1, B, G), q = row(b[0], B, G), r = row(b[0] + 1, B, G), P = ra[p], Q = ra[q], R = ra[r], p2 = rg[p], q2 = rg[q], r2 = rg[r];
      for (x = 0; x < W; x++) { h1[x] = b[1] * P[x] + b[2] * Q[x] + b[3] * R[x]; g1[x] = b[1] * p2[x] + b[2] * q2[x] + b[3] * r2[x] }
      h1[W] = h1[W - 1]; if (!y) h0.set(h1); if (wave) dy = (y - wy0) * (y - wy0);
      for (x = 0; x < W; x++, o += 4) {
        var h = h1[x], e;
        if (h < .02) { px[o] = c.bg[0]; px[o + 1] = c.bg[1]; px[o + 2] = c.bg[2]; continue }
        var nx = (h1[x + 1] - h) * amp, ny = (h - h0[x]) * amp, st = nx * nx + ny * ny, L = 1 / Math.sqrt(1 + st),
          d = (.62 + nx * .55 + ny * .62) * L, m = h * 3.1; d = d < 0 ? 0 : d; m = m > 1 ? 1 : m;
        e = (h - .085) * amp / Math.sqrt(st + .02) * .8 + .5; // an edge about one pixel wide, however big the picture is
        var sp = d - .74; sp = sp > 0 ? sp * sp * 9 : 0; if (sp > .6) sp = .6;
        var g = g1[x]; g = g > 1 ? 1 : g; var w = 1 - g; w = w * w; var k = c.lo + d * c.hi, lift = m * m * m,
          al = e < 0 ? 0 : e > 1 ? 1 : e, gl = (1 - al) * (h > .04 ? h - .04 : 0) * 6 * w, i;
        var M = 0; if (wave) { M = (rr - (x - ox) * (x - ox) - dy) / band; M = M < 0 ? 0 : M > 1 ? 1 : M }
        var rim = M * (1 - M) * 4;
        for (i = 0; i < 3; i++) {
          var base = c.old[i] + (c.top[i] - c.old[i]) * lift, hot = c.neu[i];
          if (M) { base += (next.old[i] + (next.top[i] - next.old[i]) * lift - base) * M; hot += (next.neu[i] - hot) * M }
          var v = base + (hot - base) * w; v = (v + (hot - v) * rim * .7) * k + 255 * sp * c.sp + 40 * rim;
          px[o + i] = v * al + (c.bg[i] * (1 - gl) + hot * gl) * (1 - al);
        }
      }
      h0.set(h1);
    }
  }
  paint.set = function (n) { c = n };
  return paint;
}
var D = document, R = D.documentElement, calm = matchMedia("(prefers-reduced-motion: reduce)");
function paused() { try { return localStorage.getItem("still") === "1" } catch (e) { return false } }
var still = calm.matches || paused(), wake = [];
function setStill(v) { still = v; if (v) R.setAttribute("data-still", ""); else R.removeAttribute("data-still"); wake.forEach(function (f) { f() }) }
if (still) R.setAttribute("data-still", "");
// The footer's "Pause motion" button stops this page's patterns too.
D.addEventListener("click", function (e) { if (e.target.closest && e.target.closest(".k-still")) setTimeout(function () { setStill(calm.matches || paused()) }, 0) });
calm.addEventListener("change", function () { setStill(calm.matches || paused()) });

var night = { bg: [12, 19, 19], lo: .1, hi: 1.22, sp: 1 }, day = { bg: [238, 248, 248], lo: .8, hi: .27, sp: .5 };
function look(base, old, top, neu) { return { bg: base.bg, lo: base.lo, hi: base.hi, sp: base.sp, old: old, top: top, neu: neu } }
var LOOKS = {
  night: [look(night, [0, 86, 88], [86, 214, 202], [246, 184, 77]), look(night, [116, 28, 8], [255, 150, 120], [95, 216, 204]), look(night, [104, 62, 0], [252, 196, 92], [255, 129, 98]), look(night, [62, 40, 124], [190, 158, 255], [246, 184, 77])],
  day: [look(day, [226, 208, 168], [252, 238, 206], [246, 180, 66])]
};
// feed and kill for coral, worms, maze and holes: the generator's presets, nudged so one can turn into the next
var KINDS = [[.0545, .062], [.058, .065], [.029, .057], [.039, .058]];

function field(box) {
  var c = D.createElement("canvas"), g = c.getContext && c.getContext("2d"); if (!g || !window.IntersectionObserver) return;
  var looks = LOOKS[box.dataset.grow] || LOOKS.night, words = D.querySelector(box.dataset.around || "#none"), F, P, im, W, H, w = 0, h = 0, seen = false, raf = 0, n = 0, slow = 0, q = 1, at = 0, r = 0, ox, oy, next, due = 5200, last = 0, pt = null, kind = 0;
  c.setAttribute("aria-hidden", "true"); box.append(c);
  function size() {
    var b = box.getBoundingClientRect(); if (Math.abs(b.width - w) < 2 && Math.abs(b.height - h) < 90) return; // phones resize when the address bar hides
    w = b.width; h = b.height; if (w < 10 || h < 10) return;
    var cell = Math.max(3.7, Math.min(6.4, Math.sqrt(w * h / 26000))), gx = Math.round(w / cell), gy = Math.round(h / cell);
    F = Field(gx, gy, 20261227); var i, x, y;
    if (words) { // the pattern can't live near the words, so it grows around them
      var e = words.getBoundingClientRect(), cx = (e.left + e.right) / 2 - b.left, cy = (e.top + e.bottom) / 2 - b.top, rx = e.width / 2 + 34, ry = e.height / 2 + 30;
      for (y = 0; y < gy; y++) for (x = 0; x < gx; x++) {
        var u = Math.abs((x + .5) * cell - cx) / rx, v = Math.abs((y + .5) * cell - cy) / ry, d = (Math.pow(Math.pow(u, 5) + Math.pow(v, 5), .2) - 1) * Math.min(rx, ry) / cell;
        F.K[y * gx + x] = d >= 5 ? 0 : d <= 0 ? .024 : .024 * (1 - d / 5);
      }
    }
    var want = Math.round(gx * gy / 1700), tries = 0;
    for (i = 0; i < want && tries < 400; tries++) { x = 3 + F.rnd() * (gx - 6) | 0; y = 3 + F.rnd() * (gy - 6) | 0; if (!F.K[y * gx + x]) { F.drop(x, y, 2 + (F.rnd() * 2 | 0)); i++ } }
    var k = Math.min(q * Math.min(1.5, window.devicePixelRatio || 1), Math.sqrt(520000 * q / (w * h))); W = Math.round(w * k); H = Math.round(h * k);
    c.width = W; c.height = H; im = g.createImageData(W, H); for (i = 3; i < im.data.length; i += 4) im.data[i] = 255;
    P = Painter(F, W, H, looks[at]); r = 0; next = null; due = 5200; kind = 0; F.f = KINDS[0][0]; F.k = KINDS[0][1];
    if (still) finishNow();
  }
  function paint() { P(im.data, next, r, ox, oy); g.putImageData(im, 0, 0) }
  // With motion off, grow it out of sight in short slices and show the finished pattern once.
  function finishNow() { var f = F; (function go() { if (f !== F) return; var t = performance.now(); while (F.t < 3600 && performance.now() - t < 12) { F.step(10); F.grow(.0045) } if (F.t < 3600) setTimeout(go, 0); else { paint(); c.setAttribute("data-on", "") } })() }
  function tick(t) {
    raf = 0; if (!seen || still || !F) return; raf = requestAnimationFrame(tick);
    if (t - last < 30) return; last = t; n++;
    var a = performance.now(), busy = F.t < 5200;
    F.step(busy ? 12 : 6); F.grow(busy ? .0054 : .0027);
    if (pt) { F.wipe(pt[0], pt[1], 5); pt = null }
    if (looks.length > 1 && !next && F.t > due) { next = looks[(at + 1) % looks.length]; r = 1; ox = W * (.55 + .4 * F.rnd()); oy = H * (.2 + .6 * F.rnd()); kind = (kind + 1) % KINDS.length }
    if (next) {
      r += Math.hypot(W, H) / 130; F.f += (KINDS[kind][0] - F.f) * .02; F.k += (KINDS[kind][1] - F.k) * .02;
      if (r > Math.hypot(W, H) * 1.35) { at = (at + 1) % looks.length; P.set(looks[at]); next = null; due = F.t + 2600 }
    }
    paint(); c.setAttribute("data-on", "");
    a = performance.now() - a; slow = slow * .9 + a * .1; if (n > 40 && slow > 24 && q > .4) { q *= .7; n = 0; slow = 0; rescale() }
  }
  function rescale() { var k = Math.sqrt(520000 * q * .7 / (w * h)); k = Math.min(k, q); W = Math.round(w * k); H = Math.round(h * k); c.width = W; c.height = H; im = g.createImageData(W, H); for (var i = 3; i < im.data.length; i += 4) im.data[i] = 255; P = Painter(F, W, H, looks[at]); next = null; due = F.t + 2600 }
  function go() { if (!raf && seen && !still) raf = requestAnimationFrame(tick) }
  wake.push(function () { if (still && F && F.t < 3600) finishNow(); go() });
  (D.fonts ? Promise.race([D.fonts.ready, new Promise(function (f) { setTimeout(f, 900) })]) : Promise.resolve()).then(function () {
    size(); new ResizeObserver(size).observe(box);
    new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; go() }).observe(box);
  });
  if (matchMedia("(hover:hover)").matches) (box.closest("section") || box).addEventListener("pointermove", function (e) { var b = box.getBoundingClientRect(); if (F && !still) pt = [(e.clientX - b.left) / w * F.gx, (e.clientY - b.top) / h * F.gy] });
}
D.querySelectorAll("[data-grow]").forEach(field);

// Pictures open up as they come into view. Without a script, or with motion off, they are simply there.
var up = D.querySelectorAll("[data-up]");
if (up.length && !still && window.IntersectionObserver) {
  R.classList.add("mo-go");
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); e.target.classList.add("is-up") } }) }, { rootMargin: "0px 0px -8% 0px", threshold: .05 });
  up.forEach(function (e) { io.observe(e) });
}
D.querySelectorAll("[data-copy]").forEach(function (b) {
  if (!navigator.clipboard) return; b.hidden = false; var say = b.querySelector("span"), was = say.textContent, t;
  b.addEventListener("click", function () { navigator.clipboard.writeText(b.dataset.copy).then(function () { say.textContent = "Copied"; b.classList.add("is-done"); clearTimeout(t); t = setTimeout(function () { say.textContent = was; b.classList.remove("is-done") }, 2200) }, function () { say.textContent = "Couldn’t copy" }) });
});
})();
