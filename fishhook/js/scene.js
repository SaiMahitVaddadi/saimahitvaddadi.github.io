// Pictures of one reaction: the scheme with arrows, the bonds that changed, the reaction center, and the play-through.
// Everything here takes a flow (see arrows.js) and returns SVG text; playArrows and Player then move it on the page.
import { drawSide, drawArrows, arrowGeometry, sourceAtoms, octetReady, COLOURS, bondKey, esc, shellHalos, styleWeight, styleZoom, elColour, ADV } from './mech-render.js?v=3474c39d';

export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const INK = '#122323';
// Octet draws at print size (14.4 pt bonds), small on a screen: scale the view, not the drawing
const zoomNow = () => (octetReady() ? 2.1 : 1.15) * styleZoom();
// a small reaction grows to fill a wide stage, up to a point; `room` is the width it has
const grow = (w, h, room, tall = 400) => (room ? Math.max(zoomNow(), Math.min(zoomNow() * 1.75, (room - 40) / w, tall / h)) : zoomNow());
export function frame(parts, w, h, label, zoom = zoomNow()) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(w)} ${Math.ceil(h)}" width="${Math.ceil(w * zoom)}" height="${Math.ceil(h * zoom)}" role="img" aria-label="${esc(label)}">${parts}</svg>`;
}
// what a copy or download holds: the same drawing on white
export const forExport = (svg) => svg.replace(/(<svg[^>]*>)/, '$1<rect width="100%" height="100%" fill="#fff"/>');

const at = (x, y, s) => `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})">${s}</g>`;
// reactants, reaction arrow, products: side by side, or stacked where the page is too narrow to read them that way
export function pair(rs, ps, optR, optP, { overlay = null, label = 'Reaction', width = 0, tight = false } = {}) {
  const R = drawSide(rs, optR), P = drawSide(ps, optP), over = overlay ? overlay(R) : '';
  const gap = tight ? 80 : 90, pad = tight ? 18 : 24, extra = overlay ? 0.9 * R.scale : 0; // arrows can bulge past the atoms
  const size = (d) => [d.bbox[2] - d.bbox[0], d.bbox[3] - d.bbox[1]], [rW, rH] = size(R), [pW, pH] = size(P);
  const line = `stroke="${INK}" stroke-width="${(1.6 * styleWeight()).toFixed(2)}"`;
  const across = rW + 2 * extra + gap + pW + 2 * pad;
  if (width && across * zoomNow() > width * 1.25) {
    const W = Math.max(rW + 2 * extra, pW) + 2 * pad, H = rH + 2 * extra + 64 + pH + 2 * pad, c = W / 2, y0 = pad + 2 * extra + rH + 10, y1 = y0 + 44;
    return frame(at(c - (R.bbox[0] + R.bbox[2]) / 2, pad + extra - R.bbox[1], R.svg + over)
      + `<line x1="${c}" y1="${y0}" x2="${c}" y2="${y1 - 8}" ${line}/><path d="M${c} ${y1}l-4.5 -11h9z" fill="${INK}"/>`
      + at(c - (P.bbox[0] + P.bbox[2]) / 2, y1 + 10 - P.bbox[1], P.svg), W, H, label, grow(W, H, width, 560));
  }
  const H = Math.max(rH + 2 * extra, pH) + 2 * pad, x0 = pad + 2 * extra + rW + 18, x1 = x0 + gap - 36, y = H / 2;
  return frame(at(pad + extra - R.bbox[0], y - (R.bbox[1] + R.bbox[3]) / 2, R.svg + over)
    + `<line x1="${x0}" y1="${y}" x2="${x1 - 8}" y2="${y}" ${line}/><path d="M${x1} ${y}l-11 -4.5v9z" fill="${INK}"/>`
    + at(pad + 2 * extra + rW + gap - P.bbox[0], y - (P.bbox[1] + P.bbox[3]) / 2, P.svg), across, H, label, grow(across, H, width));
}

export function arrowsScene(f, o) {
  return pair(f.reactants, f.products, { electrons: o.electrons, lpAtoms: o.electrons ? null : sourceAtoms(f.arrows), maps: o.maps }, { electrons: o.electrons, maps: o.maps },
    { ...o, overlay: (R) => drawArrows(arrowGeometry(f.arrows, R, f.reactants), R) });
}
export function changesScene(f, o) {
  const bR = new Map(), bP = new Map(), dash = new Set(), atoms = new Map(), ring = new Set(), base = { electrons: o.electrons, maps: o.maps };
  f.changes.broken.forEach(([a, b]) => { bR.set(bondKey(a, b), COLOURS.broken); dash.add(bondKey(a, b)); });
  f.changes.formed.forEach(([a, b]) => bP.set(bondKey(a, b), COLOURS.formed));
  f.changes.order.forEach(([a, b]) => { bR.set(bondKey(a, b), COLOURS.order); bP.set(bondKey(a, b), COLOURS.order); });
  [f.changes.charge, f.changes.radical, f.changes.lone_pairs].flat().forEach(([m]) => { atoms.set(m, COLOURS.atom); ring.add(m); });
  return pair(f.reactants, f.products, { ...base, bondColour: bR, bondDash: dash, atomColour: atoms, ring }, { ...base, bondColour: bP, atomColour: atoms, ring }, o);
}
export function centerAtoms(f) {
  const c = new Set();
  [...f.changes.formed, ...f.changes.broken, ...f.changes.order].forEach(([a, b]) => { c.add(a); c.add(b); });
  [...f.changes.charge, ...f.changes.radical].forEach(([m]) => c.add(m));
  return c;
}
export function centerScene(f, k, o) {
  const c = centerAtoms(f);
  return pair(f.reactants, f.products, { maps: o.maps, halo: shellHalos(f.reactants, c, k) }, { maps: o.maps, halo: shellHalos(f.products, c, k) }, { ...o, tight: true });
}

// what changed, in a few words each; numbers from a backend go through Number before they reach the page
const ORDER = { 1: 'single', 1.5: 'aromatic', 2: 'double', 3: 'triple' };
export function changeItems(f, maps) {
  const N = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0), num = (rows) => (Array.isArray(rows) ? rows : []).map((r) => (Array.isArray(r) ? r.map(N) : []));
  const el = (m) => { const a = f.reactants.atoms.find((x) => x.map === m) || f.products.atoms.find((x) => x.map === m); return esc(a ? a.el : '?') + (maps ? m : ''); };
  const c = f.changes || {}, ord = (o) => ORDER[o] || o, sign = (q) => (q > 0 ? '+' + (q > 1 ? q : '') : q < 0 ? '−' + (q < -1 ? -q : '') : '0');
  return [
    ...num(c.formed).map(([a, b]) => [COLOURS.formed, `${el(a)}–${el(b)} forms`, 1]),
    ...num(c.broken).map(([a, b]) => [COLOURS.broken, `${el(a)}–${el(b)} breaks`, 1]),
    ...num(c.order).map(([a, b, r, p]) => [COLOURS.order, `${el(a)}–${el(b)} ${ord(r)} to ${ord(p)}`, 1]),
    ...num(c.charge).map(([m, r, p]) => [COLOURS.atom, `${el(m)} charge ${sign(r)} to ${sign(p)}`, 0]),
    ...num(c.radical).map(([m, d]) => [COLOURS.atom, `${el(m)} ${d > 0 ? 'gains' : 'loses'} ${Math.abs(d)} unpaired electron${Math.abs(d) > 1 ? 's' : ''}`, 0]),
    ...num(c.lone_pairs).map(([m, r, p]) => [COLOURS.atom, `${el(m)} lone pairs ${r} to ${p}`, 0]),
  ].map(([col, text, main]) => ({ col, text, main: !!main }))
    .reduce((out, c) => { const same = out.find((x) => x.text === c.text); if (same) same.n++; else out.push({ ...c, n: 1 }); return out; }, []) // without atom numbers, two alike read as one, counted
    .map(({ n, ...c }) => (n > 1 ? { ...c, text: `${n} × ${c.text}` } : c));
}

// ------------------------------------------------------------ arrows that draw themselves, electrons in front
const NS = 'http://www.w3.org/2000/svg';
const make = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
let run = 0;
export function stopArrows() { run++; }
export function playArrows(svg, { each = 820, wait = 250, done = () => {} } = {}) {
  const mine = ++run, groups = svg ? [...svg.querySelectorAll('.arrow')] : [];
  if (still || !groups.length || !groups[0].getBBox) { done(); return; }
  const items = groups.map((g, i) => {
    const s = +g.dataset.s, id = `fh-arrow-${mine}-${i}`;
    const path = make('path', { d: g.dataset.path, fill: 'none', stroke: '#fff', 'stroke-width': 0.62 * s, pathLength: 1, 'stroke-dasharray': '0 2' });
    const mask = make('mask', { id, maskUnits: 'userSpaceOnUse', x: -1e4, y: -1e4, width: 2e4, height: 2e4 }); mask.append(path);
    g.before(mask); g.setAttribute('mask', `url(#${id})`);
    const dots = (g.dataset.kind === 'fishhook' ? [0] : [-1, 1]).map((k) => { const c = make('circle', { r: 0.105 * s, fill: '#F6B84D', stroke: INK, 'stroke-width': 0.03 * s, opacity: 0 }); g.after(c); return [k, c]; });
    return { g, mask, path, dots, s, len: path.getTotalLength() };
  });
  const clear = (it) => { it.g.removeAttribute('mask'); it.mask.remove(); it.dots.forEach(([, c]) => c.remove()); };
  const t0 = performance.now() + wait;
  const ease = (x) => 1 - (1 - x) ** 2.2;
  const step = (now) => {
    if (mine !== run || !svg.isConnected) { items.forEach(clear); return; }
    let busy = false;
    items.forEach((it, i) => {
      const x = Math.max(0, Math.min(1, (now - t0 - i * each * 0.86) / each));
      if (x >= 1) { if (!it.off) { it.off = true; clear(it); } return; }
      busy = true;
      const p = ease(x), a = it.path.getPointAtLength(p * it.len), b = it.path.getPointAtLength(Math.min(it.len, p * it.len + 0.5)), c = it.path.getPointAtLength(Math.max(0, p * it.len - 0.5));
      const L = Math.hypot(b.x - c.x, b.y - c.y) || 1, nx = -(b.y - c.y) / L, ny = (b.x - c.x) / L;
      it.path.setAttribute('stroke-dasharray', `${p} 2`);
      it.dots.forEach(([k, d]) => { d.setAttribute('cx', a.x + nx * k * 0.13 * it.s); d.setAttribute('cy', a.y + ny * k * 0.13 * it.s); d.setAttribute('opacity', x > 0 ? 1 : 0); });
    });
    if (busy) requestAnimationFrame(step); else done();
  };
  requestAnimationFrame(step);
}

// ------------------------------------------------------------ play-through: arrows first, then the bonds move
const half = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const wide = (t, fs) => [...t].reduce((n, c) => n + (ADV[c] || (/[A-Z]/.test(c) ? 0.72 : /[₀-₉]/.test(c) ? 0.34 : 0.54)), 0) * fs;
export function playScene(f, t, { maps, label, width = 0 }) {
  const S = 42, A = new Map(f.reactants.atoms.map((a) => [a.map, a])), B = new Map(f.products.atoms.map((a) => [a.map, a]));
  const n = f.arrows.length, cut = n ? 0.45 : 0, m = half(Math.max(0, (t - cut) / (1 - cut))), P = new Map();
  for (const [k, a] of A) { const b = B.get(k) || a; P.set(k, [(a.x + (b.x - a.x) * m) * S, -(a.y + (b.y - a.y) * m) * S]); }
  const bonds = new Map();
  f.reactants.bonds.forEach((b) => bonds.set(bondKey(b.a, b.b), { a: b.a, b: b.b, r: b.order, p: 0 }));
  f.products.bonds.forEach((b) => { const k = bondKey(b.a, b.b), o = bonds.get(k) || { a: b.a, b: b.b, r: 0 }; o.p = b.order; bonds.set(k, o); });
  let s = '';
  for (const o of bonds.values()) {
    const p = P.get(o.a), q = P.get(o.b); if (!p || !q) continue;
    let op = 1, order = m < 0.5 ? o.r : o.p, col = INK;
    if (!o.r) { op = m; order = o.p; col = COLOURS.formed; } else if (!o.p) { op = 1 - m; order = o.r; col = m > 0 ? COLOURS.broken : INK; } else if (o.r !== o.p && m > 0 && m < 1) col = COLOURS.order;
    if (!o.r && m === 1) col = INK;
    const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, ux = -dy / L, uy = dx / L;
    for (const w of order === 2 ? [-3.6, 3.6] : order === 3 ? [-5.5, 0, 5.5] : [0]) s += `<line x1="${(p[0] + ux * w).toFixed(1)}" y1="${(p[1] + uy * w).toFixed(1)}" x2="${(q[0] + ux * w).toFixed(1)}" y2="${(q[1] + uy * w).toFixed(1)}" stroke="${col}" stroke-opacity="${op.toFixed(2)}" stroke-width="${col === INK ? 1.8 : 2.8}" stroke-linecap="round"/>`;
  }
  const sub = '₀₁₂₃₄₅₆₇₈₉';
  const ink = [], near = new Map([...A.keys()].map((k) => [k, 0]));
  (m < 0.5 ? f.reactants : f.products).bonds.forEach((b) => { const p = P.get(b.a), q = P.get(b.b); if (p && q) { near.set(b.a, near.get(b.a) + q[0] - p[0]); near.set(b.b, near.get(b.b) + p[0] - q[0]); } });
  for (const [k, a0] of A) {
    const b0 = B.get(k) || a0, a = m < 0.5 ? a0 : b0, [x, y] = P.get(k), FS = 18;
    if (a.el === 'C' && !a0.charge && !b0.charge && !a0.radical && !b0.radical) continue;
    const q = a.charge ? (a.charge > 0 ? '+' : '−') : '', h = a.el !== 'C' && a.h ? 'H' + (a.h > 1 ? sub[a.h] : '') : '', name = a.el === 'C' && !a.charge && !a.radical ? '' : a.el, left = near.get(k) > 4; // the H goes on the free side
    const text = left ? h + name : name + h, w = wide(text, FS), x0 = x - (left ? wide(h, FS) : 0) - wide(name, FS) / 2, col = elColour(a.el) || INK;
    if (name) { ink.push({ x0, y0: y - 7, x1: x0 + w, y1: y + 7 }); s += `<rect x="${(x0 - 3).toFixed(1)}" y="${(y - 10).toFixed(1)}" width="${(w + 6).toFixed(1)}" height="20" rx="8" fill="#fff"/><text x="${x0.toFixed(1)}" y="${(y + 6.4).toFixed(1)}" font-family="Arial,Helvetica,sans-serif" font-size="${FS}" fill="${col}">${text}</text>`; }
    if (q) s += `<text x="${(x0 + (name ? w : 0) + 1).toFixed(1)}" y="${(y - 4).toFixed(1)}" font-family="Arial,Helvetica,sans-serif" font-size="14" fill="${col}">${q}</text>`;
    if (a.radical) s += `<circle cx="${(x + 2).toFixed(1)}" cy="${(y - 15).toFixed(1)}" r="2.6" fill="${col}"/>`;
  }
  if (maps) for (const [k] of A) { const [x, y] = P.get(k); s += `<text x="${(x + 11).toFixed(1)}" y="${(y - 11).toFixed(1)}" font-family="Arial,Helvetica,sans-serif" font-size="10.5" fill="${COLOURS.map}">${k}</text>`; }
  if (n && m < 0.35) {
    const R = { scale: S, dots: new Map(), ink, engine: 'basic', px: (k) => { const a = A.get(k); return [a.x * S, -a.y * S]; } };
    const g = document.createElementNS(NS, 'g'); g.innerHTML = drawArrows(arrowGeometry(f.arrows, R, f.reactants), R);
    [...g.children].forEach((e, i) => {
      const x = Math.max(0, Math.min(1, (t / cut) * n - i)); if (!x) return;
      const line = e.firstElementChild, head = e.lastElementChild, two = e.dataset.kind !== 'fishhook';
      line.setAttribute('pathLength', 1); line.setAttribute('stroke-dasharray', `${x} 2`); line.setAttribute('stroke-width', 2.2);
      head.setAttribute('opacity', x > 0.92 ? 1 : 0);
      s += `<g opacity="${(1 - m / 0.35).toFixed(2)}">${line.outerHTML}${head.outerHTML}</g>`;
      if (x < 1 && line.getPointAtLength) { try { const p = line.getPointAtLength(x * line.getTotalLength()); s += (two ? [-3.4, 3.4] : [0]).map((d) => `<circle cx="${(p.x + d).toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.6" fill="#F6B84D" stroke="${INK}" stroke-width="1.1"/>`).join(''); } catch { /* the arrow alone is enough */ } }
    });
  }
  // one frame for the whole run, so the drawing never jumps in size
  const xs = [], ys = []; for (const side of [f.reactants, f.products]) side.atoms.forEach((a) => { xs.push(a.x * S); ys.push(-a.y * S); });
  const x0 = Math.min(...xs) - 48, y0 = Math.min(...ys) - 48;
  const W = Math.max(...xs) - x0 + 48, H = Math.max(...ys) - y0 + 48;
  return frame(at(-x0, -y0, s), W, H, label, width ? Math.max(1.1, Math.min(1.9, (width - 30) / W, 400 / H)) : 1.35);
}
export const playPhase = (f, t) => (t < 0.02 ? 'Start' : f.arrows.length && t < 0.45 ? 'Electrons move' : t < 0.98 ? 'Bonds change' : 'Products');
