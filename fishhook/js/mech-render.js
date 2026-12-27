// Drawing for the Mechanism section: one side of a reaction (atoms in bond-length
// units, from electron_flow.py or shell_abbrev.py) plus curved arrows.
//
// Two renderers share one interface — drawSide(side, opts) -> {svg, px(key), dots(key),
// bbox, scale, engine}:
//   * octet: Octet-Draw's own renderer (vendor/octet.js, Apache-2.0, © Sam Ellis),
//     used whenever the bundle is present (the repo build ships it);
//   * basic: a small SVG renderer in this file, used when it is not.
// Atoms are keyed by `map` (unique per side); `mapNum` is the atom-map number shown
// with opts.maps (0 = none, e.g. an R-group pseudo-atom, which carries `label`).
// opts: electrons, lpAtoms:Set, maps:bool, halo:Map(key->colour), bondColour:Map,
//       bondDash:Set, atomColour:Map, ring:Set, engine:'basic'

const PT = 4 / 3;
export const STYLE = { bond: 14.4 * PT, line: 0.6 * PT, bold: 2 * PT, spacing: 0.18 * 14.4 * PT, hash: 2.5 * PT, margin: 1.6 * PT, size: 10 * PT };
const INK = '#111';

// The page's "Drawing style" picker drives these too, so the mechanism scheme and the k-shell
// panel look like the Draw section. Sizes in points, mirroring the RDKit presets there.
const ELCOL = { N: '#2539c4', O: '#d42020', S: '#a68400', P: '#d97300', F: '#1d8f3a', Cl: '#1d8f3a', Br: '#a0302a', I: '#7b1fa2', B: '#c06a00', Si: '#806040' };
export const DRAW_STYLES = {
  acs1996: { bond: 14.4, line: 0.6, size: 10, colour: 'all' },
  acs1996_bw: { bond: 14.4, line: 0.6, size: 10, colour: 'none' },
  chemdraw_classic: { bond: 19.6, line: 1.0, size: 11.5, colour: 'classic' }, // N, O, S black, as in the Draw preset
  wireframe: { bond: 14.4, line: 0.35, size: 8, colour: 'all' },
  presentation: { bond: 26, line: 1.75, size: 15, colour: 'all' },
};
let CUR = 'acs1996';
export const drawStyle = () => CUR;
export function setDrawStyle(name) {
  const d = DRAW_STYLES[name]; if (!d) return false;
  CUR = name;
  Object.assign(STYLE, { bond: d.bond * PT, line: d.line * PT, bold: 2 * PT * Math.max(1, d.line / 0.6), spacing: 0.18 * d.bond * PT, margin: 1.6 * PT * (d.size / 10), size: d.size * PT });
  return true;
}
// relative weight for the built-in renderer and the scheme's own reaction arrow
export const styleWeight = () => DRAW_STYLES[CUR].line / 0.6;
export const styleZoom = () => Math.sqrt(14.4 / DRAW_STYLES[CUR].bond);
export function elColour(el) {
  const c = DRAW_STYLES[CUR].colour;
  if (c === 'none' || (c === 'classic' && (el === 'N' || el === 'O' || el === 'S'))) return null;
  return ELCOL[el] || null;
}
export const COLOURS = { formed: '#1B7A43', broken: '#B33A1A', order: '#AF7100', atom: '#6B4FA0', arrow: '#007273', fish: '#B33A1A', map: '#3F6B6B', centre: '#D9694A', shell: '#F6B84D', shell2: '#FFDF9E' };

let O = null;
export async function loadOctet(base = 'vendor/octet.js') {
  if (O) return O;
  try { O = await import(new URL(base, document.baseURI).href); } catch { O = null; }
  return O;
}
export const octetReady = () => !!O;
// Octet stops a bond where it meets the points of a letter's outline, and its Arial metrics give only
// the four corners of each letter's box: a bond straight up, down or sideways slips between them and
// runs through the letter. So trace the outline: an ellipse for the round letters, a full box for the rest.
const INKS = new Map();
function letterInk(size) {
  if (INKS.has(size)) return INKS.get(size);
  const base = O.arialInk(size), seen = new Map();
  const ink = (text) => {
    if (seen.has(text)) return seen.get(text);
    const m = base(text), out = [], letters = [...text];
    letters.forEach((ch, i) => {
      const c = m.outline.slice(i * 4, i * 4 + 4);
      if (c.length < 4) { out.push(...c); return; }
      const xs = c.map((p) => p[0]), ys = c.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const round = /[OCGQS036890oce]/.test(ch), n = 32;
      for (let k = 0; k < n; k++) {
        const t = (k * 2 * Math.PI) / n, cx = Math.cos(t), cy = Math.sin(t), q = round ? 1 : Math.max(Math.abs(cx), Math.abs(cy));
        out.push([(x0 + x1) / 2 + (cx / q) * (x1 - x0) / 2, (y0 + y1) / 2 + (cy / q) * (y1 - y0) / 2]);
      }
    });
    const r = { ...m, outline: out };
    seen.set(text, r);
    return r;
  };
  INKS.set(size, ink);
  return ink;
}

const f1 = (v) => Math.round(v * 10) / 10;
const key = (a, b) => (a < b ? a + '-' + b : b + '-' + a);
const plain = (s) => String(s).replace(/<[^>]+>/g, '');
const mapNum = (a) => (a.mapNum !== undefined ? a.mapNum : a.map);

// directions (radians, screen space) already used around an atom
function takenAngles(side, pos, m) {
  const out = [];
  const [x, y] = pos(m);
  for (const b of side.bonds) {
    const o = b.a === m ? b.b : b.b === m ? b.a : null;
    if (o === null) continue;
    const [qx, qy] = pos(o);
    out.push(Math.atan2(qy - y, qx - x));
  }
  return out;
}
function freeAngle(taken) {
  let best = -Math.PI / 4, bestScore = -1;
  for (let k = 0; k < 24; k++) {
    const t = (k * Math.PI) / 12;
    const sc = taken.length ? Math.min(...taken.map((u) => Math.abs(Math.atan2(Math.sin(t - u), Math.cos(t - u))))) : Math.PI - Math.abs(t + Math.PI / 4);
    if (sc > bestScore + 1e-6) { bestScore = sc; best = t; }
  }
  return best;
}
function haloSvg(side, pos, halo, s) {
  if (!halo) return '';
  let out = '';
  for (const a of side.atoms) {
    const c = halo.get(a.map);
    if (!c) continue;
    const [x, y] = pos(a.map);
    out += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(0.36 * s)}" fill="${c}" fill-opacity="0.38"/>`;
  }
  return out;
}

// ------------------------------------------------------------------ Octet
export const ADV = { r: 0.33, l: 0.22, i: 0.22, I: 0.28, '–': 0.56, '-': 0.33, '+': 0.58, O: 0.78, N: 0.72 };
function drawOctet(side, opt) {
  const idx = new Map(side.atoms.map((a, i) => [a.map, i]));
  const showLp = (a) => opt.electrons || (opt.lpAtoms && opt.lpAtoms.has(a.map));
  const mol = {
    atoms: side.atoms.map((a) => ({
      label: a.label ? plain(a.label) : a.el, location: [a.x, a.y, 0],
      ...(a.charge ? { charge: a.charge } : {}),
      ...(a.radical ? { radical: a.radical >= 2 ? 2 : 1 } : {}),
      ...(showLp(a) && a.lp ? { pairs: a.lp } : {}),
      ...(opt.maps && mapNum(a) > 0 ? { map: mapNum(a) } : {}),
      ...((opt.atomColour && opt.atomColour.get(a.map)) || (!a.label && elColour(a.el)) ? { colour: (opt.atomColour && opt.atomColour.get(a.map)) || elColour(a.el) } : {}),
    })),
    bonds: side.bonds.map((b) => {
      const c = opt.bondColour && opt.bondColour.get(key(b.a, b.b));
      return { type: b.order, atoms: [idx.get(b.a), idx.get(b.b)], ...(c ? { colour: c } : {}) };
    }),
  };
  const d = O.render(mol, STYLE, letterInk(STYLE.size));
  const s = d.scale;
  const px = (m) => { const a = side.atoms[idx.get(m)]; return [a.x * s, -a.y * s]; };
  let body = haloSvg(side, px, opt.halo, s);
  d.polygons.forEach((poly, i) => {
    if (!poly || poly.length < 2) return;
    const fill = d.colours[i] || INK, a = d.alphas ? d.alphas[i] : 1;
    body += `<path d="M${poly.map((p) => f1(p[0]) + ' ' + f1(p[1])).join('L')}Z" fill="${fill}"${a != null && a < 1 ? ` fill-opacity="${a}"` : ''}/>`;
  });
  d.labels.forEach((l) => { body += `<text x="${f1(l.x)}" y="${f1(l.y)}" font-family="Arial,Helvetica,sans-serif" font-size="${f1(l.size)}" fill="${l.colour || INK}">${esc(l.text)}</text>`; });
  if ((d.maps || []).length) {
    const deg = new Map(side.atoms.map((a) => [a.map, 0]));
    side.bonds.forEach((b) => { deg.set(b.a, deg.get(b.a) + 1); deg.set(b.b, deg.get(b.b) + 1); });
    const isShown = (a) => !!a.label || a.el !== 'C' || !!a.charge || !!a.radical || deg.get(a.map) === 0;
    const obst = [];
    d.labels.forEach((l) => { const w = l.size * 0.3 * String(l.text).length; obst.push([l.x + w, l.y - l.size * 0.35, Math.max(w, l.size * 0.4)]); });
    (d.electrons || []).forEach((e) => obst.push([e.at[0], e.at[1], 0.07 * s]));
    const fs = d.maps[0].size * 0.85;
    const where = placeMapLabels(side, px, s, isShown, obst, fs);
    for (const m of d.maps) {
      const key = side.atoms[m.atom] ? side.atoms[m.atom].map : null;
      const at = (key != null && where.get(key)) || m.at;
      const y = where.get(key) ? at[1] + fs * 0.35 : at[1];
      body += `<text x="${f1(at[0])}" y="${f1(y)}" font-family="Arial,Helvetica,sans-serif" font-size="${f1(fs)}" fill="${COLOURS.map}" text-anchor="middle">${esc(m.text)}</text>`;
    }
  }
  const dots = new Map();
  for (const e of d.electrons || []) {
    const k = String(e.key);
    if (!k.startsWith('pair') && !k.startsWith('radical')) continue;
    const m = side.atoms[e.atom].map;
    if (!dots.has(m)) dots.set(m, []);
    dots.get(m).push({ at: e.at, kind: k.startsWith('pair') ? 'lp' : 'rad', key: k });
  }
  const [x0, y0, x1, y1] = d.box;
  // where the letters sit, so arrows can go round them
  const ink = d.labels.map((l) => ({ x0: l.x, y0: l.y - l.size * 0.74, x1: l.x + l.size * [...String(l.text)].reduce((t, c) => t + (ADV[c] || (/[A-Z]/.test(c) ? 0.72 : 0.54)), 0), y1: l.y + l.size * 0.03 }));
  return { svg: body, px, dots, ink, bbox: [x0, y0, x1, y1], scale: s, engine: 'octet', mol };
}

// ------------------------------------------------------------------ map-number placement
// Atom-map numbers go where they collide least: 16 directions around the atom at up to three
// distances, scored by the clearance from every atom, bond, atom label, electron dot and the map
// numbers already placed; once a spot is clear, the nearer one wins.
function segDist(x, y, p, q) {
  const dx = q[0] - p[0], dy = q[1] - p[1], L = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / L));
  return Math.hypot(x - p[0] - t * dx, y - p[1] - t * dy);
}
function placeMapLabels(side, px, s, isShown, obstacles, fs) {
  const atoms = side.atoms.map((a) => { const [x, y] = px(a.map); return [x, y, isShown(a) ? 0.36 * s : 0.08 * s]; });
  const segs = side.bonds.map((b) => [px(b.a), px(b.b)]);
  const placed = [], out = new Map();
  for (const a of side.atoms) {
    if (!(mapNum(a) > 0)) continue;
    const [x, y] = px(a.map), txt = String(mapNum(a));
    const rad = Math.max(fs * 0.3 * txt.length + fs * 0.1, fs * 0.45);
    const r0 = (isShown(a) ? 0.5 : 0.3) * s;
    let best = null;
    for (const r of [r0, r0 * 1.35, r0 * 1.75]) {
      for (let k = 0; k < 16; k++) {
        const t = -Math.PI / 4 + (k * Math.PI) / 8, cx = x + Math.cos(t) * r, cy = y + Math.sin(t) * r;
        let d = Infinity;
        for (const [ax, ay, ar] of atoms) d = Math.min(d, Math.hypot(cx - ax, cy - ay) - ar);
        for (const [p, q] of segs) d = Math.min(d, segDist(cx, cy, p, q) - 0.04 * s);
        for (const [ox, oy, or] of obstacles) d = Math.min(d, Math.hypot(cx - ox, cy - oy) - or);
        for (const [lx, ly, lr] of placed) d = Math.min(d, Math.hypot(cx - lx, cy - ly) - lr);
        const score = Math.min(d - rad, 0.12 * s) - (r - r0) * 0.3;
        if (!best || score > best.score + 1e-6) best = { score, cx, cy };
      }
    }
    placed.push([best.cx, best.cy, rad]);
    out.set(a.map, [best.cx, best.cy]);
  }
  return out;
}

// ------------------------------------------------------------------ basic
const markup = (t, fs) => String(t).replace(/<sub>(.*?)<\/sub>/g, `<tspan font-size="${f1(fs * 0.72)}" dy="${f1(fs * 0.22)}">$1</tspan><tspan dy="${f1(-fs * 0.22)}"></tspan>`).replace(/<sup>(.*?)<\/sup>/g, `<tspan font-size="${f1(fs * 0.62)}" dy="${f1(-fs * 0.4)}">$1</tspan><tspan dy="${f1(fs * 0.4)}"></tspan>`).replace(/<\/?i>/g, '');
function drawBasic(side, opt) {
  const s = opt.scale || 40;
  const pos = new Map(side.atoms.map((a) => [a.map, [a.x * s, -a.y * s]]));
  const P = (m) => pos.get(m);
  const deg = new Map(side.atoms.map((a) => [a.map, 0]));
  side.bonds.forEach((b) => { deg.set(b.a, deg.get(b.a) + 1); deg.set(b.b, deg.get(b.b) + 1); });
  const byKey = new Map(side.atoms.map((a) => [a.map, a]));
  const shown = (m) => { const a = byKey.get(m); return !!a.label || a.el !== 'C' || a.charge || a.radical || deg.get(m) === 0; };
  let bonds = '', labels = '', dotsSvg = '';
  const lineW = Math.max(0.6, Math.min(4.5, 1.6 * styleWeight()));
  for (const b of side.bonds) {
    let p = P(b.a), q = P(b.b);
    const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    const cutA = byKey.get(b.a).label ? 0.45 * s : 0.27 * s, cutB = byKey.get(b.b).label ? 0.45 * s : 0.27 * s;
    if (shown(b.a)) p = [p[0] + ux * cutA, p[1] + uy * cutA];
    if (shown(b.b)) q = [q[0] - ux * cutB, q[1] - uy * cutB];
    const c = (opt.bondColour && opt.bondColour.get(key(b.a, b.b))) || INK;
    const dash = opt.bondDash && opt.bondDash.has(key(b.a, b.b)) ? ' stroke-dasharray="5 4"' : '';
    const w = c !== INK ? lineW * 1.9 : lineW;
    const offs = b.order === 2 ? [-0.09, 0.09] : b.order === 3 ? [-0.14, 0, 0.14] : [0];
    for (const o of offs) {
      const ox = -uy * o * s, oy = ux * o * s;
      bonds += `<line x1="${f1(p[0] + ox)}" y1="${f1(p[1] + oy)}" x2="${f1(q[0] + ox)}" y2="${f1(q[1] + oy)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"${dash}/>`;
    }
  }
  const dots = new Map();
  const mapAt = opt.maps ? placeMapLabels(side, P, s, (a) => shown(a.map), [], 0.25 * s) : new Map();
  for (const a of side.atoms) {
    const [x, y] = P(a.map);
    const col = (opt.atomColour && opt.atomColour.get(a.map)) || (!a.label && elColour(a.el)) || INK;
    const taken = takenAngles(side, P, a.map);
    const nbx = side.bonds.reduce((t, b) => t + (b.a === a.map ? P(b.b)[0] - x : b.b === a.map ? P(b.a)[0] - x : 0), 0);
    const fs = 0.42 * s * (DRAW_STYLES[CUR].size / 10) / (DRAW_STYLES[CUR].bond / 14.4);
    if (a.label) {
      labels += `<text x="${f1(x)}" y="${f1(y + fs * 0.36)}" font-family="Arial,Helvetica,sans-serif" font-size="${f1(fs)}" text-anchor="middle" fill="${col}">${markup(a.label, fs)}</text>`;
    } else if (shown(a.map)) {
      labels += `<text x="${f1(x)}" y="${f1(y + fs * 0.36)}" font-family="Arial,Helvetica,sans-serif" font-size="${f1(fs)}" text-anchor="middle" fill="${col}">${a.el}</text>`;
      if (a.h) {
        const left = nbx > 0.01 * s;
        const hx = x + (left ? -1 : 1) * fs * (a.el.length > 1 ? 0.95 : 0.72);
        labels += `<text x="${f1(hx)}" y="${f1(y + fs * 0.36)}" font-family="Arial,Helvetica,sans-serif" font-size="${f1(fs)}" text-anchor="middle" fill="${col}">H${a.h > 1 ? `<tspan font-size="${f1(fs * 0.7)}" dy="${f1(fs * 0.22)}">${a.h}</tspan>` : ''}</text>`;
        taken.push(left ? Math.PI : 0);
      }
      if (a.charge) {
        const t = Math.abs(a.charge) > 1 ? Math.abs(a.charge) : '';
        labels += `<text x="${f1(x + fs * 0.62)}" y="${f1(y - fs * 0.42)}" font-family="Arial,Helvetica,sans-serif" font-size="${f1(fs * 0.7)}" text-anchor="middle" fill="${col}">${t}${a.charge > 0 ? '+' : '−'}</text>`;
        taken.push(-Math.PI / 4);
      }
    }
    const want = [];
    const lp = opt.electrons || (opt.lpAtoms && opt.lpAtoms.has(a.map)) ? a.lp || 0 : 0;
    for (let i = 0; i < (a.radical || 0); i++) want.push('rad');
    for (let i = 0; i < lp; i++) want.push('lp');
    const list = [];
    for (const kind of want) {
      const best = freeAngle(taken);
      taken.push(best);
      const r = (shown(a.map) ? 0.38 : 0.24) * s;
      const cx = x + Math.cos(best) * r, cy = y + Math.sin(best) * r;
      const px = -Math.sin(best) * 0.075 * s, py = Math.cos(best) * 0.075 * s;
      const dr = 0.045 * s;
      if (kind === 'lp') dotsSvg += `<circle cx="${f1(cx + px)}" cy="${f1(cy + py)}" r="${f1(dr)}" fill="${col}"/><circle cx="${f1(cx - px)}" cy="${f1(cy - py)}" r="${f1(dr)}" fill="${col}"/>`;
      else dotsSvg += `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(dr * 1.15)}" fill="${col}"/>`;
      list.push({ at: [cx, cy], kind, key: kind === 'lp' ? 'pair' + list.filter((z) => z.kind === 'lp').length : 'radical0' });
    }
    if (list.length) dots.set(a.map, list);
    if (opt.maps && mapNum(a) > 0 && mapAt.has(a.map)) {
      const [mx, my] = mapAt.get(a.map);
      labels += `<text x="${f1(mx)}" y="${f1(my + 0.09 * s)}" font-family="Arial,Helvetica,sans-serif" font-size="${f1(0.25 * s)}" text-anchor="middle" fill="${COLOURS.map}">${mapNum(a)}</text>`;
    }
    if (opt.ring && opt.ring.has(a.map)) labels += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(0.34 * s)}" fill="none" stroke="${COLOURS.atom}" stroke-width="1.6" stroke-dasharray="3 2"/>`;
  }
  const xs = [...pos.values()].map((p) => p[0]), ys = [...pos.values()].map((p) => p[1]);
  const pad = 0.75 * s;
  return {
    svg: haloSvg(side, P, opt.halo, s) + bonds + labels + dotsSvg, px: P, dots,
    bbox: [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad], scale: s, engine: 'basic',
  };
}

export function drawSide(side, opt = {}) {
  if (O && opt.engine !== 'basic') {
    try { return drawOctet(side, opt); } catch (e) { console.warn('Octet render failed, using basic', e); }
  }
  return drawBasic(side, opt);
}

// ------------------------------------------------------------------ arrows
// Conventions (as in a textbook scheme):
//   lone pair / radical -> new bond A–X : from the electrons on A, head stopping short of X
//   bond A–B -> lone pair on B        : from the bond's middle, head just past B, away from A
//   bond -> bond (π shift)            : middle to middle (a bond still to form: its gap)
function mid(R, a, b) { const p = R.px(a), q = R.px(b); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }
function unit(x, y) { const L = Math.hypot(x, y) || 1; return [x / L, y / L]; }

// points along the arc an arrow follows: bulge side is sign * (dy, -dx)
function arcPoints(from, to, sign, sweep, n = 24) {
  const dx = to[0] - from[0], dy = to[1] - from[1], L = Math.hypot(dx, dy) || 1, half = (sweep * Math.PI) / 360;
  const r = L / (2 * Math.sin(half)), u = [dx / L, dy / L], v = [(sign * dy) / L, (-sign * dx) / L];
  const c = [(from[0] + to[0]) / 2 - v[0] * r * Math.cos(half), (from[1] + to[1]) / 2 - v[1] * r * Math.cos(half)];
  return Array.from({ length: n + 1 }, (_, k) => { const t = -half + (2 * half * k) / n; return [c[0] + r * (v[0] * Math.cos(t) + u[0] * Math.sin(t)), c[1] + r * (v[1] * Math.cos(t) + u[1] * Math.sin(t))]; });
}
// Each arrow tries a few ways round (which lone pair, which side to bulge, where to land) and keeps
// the one that crosses the fewest letters, dots and atoms. What it says about the electrons is the same.
export function arrowGeometry(arrows, R, side) {
  const s = R.scale, ink = R.ink || [];
  const all = side.atoms.map((a) => ({ m: a.map, at: R.px(a.map) }));
  const dots = [...R.dots.values()].flat();
  const inLetter = (q, pad) => ink.some((b) => q[0] > b.x0 - pad && q[0] < b.x1 + pad && q[1] > b.y0 - pad && q[1] < b.y1 + pad);
  const turn = ([x, y], deg) => { const t = (deg * Math.PI) / 180; return [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)]; };
  // landing spots round an atom: straight on first, then swinging to either side, just clear of its letters
  const around = (p, dir, base) => [0, 30, -30, 60, -60, 90, -90].map((deg) => {
    const d = turn(dir, deg);
    let r = base;
    const spot = () => [p[0] + d[0] * r, p[1] + d[1] * r];
    if (inLetter(p, 0)) { r = 0.25 * s; while (r < 1.1 * s && inLetter(spot(), 0.1 * s)) r += 0.05 * s; }
    return { at: spot(), cost: Math.abs(deg) / 30 };
  });
  const bonds = side.bonds.map((b) => ({ k: key(b.a, b.b), p: R.px(b.a), q: R.px(b.b) }));
  const geo = [];
  arrows.forEach((A, i) => {
    const own = A.from.bond ? key(...A.from.bond) : '';
    let froms, tos;
    if (A.from.bond) froms = [{ at: mid(R, ...A.from.bond), cost: 0 }];
    else {
      const p = R.px(A.from.atom);
      const target = A.to.bond ? (A.to.toward != null ? R.px(A.to.toward) : mid(R, ...A.to.bond)) : R.px(A.to.atom);
      const ds = (R.dots.get(A.from.atom) || []).filter((d) => (A.from.what === 'rad' ? d.kind === 'rad' : d.kind === 'lp'));
      if (ds.length) froms = ds.slice().sort((u, v) => Math.hypot(u.at[0] - target[0], u.at[1] - target[1]) - Math.hypot(v.at[0] - target[0], v.at[1] - target[1])).slice(0, 2).map((d, k) => ({ at: d.at, cost: 2 * k }));
      else { const [ux, uy] = unit(target[0] - p[0], target[1] - p[1]); froms = [{ at: [p[0] + ux * 0.35 * s, p[1] + uy * 0.35 * s], cost: 0 }]; }
    }
    if (A.to.bond) {
      const [a, b] = A.to.bond;
      if (A.to.toward != null && A.from.atom != null) {
        const t = R.px(A.to.toward), src = R.px(A.to.toward === a ? b : a);
        tos = around(t, unit(src[0] - t[0], src[1] - t[1]), 0.45 * s);
      } else tos = [{ at: mid(R, a, b), cost: 0 }];
    } else {
      const p = R.px(A.to.atom);
      const otherKey = A.from.bond ? (A.from.bond[0] === A.to.atom ? A.from.bond[1] : A.from.bond[0]) : null;
      const o = otherKey != null ? R.px(otherKey) : froms[0].at;
      tos = around(p, unit(p[0] - o[0], p[1] - o[1]), 0.5 * s);
    }
    let best = null;
    for (const f of froms) for (const t of tos) {
      const from = f.at, to = t.at, dx = to[0] - from[0], dy = to[1] - from[1], L = Math.hypot(dx, dy) || 1;
      if (L < 0.35 * s) continue;
      const mx = (from[0] + to[0]) / 2, my = (from[1] + to[1]) / 2;
      // by habit, bulge away from the atoms near the chord
      const near = all.filter((q) => Math.hypot(q.at[0] - mx, q.at[1] - my) < 1.8 * s);
      const c = near.length ? [near.reduce((n, q) => n + q.at[0], 0) / near.length, near.reduce((n, q) => n + q.at[1], 0) / near.length] : [mx, my + 1];
      const habit = (dy * (mx - c[0]) - dx * (my - c[1])) >= 0 ? 1 : -1;
      for (const sign of [habit, -habit]) {
        const g = { i, kind: A.kind, from, to, sign, L, mx, my }, pts = arcPoints(from, to, sign, sweepOf(g, s));
        let cost = f.cost + t.cost + (sign === habit ? 0 : 1.6);
        pts.forEach((q, k) => {
          if (k > 1 && inLetter(q, 0.05 * s)) cost += 1.5;
          if (dots.some((d) => d.at !== from && Math.hypot(d.at[0] - q[0], d.at[1] - q[1]) < 0.1 * s)) cost += 0.7;
          if (k > 2 && k < 22 && all.some((d) => Math.hypot(d.at[0] - q[0], d.at[1] - q[1]) < 0.15 * s)) cost += 1;
          if (k > 1 && k < 24 && bonds.some((b) => b.k !== own && segDist(q[0], q[1], b.p, b.q) < 0.06 * s)) cost += 0.6;
        });
        g.top = pts[12];
        // two arrows bulging into the same spot
        if (geo.some((h) => Math.hypot(h.top[0] - g.top[0], h.top[1] - g.top[1]) < 0.3 * s || (Math.hypot(h.mx - mx, h.my - my) < 0.35 * s && h.sign === sign))) cost += 8;
        if (!best || cost < best.cost - 1e-6) best = { g, cost };
      }
    }
    if (!best) { const from = froms[0].at, to = tos[0].at; best = { g: { i, kind: A.kind, from, to, sign: 1, L: Math.hypot(to[0] - from[0], to[1] - from[1]) || 1, mx: (from[0] + to[0]) / 2, my: (from[1] + to[1]) / 2, top: from } }; }
    geo.push(best.g);
  });
  return geo;
}

// the line an arrow follows, as a circular arc with the same bulge as the drawn shape
export const sweepOf = (g, s) => (g.L < 0.9 * s ? 150 : g.L < 1.6 * s ? 120 : 95);
export function arcPath(g, sweep) {
  const r = g.L / (2 * Math.sin((sweep * Math.PI) / 360));
  return `M${f1(g.from[0])} ${f1(g.from[1])}A${f1(r)} ${f1(r)} 0 0 ${g.sign > 0 ? 1 : 0} ${f1(g.to[0])} ${f1(g.to[1])}`;
}

export function drawArrows(geo, R, colour) {
  let out = '';
  const s = R.scale;
  for (const g of geo) {
    const col = colour || (g.kind === 'fishhook' ? COLOURS.fish : COLOURS.arrow);
    // short arrows need a stronger curl to read as arrows
    const sweep = sweepOf(g, s);
    if (O && R.engine === 'octet') {
      const arrow = { id: g.i + 1, kind: g.kind, from: [g.from[0] / s, -g.from[1] / s], to: [g.to[0] / s, -g.to[1] / s], bend: g.sign * O.sweepBend(sweep) };
      try {
        let one = '';
        for (const poly of O.arrowShapes(arrow, STYLE, s)) one += `<path class="arw" d="M${poly.map((p) => f1(p[0]) + ' ' + f1(p[1])).join('L')}Z" fill="${col}"/>`;
        out += `<g class="arrow" data-kind="${g.kind}" data-path="${arcPath(g, sweep)}" data-s="${f1(s)}">${one}</g>`;
        continue;
      } catch { /* fall through to the basic arrow */ }
    }
    const [x0, y0] = g.from, [x1, y1] = g.to;
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
    const h = Math.tan((sweep * Math.PI) / 720) * L * g.sign; // same sagitta as Octet's sweep
    const cx = (x0 + x1) / 2 + (dy / L) * h * 2, cy = (y0 + y1) / 2 - (dx / L) * h * 2;
    const tx = x1 - cx, ty = y1 - cy, TL = Math.hypot(tx, ty) || 1, ux = tx / TL, uy = ty / TL;
    const hl = 9, hw = 4.2;
    const bx = x1 - ux * hl, by = y1 - uy * hl;
    out += `<g class="arrow" data-kind="${g.kind}" data-path="${arcPath(g, sweep)}" data-s="${f1(s)}"><path class="arw" d="M${f1(x0)} ${f1(y0)}Q${f1(cx)} ${f1(cy)} ${f1(bx)} ${f1(by)}" fill="none" stroke="${col}" stroke-width="1.6" stroke-linecap="round"/>`;
    const lx = bx - uy * hw, ly = by + ux * hw, rx = bx + uy * hw, ry = by - ux * hw;
    out += g.kind === 'fishhook'
      ? `<path class="arw" d="M${f1(x1)} ${f1(y1)}L${f1(g.sign > 0 ? lx : rx)} ${f1(g.sign > 0 ? ly : ry)}L${f1(bx)} ${f1(by)}Z" fill="${col}"/>`
      : `<path class="arw" d="M${f1(x1)} ${f1(y1)}L${f1(lx)} ${f1(ly)}L${f1(bx + ux * 2)} ${f1(by + uy * 2)}L${f1(rx)} ${f1(ry)}Z" fill="${col}"/>`;
    out += '</g>';
  }
  return out;
}

// The atoms an arrow starts from need their lone pairs / radicals drawn even when
// "show all electrons" is off — a curved arrow must start on electrons.
export function sourceAtoms(arrows) {
  return new Set(arrows.filter((a) => a.from.atom != null).map((a) => a.from.atom));
}

// k-shell halos from a side and its centre atoms (BFS over the side's bonds)
export function shellHalos(side, centre, k) {
  const adj = new Map(side.atoms.map((a) => [a.map, []]));
  side.bonds.forEach((b) => { if (adj.has(b.a) && adj.has(b.b)) { adj.get(b.a).push(b.b); adj.get(b.b).push(b.a); } });
  const dist = new Map();
  const q = [...centre].filter((m) => adj.has(m));
  q.forEach((m) => dist.set(m, 0));
  while (q.length) { const m = q.shift(); for (const n of adj.get(m)) if (!dist.has(n)) { dist.set(n, dist.get(m) + 1); q.push(n); } }
  const halo = new Map();
  for (const [m, d] of dist) if (d <= k) halo.set(m, d === 0 ? COLOURS.centre : d === 1 ? COLOURS.shell : COLOURS.shell2);
  return halo;
}

export function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
export { key as bondKey };
