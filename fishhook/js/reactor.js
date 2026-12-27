// Reactor page: stored runs of backend/src/interactiverxn/reactor (site/build_reactor.py).
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const f2 = (v, n = 2) => (v == null || !isFinite(v) ? '–' : (+v).toFixed(n));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const COL = { bo: '#007273', random: '#7E9292', 'nelder-mead': '#7A5BA8', slsqp: '#1B7A43', 'trust-constr': '#7BAE46', de: '#D67A14' };
const NAME = { bo: 'Bayesian optimization', random: 'Random search', 'nelder-mead': 'Nelder–Mead', slsqp: 'SLSQP', 'trust-constr': 'trust-constr', de: 'Differential evolution' };
const FONT = 'font-family="Bricolage Grotesque,sans-serif"';

function svg(w, h, body, label) { return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${body}</svg>`; }
function axes(x0, y0, x1, y1, xt, yt, xl, yl) {
  let s = `<g stroke="#A9BDBD" stroke-width="1"><line x1="${x0}" y1="${y1}" x2="${x1}" y2="${y1}"/><line x1="${x0}" y1="${y0}" x2="${x0}" y2="${y1}"/></g>`;
  for (const [v, px] of xt) s += `<line x1="${px}" y1="${y1}" x2="${px}" y2="${y1 + 4}" stroke="#A9BDBD"/><text x="${px}" y="${y1 + 17}" ${FONT} font-size="11" text-anchor="middle" fill="#4D5F5F">${v}</text>`;
  for (const [v, py] of yt) s += `<line x1="${x0 - 4}" y1="${py}" x2="${x0}" y2="${py}" stroke="#A9BDBD"/><line x1="${x0}" y1="${py}" x2="${x1}" y2="${py}" stroke="#EAF3F3"/><text x="${x0 - 7}" y="${py + 4}" ${FONT} font-size="11" text-anchor="end" fill="#4D5F5F">${v}</text>`;
  if (xl) s += `<text x="${(x0 + x1) / 2}" y="${y1 + 34}" ${FONT} font-size="12" text-anchor="middle" fill="#243838">${xl}</text>`;
  if (yl) s += `<text transform="translate(${x0 - 42},${(y0 + y1) / 2}) rotate(-90)" ${FONT} font-size="12" text-anchor="middle" fill="#243838">${yl}</text>`;
  return s;
}
function tipOn(fig, attr = 'data-tip') {
  const tip = fig.querySelector('.rc-tip'); if (!tip) return;
  fig.addEventListener('pointermove', (e) => {
    const t = e.target.closest(`[${attr}]`);
    if (!t) { tip.hidden = true; return; }
    const b = fig.getBoundingClientRect();
    tip.hidden = false; tip.textContent = t.getAttribute(attr);
    tip.style.left = (e.clientX - b.left) + 'px'; tip.style.top = (e.clientY - b.top) + 'px';
  });
  fig.addEventListener('pointerleave', () => { tip.hidden = true; });
}
function seg(el, items, cur, on) {
  el.innerHTML = items.map(([k, l]) => `<button type="button" data-k="${esc(k)}" aria-pressed="${String(k) === String(cur)}">${l}</button>`).join('');
  el.onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; [...el.children].forEach((x) => x.setAttribute('aria-pressed', x === b)); on(b.dataset.k); };
}
// light to dark: darker is more
function ramp(t) {
  const c = [[236, 246, 245], [167, 212, 210], [77, 156, 156], [0, 114, 115], [10, 52, 54]];
  t = Math.max(0, Math.min(1, t)); const i = Math.min(3, Math.floor(t * 4)), u = t * 4 - i;
  return `rgb(${c[i].map((v, j) => Math.round(v + (c[i + 1][j] - v) * u)).join(',')})`;
}

let D;
(async () => {
  D = await (await fetch('data/reactor.json')).json();
  formulationMap(); surface(); race(); sens(); diluent(); calib(); design(); robust();
})();

function formulationMap() {
  const rows = [ // method, what it is for, where it is on this page
    ['Gradient methods (SLSQP, trust region)', 'Smooth settings like temperature, pressure and time', 'In the race'],
    ['Try each choice, then tune it', 'Picking one of a few: a catalyst, a solvent, a gas', 'In “swap the nitrogen”'],
    ['Bayesian optimization', 'Every test is slow or costly', 'In the race'],
    ['Differential evolution, genetic algorithms', 'Rough ground with many peaks', 'In the race'],
    ['Fitting with a prior', 'Few data points and a rough guess', 'In “a small experiment”'],
    ['D-optimal design', 'Choosing which experiments to run', 'In “four experiments”'],
    ['Robust optimization', 'Settings that forgive small errors', 'In “safe beats perfect”'],
    ['Linear and integer programs', 'Schedules, budgets and equipment', 'Not on this page'],
  ];
  $('rc-map').innerHTML = rows.map(([a, b, c]) => `<div><b>${esc(a)}</b>${esc(b)}<div class="where">${esc(c)}</div></div>`).join('');
}

// ---------------------------------------------------------------- 1. surface
const S = { q: 0, tau: 1, over: 'bo' };
function surface() {
  const s = D.surface;
  seg($('sf-q'), [[0, 'CO yield'], [1, 'CH₄ conversion'], [2, 'H₂ yield']], S.q, (k) => { S.q = +k; drawSurface(); });
  seg($('sf-tau'), s.tau.map((t, i) => [i, `${(t * 1000).toFixed(t < 0.002 ? 0 : 0)} ms`]), S.tau, (k) => { S.tau = +k; drawSurface(); });
  $('sf-over').innerHTML = '<option value="">Hide the dots</option>' + Object.keys(D.traces.methods).map((m) => `<option value="${m}"${m === S.over ? ' selected' : ''}>Dots: ${NAME[m]}</option>`).join('');
  $('sf-over').onchange = (e) => { S.over = e.target.value; drawSurface(); };
  tipOn($('sf-fig'));
  drawSurface();
}
function drawSurface() {
  const s = D.surface, nT = s.T.length, nO = s.O2.length;
  const W = 760, H = 380, x0 = 64, y0 = 14, x1 = W - 90, y1 = H - 46, cw = (x1 - x0) / nT, ch = (y1 - y0) / nO;
  const vals = s.cells.map((c) => (c ? c[S.q] : null)), mx = Math.max(1e-9, ...vals.filter((v) => v != null));
  let body = '';
  for (let i = 0; i < nT; i++) for (let j = 0; j < nO; j++) {
    const c = s.cells[S.tau * nT * nO + i * nO + j];
    const v = c ? c[S.q] : null;
    const tip = c ? `T ${s.T[i]} K · O₂ ${s.O2[j]} · CO ${f2(c[0], 3)} · conv ${f2(c[1], 3)} · H₂ ${f2(c[2], 3)} · T out ${Math.round(c[3])} K` : 'failed';
    body += `<rect x="${(x0 + i * cw).toFixed(1)}" y="${(y1 - (j + 1) * ch).toFixed(1)}" width="${(cw + 0.5).toFixed(1)}" height="${(ch + 0.5).toFixed(1)}" fill="${v == null ? '#DFEAEA' : ramp(v / mx)}" data-tip="${esc(tip)}"/>`;
  }
  const xt = s.T.filter((_, i) => i % 2 === 0).map((t) => [t, x0 + (s.T.indexOf(t) + 0.5) * cw]);
  const yt = s.O2.filter((_, j) => j % 3 === 0).map((o) => [o, y1 - (s.O2.indexOf(o) + 0.5) * ch]);
  body += axes(x0, y0, x1, y1, xt, yt, 'inlet temperature (K)', 'O₂ : CH₄ feed ratio');
  // color bar
  for (let k = 0; k < 40; k++) body += `<rect x="${x1 + 22}" y="${y1 - (k + 1) * (y1 - y0) / 40}" width="14" height="${(y1 - y0) / 40 + 0.5}" fill="${ramp(k / 39)}"/>`;
  body += `<text x="${x1 + 42}" y="${y0 + 10}" ${FONT} font-size="11" fill="#4D5F5F">${f2(mx, 2)}</text><text x="${x1 + 42}" y="${y1}" ${FONT} font-size="11" fill="#4D5F5F">0</text>`;
  // optimizer overlay (all its points, projected; size = residence time)
  if (S.over) {
    const m = D.traces.methods[S.over];
    const tx = (T) => x0 + ((T - s.T[0]) / (s.T[nT - 1] - s.T[0])) * (x1 - x0 - cw) + cw / 2;
    const oy = (o) => y1 - ((o - s.O2[0]) / (s.O2[nO - 1] - s.O2[0])) * (y1 - y0 - ch) - ch / 2;
    m.points.forEach((p, i) => {
      const r = 3 + 3 * (Math.log10(p.tau_s) + 4) / 2.7;
      body += `<circle class="ov" cx="${tx(p.T).toFixed(1)}" cy="${oy(p['feed:O2']).toFixed(1)}" r="${r.toFixed(1)}" fill="${COL[S.over]}" fill-opacity=".85" stroke="#fff" stroke-width="1.2" data-tip="${esc(`${NAME[S.over]} #${i + 1}: T ${Math.round(p.T)} K · O₂ ${f2(p['feed:O2'])} · τ ${f2(p.tau_s * 1000, 1)} ms · CO yield ${f2(p.y, 3)}`)}" style="${reduced ? '' : `opacity:0;animation:rcin .25s ${i * 40}ms forwards`}"/>`;
    });
  }
  $('sf-fig').innerHTML = `<style>@keyframes rcin{to{opacity:1}}</style>` + svg(W, H, body, 'CO yield over temperature and O2 ratio') + '<div class="rc-tip" hidden></div>';
  const best = s.cells.map((c, k) => [c, k]).filter(([c, k]) => c && Math.floor(k / (nT * nO)) === S.tau).sort((a, b) => b[0][0] - a[0][0])[0];
  const bi = best[1] % (nT * nO);
  $('sf-cap').textContent = `Best square here: ${s.T[Math.floor(bi / nO)]} K with ${s.O2[bi % nO]} O₂ for each CH₄. It turns ${Math.round(100 * best[0][0])}% of the methane into CO.${S.over ? ` The dots are every simulation ${NAME[S.over]} ran. Bigger dots ran longer.` : ''}`;
}

// ---------------------------------------------------------------- 2. race
const R = { shown: Infinity };
function race() {
  tipOn($('race-fig'));
  drawRace();
  const ms = D.traces.methods, rows = Object.entries(ms).sort((a, b) => b[1].best - a[1].best);
  $('race-tab').innerHTML = `<thead><tr><th>Search</th><th>Best yield</th><th>Runs</th><th>90% converted?</th></tr></thead><tbody>${rows.map(([k, m]) => `<tr><td><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${COL[k]};margin-right:6px"></i>${NAME[k]}</td><td>${f2(m.best, 3)}</td><td>${m.n_sim}</td><td>${m.constraint ? (m.feasible ? '✓' : '✗') : 'not asked'}</td></tr>`).join('')}</tbody>`;
  $('race-note').textContent = 'A gradient step costs 4 simulations. After 20, Bayesian optimization is already within 0.02 of the best. trust-constr climbs highest and takes the most runs, 178.';
  $('rc-play').onclick = () => {
    if (reduced) { R.shown = Infinity; drawRace(); return; }
    const N = Math.max(...Object.values(D.traces.methods).map((m) => m.points.length));
    R.shown = 0; const t0 = performance.now();
    const step = (ts) => { R.shown = Math.floor((ts - t0) / 30); drawRace(); $('rc-step').textContent = `${Math.min(R.shown, N)} simulations`; if (R.shown < N) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
}
function drawRace() {
  const ms = D.traces.methods, N = Math.max(...Object.values(ms).map((m) => m.points.length));
  const W = 640, H = 360, x0 = 58, y0 = 14, x1 = W - 16, y1 = H - 46;
  const lx = (n) => x0 + (Math.log(n) / Math.log(N)) * (x1 - x0), ly = (v) => y1 - (Math.max(0, v) / 1.0) * (y1 - y0);
  let body = axes(x0, y0, x1, y1, [1, 2, 5, 10, 20, 50, 100, 178].filter((v) => v <= N).map((v) => [v, lx(v)]), [0, 0.25, 0.5, 0.75, 1].map((v) => [v, ly(v)]), 'reactor simulations (log scale)', 'best CO yield so far');
  for (const [k, m] of Object.entries(ms)) {
    let best = -1, d = '';
    const pts = m.points.slice(0, R.shown);
    pts.forEach((p, i) => {
      const ok = p.y != null && (!m.constraint || (p.conv ?? 0) >= 0.9);
      if (ok && p.y > best) best = p.y;
      if (best >= 0) d += `${d ? 'L' : 'M'}${lx(i + 1).toFixed(1)} ${ly(best).toFixed(1)}`;
    });
    if (d) body += `<path d="${d}" fill="none" stroke="${COL[k]}" stroke-width="2.4" stroke-linejoin="round"/>`;
    if (best >= 0) body += `<circle cx="${lx(pts.length).toFixed(1)}" cy="${ly(best).toFixed(1)}" r="4.5" fill="${COL[k]}" data-tip="${esc(`${NAME[k]}: ${f2(best, 3)} after ${pts.length} simulations`)}"/>`;
  }
  $('race-fig').innerHTML = svg(W, H, body, 'Best CO yield against simulations for six searches') + '<div class="rc-key">' + Object.keys(ms).map((k) => `<span><i style="background:${COL[k]}"></i>${NAME[k]}</span>`).join('') + '</div><div class="rc-tip" hidden></div>';
}

// ---------------------------------------------------------------- 3. sensitivities
function sens() {
  const rows = D.sensitivity.rows, W = 760, rowH = 28, H = rows.length * rowH + 40, x0 = 300, x1 = W - 20, mid = (x0 + x1) / 2;
  const mx = Math.max(...rows.map((r) => Math.abs(r.S)));
  let body = `<line x1="${mid}" y1="6" x2="${mid}" y2="${H - 26}" stroke="#5C7070"/>`;
  rows.forEach((r, i) => {
    const y = 10 + i * rowH, w = (Math.abs(r.S) / mx) * (x1 - mid - 10);
    const x = r.S >= 0 ? mid : mid - w;
    body += `<text x="${x0 - 10}" y="${y + 15}" ${FONT} font-size="12" text-anchor="end" fill="#122323">${esc(r.equation)}</text>`;
    body += `<rect x="${x.toFixed(1)}" y="${y + 3}" width="${w.toFixed(1)}" height="${rowH - 10}" rx="3" fill="${r.S >= 0 ? '#1B7A43' : '#B33A1A'}" style="${reduced ? '' : `transform-origin:${mid}px 0;transform:scaleX(0);animation:grow .6s ${i * 60}ms forwards`}"><title>S = ${f2(r.S, 3)}</title></rect>`;
    const inside = r.S < 0 && x - 40 < x0;
    body += `<text x="${inside ? x + 6 : r.S >= 0 ? x + w + 6 : x - 6}" y="${y + 15}" ${FONT} font-size="11" text-anchor="${inside || r.S >= 0 ? 'start' : 'end'}" fill="${inside ? '#fff' : '#4D5F5F'}">${f2(r.S, 2)}</text>`;
  });
  body += `<text x="${mid}" y="${H - 8}" ${FONT} font-size="12" text-anchor="middle" fill="#243838">green: a faster rate makes more CO. red: less</text>`;
  $('sens-fig').innerHTML = `<style>@keyframes grow{to{transform:scaleX(1)}}</style>` + svg(W, H, body, 'Sensitivity of CO to rate constants');
}

// ---------------------------------------------------------------- 4. diluent
function diluent() {
  const per = D.diluent.per_diluent, keys = Object.keys(per), W = 560, H = 322, x0 = 56, y0 = 14, x1 = W - 16, y1 = H - 68;
  const mx = Math.max(...keys.map((k) => per[k].best_yield)) * 1.1, bw = (x1 - x0) / keys.length;
  const ly = (v) => y1 - (v / mx) * (y1 - y0);
  let body = axes(x0, y0, x1, y1, keys.map((k, i) => [k === 'AR' ? 'Ar' : k.replace('2', '₂').replace('H₂O', 'H₂O'), x0 + (i + 0.5) * bw]), [0, 0.5, 1, 1.5, 2].filter((v) => v <= mx).map((v) => [v, ly(v)]), 'diluent', 'best CO yield (per CH₄ fed)');
  body += `<line x1="${x0}" y1="${ly(1)}" x2="${x1}" y2="${ly(1)}" stroke="#B33A1A" stroke-dasharray="5 4"/><line x1="${x0}" y1="${H - 8}" x2="${x0 + 24}" y2="${H - 8}" stroke="#B33A1A" stroke-dasharray="5 4"/><text x="${x0 + 30}" y="${H - 4}" ${FONT} font-size="11" fill="#B33A1A">1 CO per CH₄: the most an inert diluent allows</text>`;  // reference line first, so the bar values sit on top of it
  keys.forEach((k, i) => {
    const v = per[k].best_yield, x = x0 + i * bw + bw * 0.2;
    body += `<rect x="${x}" y="${ly(v)}" width="${bw * 0.6}" height="${y1 - ly(v)}" rx="3" fill="${k === 'CO2' ? '#D67A14' : '#007273'}"><title>${k}: ${f2(v, 3)} · ${per[k].n_sim} simulations · CO₂ yield ${f2(per[k].CO2_yield, 3)}</title></rect>`;
    body += `<text x="${x + bw * 0.3}" y="${ly(v) - 6}" ${FONT} font-size="12" text-anchor="middle" fill="#122323" stroke="#fff" stroke-width="4" paint-order="stroke">${f2(v, 2)}</text>`;
  });
  $('dil-fig').innerHTML = svg(W, H, body, 'Best CO yield per diluent');
  $('dil-note').innerHTML = `<b>CO₂ looks like the winner, but it cheats.</b> It gets used up: ${f2(Math.abs(per.CO2.CO2_yield), 2)} for each methane. So it is not only thinning the mix, it is feeding the reaction. A fair search has to rule that out.<details style="margin-top:8px"><summary class="plus">The full note</summary><p style="margin:6px 0 0">${esc(D.diluent.note)}</p></details>`;
}

// ---------------------------------------------------------------- 5. calibration
const CAL = { T: '345' };
const CC = { truth: ['#122323', 'truth', ''], prior: ['#7E9292', 'the model’s guess', '6 4'], data_only: ['#B33A1A', 'data only', ''], with_prior: ['#1B7A43', 'data and guess', ''] };
function calib() {
  const c = D.calibration;
  seg($('cal-T'), Object.keys(c.curves).map((t) => [t, `${t} K`]), CAL.T, (k) => { CAL.T = k; drawCal(); });
  tipOn($('cal-fig'));
  drawCal();
  // per-seed errors
  const W = 420, H = 220, x0 = 120, y0 = 10, x1 = W - 16, y1 = H - 40, groups = [['data_only', 'data only'], ['prior_only', 'guess only'], ['with_prior', 'both']];
  const mx = Math.max(...c.rows.flatMap((r) => groups.map(([g]) => r[g]))) * 1.05, lx = (v) => x0 + (v / mx) * (x1 - x0);
  let body = axes(x0, y0, x1, y1, [0, 5, 10, 15, 20, 25, 30].filter((v) => v <= mx).map((v) => [v, lx(v)]), [], 'error in activation energy (kJ/mol), 20 tries', '');
  groups.forEach(([g, lab], i) => {
    const y = y0 + 20 + i * 50;
    body += `<text x="${x0 - 8}" y="${y + 4}" ${FONT} font-size="12" text-anchor="end" fill="#122323">${lab}</text>`;
    c.rows.forEach((r, j) => { body += `<circle cx="${lx(r[g]).toFixed(1)}" cy="${(y + ((j % 5) - 2) * 3).toFixed(1)}" r="3.2" fill="${g === 'with_prior' ? '#1B7A43' : g === 'data_only' ? '#B33A1A' : '#7E9292'}" fill-opacity=".7"/>`; });
    body += `<line x1="${lx(c.median[g])}" y1="${y - 12}" x2="${lx(c.median[g])}" y2="${y + 12}" stroke="#122323" stroke-width="2.5"/><text x="${lx(c.median[g]) + 5}" y="${y - 12}" ${FONT} font-size="11" fill="#122323">median ${f2(c.median[g], 1)}</text>`;
  });
  $('cal-err').innerHTML = svg(W, H, body, 'Activation-energy error with and without the prior');
  $('cal-tab').innerHTML = `<thead><tr><th>Fitting method</th><th>Runs</th><th>Eₐ₂ found</th></tr></thead><tbody>${Object.entries(c.evals).map(([k, v]) => `<tr><td>${{ lm: 'Levenberg–Marquardt', trf: 'Trust-region reflective', lbfgs: 'L-BFGS', adam: 'Adam (finite differences)' }[k] || k}</td><td>${v.n_eval.toLocaleString()}</td><td>${f2(v.Ea2, 1)} kJ/mol</td></tr>`).join('')}</tbody>`;
}
function drawCal() {
  const c = D.calibration, cur = c.curves[CAL.T], t = c.t, W = 600, H = 330, x0 = 58, y0 = 14, x1 = W - 16, y1 = H - 46;
  const lx = (v) => x0 + (Math.log10(v / t[0]) / Math.log10(t[t.length - 1] / t[0])) * (x1 - x0);
  const mx = Math.max(...Object.values(cur).flat()) * 1.1, ly = (v) => y1 - (v / mx) * (y1 - y0);
  let body = axes(x0, y0, x1, y1, [5, 10, 30, 100, 300, 1000].map((v) => [v, lx(v)]), [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6].filter((v) => v <= mx).map((v) => [v, ly(v)]), 'time (s, log scale)', '[B] / [A]₀');
  for (const [k, [col, , dash]] of Object.entries(CC)) {
    const d = cur[k].map((v, i) => `${i ? 'L' : 'M'}${lx(t[i]).toFixed(1)} ${ly(v).toFixed(1)}`).join('');
    body += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${k === 'truth' ? 2.6 : 2}" ${dash ? `stroke-dasharray="${dash}"` : ''} style="${reduced ? '' : 'stroke-dasharray:1200;stroke-dashoffset:1200;animation:draw 1.2s forwards'}"/>`;
  }
  const ob = c.obs.find((o) => String(Math.round(o.T)) === CAL.T);
  if (ob) ob.t.forEach((tt, i) => { body += `<circle cx="${lx(tt)}" cy="${ly(ob.B[i])}" r="5" fill="#fff" stroke="#122323" stroke-width="2" data-tip="observed B at ${tt} s: ${f2(ob.B[i], 3)}"/>`; });
  $('cal-fig').innerHTML = `<style>@keyframes draw{to{stroke-dashoffset:0}}</style>` + svg(W, H, body, 'Intermediate B over time: truth, prior and fits') + '<div class="rc-key">' + Object.values(CC).map(([col, lab]) => `<span><i style="background:${col}"></i>${lab}</span>`).join('') + '<span>○ measured</span></div><div class="rc-tip" hidden></div>';
}

// ---------------------------------------------------------------- 6. D-optimal
const DZ = { n: 4 };
function design() {
  tipOn($('dz-fig'));
  drawDz();
  $('dz-play').onclick = () => {
    if (reduced) { DZ.n = 4; drawDz(); return; }
    DZ.n = 0; drawDz();
    const tick = () => { DZ.n++; drawDz(); if (DZ.n < 4) setTimeout(tick, 700); };
    setTimeout(tick, 500);
  };
}
function drawDz() {
  const d = D.design, cands = d.candidates, Ts = [...new Set(cands.map((c) => c.T))], As = [...new Set(cands.map((c) => c.A0))];
  const W = 520, H = 260, x0 = 60, y0 = 20, x1 = W - 20, y1 = H - 50, ins = 18;
  const px = (T) => x0 + ins + ((T - Ts[0]) / (Ts[Ts.length - 1] - Ts[0])) * (x1 - x0 - 2 * ins), py = (A) => y1 - ins - (As.indexOf(A) / (As.length - 1)) * (y1 - y0 - 2 * ins);
  let body = axes(x0, y0, x1, y1, Ts.filter((_, i) => i % 2 === 0).map((T) => [T, px(T)]), As.map((A) => [A, py(A)]), 'temperature (K)', 'starting [A]₀');
  cands.forEach((c, i) => { body += `<circle cx="${px(c.T)}" cy="${py(c.A0)}" r="6" fill="#DFEAEA" stroke="#A9BDBD" data-tip="candidate ${i + 1}: ${c.T} K, A₀ ${c.A0}"/>`; });
  d.dopt.slice(0, DZ.n).forEach((s, k) => {
    body += `<circle cx="${px(s.T)}" cy="${py(s.A0)}" r="11" fill="#007273" stroke="#fff" stroke-width="2" data-tip="pick ${k + 1}: ${s.T} K, A₀ ${s.A0} → SD(Eₐ₁) ${f2(s.sd_Ea1, 2)}, SD(Eₐ₂) ${f2(s.sd_Ea2, 2)} kJ/mol"/><text x="${px(s.T)}" y="${py(s.A0) + 4}" ${FONT} font-size="11" font-weight="700" text-anchor="middle" fill="#fff">${k + 1}</text>`;
  });
  $('dz-fig').innerHTML = svg(W, H, body, 'Candidate experiments and the D-optimal picks') + '<div class="rc-tip" hidden></div>';
  const last = d.dopt[Math.max(0, DZ.n - 1)];
  $('dz-step').textContent = DZ.n ? `After ${DZ.n}: activation energies known to ±${f2(last.sd_Ea1, 1)} and ±${f2(last.sd_Ea2, 1)} kJ/mol` : 'Before any: ±10 kJ/mol each';
  // histogram of random SDs (Ea2) vs D-opt
  const r = d.random.map((x) => x.sd_Ea2).sort((a, b) => a - b), med = r[Math.floor(r.length / 2)];
  const HW = 520, HH = 240, hx0 = 50, hx1 = HW - 16, hy0 = 44, hy1 = HH - 46, mx = Math.max(...r) * 1.05;
  const nb = 16, bins = new Array(nb).fill(0); r.forEach((v) => bins[Math.min(nb - 1, Math.floor((v / mx) * nb))]++);
  const bmax = Math.max(...bins), lx = (v) => hx0 + (v / mx) * (hx1 - hx0);
  let hb = axes(hx0, hy0, hx1, hy1, [0, 0.5, 1, 2, 3, 4, 5].filter((v) => v <= mx).map((v) => [v, lx(v)]), [], 'how unsure you still are after 4 experiments (kJ/mol)', '');
  bins.forEach((b, i) => { if (b) hb += `<rect x="${lx((i / nb) * mx) + 1}" y="${hy1 - (b / bmax) * (hy1 - hy0)}" width="${(hx1 - hx0) / nb - 2}" height="${(b / bmax) * (hy1 - hy0)}" fill="#B9CBCB"><title>${b} random sets</title></rect>`; });
  const dv = d.dopt[3].sd_Ea2;
  hb += `<line x1="${lx(med)}" y1="${hy0}" x2="${lx(med)}" y2="${hy1}" stroke="#4D5F5F" stroke-dasharray="4 3"/><text x="${lx(med) + 4}" y="${hy0 - 22}" ${FONT} font-size="11" fill="#4D5F5F">random pick ${f2(med, 2)}</text>`;
  hb += `<line x1="${lx(dv)}" y1="${hy0}" x2="${lx(dv)}" y2="${hy1}" stroke="#007273" stroke-width="3"/><text x="${lx(dv) + 4}" y="${hy0 - 8}" ${FONT} font-size="11" font-weight="700" fill="#007273">these four ${f2(dv, 2)}</text>`;
  $('dz-hist').innerHTML = svg(HW, HH, hb, 'Posterior uncertainty: D-optimal against 50 random designs');
}

// ---------------------------------------------------------------- 7. robust
function robust() {
  const r = D.robust, cv = r.curve, W = 600, H = 330, x0 = 58, y0 = 14, x1 = W - 16, y1 = H - 46;
  const lx = (T) => x0 + ((T - cv[0].T) / (cv[cv.length - 1].T - cv[0].T)) * (x1 - x0), ly = (v) => y1 - (Math.min(1, Math.max(0, v)) / 1.0) * (y1 - y0);
  let body = axes(x0, y0, x1, y1, [300, 320, 340, 360, 380, 400, 420].map((v) => [v, lx(v)]), [0, 0.2, 0.4, 0.6, 0.8, 1].map((v) => [v, ly(v)]), 'temperature (K)', 'yield of B');
  const up = cv.map((p) => [lx(p.T), ly(p.mean + 2 * p.std)]), dn = cv.map((p) => [lx(p.T), ly(p.mean - 2 * p.std)]).reverse();
  body += `<path d="M${up.map((p) => p.join(' ')).join('L')}L${dn.map((p) => p.join(' ')).join('L')}Z" fill="#007273" fill-opacity=".14"/>`;
  body += `<path d="${cv.map((p, i) => `${i ? 'L' : 'M'}${lx(p.T).toFixed(1)} ${ly(p.nominal).toFixed(1)}`).join('')}" fill="none" stroke="#122323" stroke-width="2.2"/>`;
  body += `<path d="${cv.map((p, i) => `${i ? 'L' : 'M'}${lx(p.T).toFixed(1)} ${ly(p.mean - 2 * p.std).toFixed(1)}`).join('')}" fill="none" stroke="#007273" stroke-width="2.2" stroke-dasharray="6 4"/>`;
  cv.forEach((p) => { body += `<rect x="${lx(p.T) - 4}" y="${y0}" width="8" height="${y1 - y0}" fill="transparent" data-tip="${p.T.toFixed(0)} K: nominal ${f2(p.nominal, 3)} · mean ${f2(p.mean, 3)} ± ${f2(p.std, 3)}"/>`; });
  for (const [o, col, lab] of [[r.nominal, '#122323', 'perfect on paper'], [r.robust, '#007273', 'safe']]) {
    body += `<line x1="${lx(o.T)}" y1="${y0}" x2="${lx(o.T)}" y2="${y1}" stroke="${col}" stroke-dasharray="3 3"/><text x="${lx(o.T) + 5}" y="${y0 + (lab[0] === 'p' ? 12 : 27)}" ${FONT} font-size="11" fill="${col}" stroke="#fff" stroke-width="4" paint-order="stroke">${lab} ${o.T.toFixed(0)} K</text>`;
  }
  $('rb-fig').innerHTML = svg(W, H, body, 'Nominal and robust optimum of the B yield') + `<div class="rc-key"><span><i style="background:#122323"></i>if the numbers are exactly right</span><span><i style="background:#007273"></i>if they are off a little (shaded: likely range)</span></div><div class="rc-tip" hidden></div>`;
  tipOn($('rb-fig'));
  const row = (o, lab) => `<tr><td>${lab}</td><td>${o.T.toFixed(0)} K</td><td>${o.t.toFixed(0)} s</td><td>${f2(o.nominal_yield, 3)}</td><td>${f2(o.mean, 3)}</td><td>${f2(o.std, 3)}</td></tr>`;
  $('rb-tab').innerHTML = `<thead><tr><th></th><th>Temp.</th><th>Time</th><th>On paper</th><th>Average</th><th>Spread</th></tr></thead><tbody>${row(r.nominal, 'Perfect on paper')}${row(r.robust, 'Safe')}</tbody><caption style="caption-side:bottom;text-align:left;font-size:16px;color:var(--muted);padding-top:10px">Safe gives up ${f2(r.nominal.nominal_yield - r.robust.nominal_yield, 3)} of the yield and cuts the spread from ${f2(r.nominal.std, 3)} to ${f2(r.robust.std, 3)}.</caption>`;
}
