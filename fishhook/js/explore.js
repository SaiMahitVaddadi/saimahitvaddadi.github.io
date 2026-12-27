// Explore: a reaction network grown from one molecule, scored with an ensemble barrier model,
// and the paths/cost of each search strategy (data from site/build_explore.py).
import { drawSide, loadOctet, octetReady, styleWeight, arrowGeometry, drawArrows, sourceAtoms } from './mech-render.js?v=3474c39d';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NS = 'http://www.w3.org/2000/svg';
const STRATS = {
  dijkstra: 'Check everything', lazy_best_first: 'Best first', prior_best_first: 'Best first, with a hunch',
  beam5: 'Keep the best 5', mcts: 'Monte Carlo tree',
};
const S = { idx: [], net: null, sum: null, task: 0, strat: 'dijkstra', sigma: false, view: { k: 1, x: 0, y: 0 } };

(async () => {
  await loadOctet(new URL('vendor/octet.js', document.baseURI).href);
  const [idx, sum] = await Promise.all([fetch('data/explore_index.json').then((r) => r.json()), fetch('data/explore_summary.json').then((r) => r.json())]);
  S.idx = idx; S.sum = sum;
  $('ex-start').innerHTML = idx.map((n, i) => `<option value="${i}">${esc(n.start)} · ${n.nodes} species, ${n.edges} steps</option>`).join('');
  $('ex-start').addEventListener('change', (e) => load(+e.target.value));
  $('ex-task').addEventListener('change', (e) => { S.task = +e.target.value; draw(); });
  $('ex-strat').addEventListener('change', (e) => { S.strat = e.target.value; draw(); });
  $('ex-sigma').addEventListener('change', (e) => { S.sigma = e.target.checked; draw(); });
  wirePanZoom();
  results();
  await load(0);
})();

async function load(i) {
  S.net = await fetch(`data/explore_net_${S.idx[i].slug}.json`).then((r) => r.json());
  S.task = 0; S.view = { k: 1, x: 0, y: 0 };
  layout();
  $('ex-task').innerHTML = S.net.tasks.map((t, j) => `<option value="${j}">${esc(S.net.nodes[t.target].id)} (best ${t.optimal.toFixed(1)})</option>`).join('');
  draw();
}

// radial layout: ring = hops from the start; within a ring, order by the parent's angle, then cost
function layout() {
  const { nodes, edges } = S.net;
  const adj = nodes.map(() => []);
  edges.forEach((e, i) => adj[e.s].push([e.t, i]));
  const hop = new Array(nodes.length).fill(-1), parent = new Array(nodes.length).fill(-1);
  hop[0] = 0; let q = [0];
  while (q.length) { const nq = []; for (const u of q) for (const [v] of adj[u]) if (hop[v] < 0) { hop[v] = hop[u] + 1; parent[v] = u; nq.push(v); } q = nq; }
  const ang = new Array(nodes.length).fill(0), R = [0, 150, 300, 450];
  for (let h = 1; h <= 3; h++) {
    const ring = nodes.map((_, i) => i).filter((i) => hop[i] === h);
    ring.sort((a, b) => (ang[parent[a]] - ang[parent[b]]) || ((nodes[a].cost ?? 999) - (nodes[b].cost ?? 999)));
    ring.forEach((i, j) => { ang[i] = (2 * Math.PI * (j + 0.5)) / ring.length; });
  }
  S.pos = nodes.map((_, i) => (hop[i] < 0 ? [0, 0] : [R[hop[i]] * Math.cos(ang[i]), R[hop[i]] * Math.sin(ang[i])]));
  S.hop = hop;
}
function costColour(c) {
  if (c == null) return '#A9BDBD';
  const t = Math.max(0, Math.min(1, (c - 55) / 45)); // 55 -> green, 100 -> red
  const a = [27, 122, 67], b = [179, 58, 26];
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
}

function draw() {
  const { nodes, edges, tasks } = S.net;
  const t = tasks[S.task];
  const svg = $('ex-svg');
  const paid = new Set(S.strat === 'dijkstra' ? edges.map((_, i) => i) : (t[S.strat] || {}).paid || []);
  const path = t.dijkstra;
  const onPath = new Set(path.slice(1).map((v, i) => `${path[i]}-${v}`));
  const W = 1000, H = 1000;
  const v = S.view;
  let g = `<g transform="translate(${W / 2 + v.x},${H / 2 + v.y}) scale(${v.k})">`;
  [150, 300, 450].forEach((r) => { g += `<circle r="${r}" fill="none" stroke="#DFEAEA" stroke-width="${1 / v.k}"/>`; });
  edges.forEach((e, i) => {
    if (onPath.has(`${e.s}-${e.t}`)) return;
    const [x1, y1] = S.pos[e.s], [x2, y2] = S.pos[e.t];
    const p = paid.has(i);
    const w = (S.sigma ? 0.4 + e.sigma * 0.35 : (p ? 1.1 : 0.6)) / Math.sqrt(v.k);
    g += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${p && S.strat !== 'dijkstra' ? '#E08A1E' : '#7E9292'}" stroke-opacity="${p ? 0.55 : 0.12}" stroke-width="${w.toFixed(2)}"/>`;
  });
  path.slice(1).forEach((b, i) => {
    const a = path[i];
    const [x1, y1] = S.pos[a], [x2, y2] = S.pos[b];
    g += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#007273" stroke-width="${4 / Math.sqrt(v.k)}" stroke-linecap="round"/>`;
  });
  nodes.forEach((n, i) => {
    const [x, y] = S.pos[i];
    const r = (i === 0 ? 9 : i === t.target ? 8 : path.includes(i) ? 6 : 3.2) / Math.sqrt(v.k);
    g += `<circle data-i="${i}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${i === 0 ? '#122323' : costColour(n.cost)}" stroke="${i === t.target ? '#122323' : '#fff'}" stroke-width="${(i === t.target ? 2.5 : 0.8) / Math.sqrt(v.k)}"/>`;
  });
  g += '</g>';
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = g;
  $('ex-key').innerHTML = `<span><i style="background:#007273"></i>the easiest path</span>${S.strat !== 'dijkstra' ? '<span><i style="background:#E08A1E"></i>steps this search looked at</span>' : '<span>every step was looked at</span>'}<span><i style="background:#7E9292"></i>other steps</span>`;
  side(t, paid);
  steps(t);
}

function side(t, paid) {
  const rows = Object.keys(STRATS).map((k) => {
    const r = k === 'dijkstra' ? { found: true, cost: t.optimal, calls: S.net.full_calls } : t[k];
    const reg = r.found ? r.cost - t.optimal : null;
    return `<tr data-k="${k}"${k === S.strat ? ' class="sel"' : ''}><td>${STRATS[k]}</td><td>${r.found ? r.cost.toFixed(1) : '<span class="n">not found</span>'}</td><td>${reg == null ? '–' : reg.toFixed(1)}</td><td>${r.calls.toLocaleString()}</td></tr>`;
  }).join('');
  const target = S.net.nodes[t.target].id;
  $('ex-side').innerHTML = `<p class="mono" style="margin:0 0 8px;font-size:15px">${esc(S.net.start)} → ${esc(target)}</p>
    <p style="margin:0 0 10px">The hardest step on the easiest path costs <b>${t.optimal.toFixed(1)} kcal/mol</b>.</p>
    <div class="ex-tw"><table class="ex"><thead><tr><th>Search</th><th>Cost</th><th>Missed by</th><th>Looks</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="small muted" style="margin-top:10px">Pick a row to see what that search looked at. A look is one call to the barrier model. The whole network has ${S.net.nodes.length} species and took ${S.net.full_calls.toLocaleString()} looks.</p>`;
  $('ex-side').querySelectorAll('tr[data-k]').forEach((tr) => tr.addEventListener('click', () => { S.strat = tr.dataset.k; $('ex-strat').value = S.strat; draw(); }));
}

function scheme(f) {
  const R = drawSide(f.reactants, { lpAtoms: sourceAtoms(f.arrows), maps: false }), P = drawSide(f.products, { maps: false });
  const arrows = drawArrows(arrowGeometry(f.arrows, R, f.reactants), R);
  const gap = 80, pad = 20, extra = 0.9 * R.scale;
  const rW = R.bbox[2] - R.bbox[0], rH = R.bbox[3] - R.bbox[1], pW = P.bbox[2] - P.bbox[0], pH = P.bbox[3] - P.bbox[1];
  const H = Math.max(rH + 2 * extra, pH) + 2 * pad, W = rW + 2 * extra + gap + pW + 2 * pad;
  const rx = pad + extra - R.bbox[0], ry = H / 2 - (R.bbox[1] + R.bbox[3]) / 2, px = pad + 2 * extra + rW + gap - P.bbox[0], py = H / 2 - (P.bbox[1] + P.bbox[3]) / 2;
  const ax0 = pad + 2 * extra + rW + 16, ax1 = ax0 + gap - 32, ay = H / 2;
  const z = (octetReady() ? 1.8 : 1.0);
  return `<svg xmlns="${NS}" viewBox="0 0 ${Math.ceil(W)} ${Math.ceil(H)}" width="${Math.ceil(W * z)}" role="img" aria-label="Reaction step with curved arrows"><g transform="translate(${rx.toFixed(1)},${ry.toFixed(1)})">${R.svg}${arrows}</g><line x1="${ax0}" y1="${ay}" x2="${ax1 - 8}" y2="${ay}" stroke="#122323" stroke-width="${(1.6 * styleWeight()).toFixed(2)}"/><path d="M${ax1} ${ay}l-11 -4.5v9z" fill="#122323"/><g transform="translate(${px.toFixed(1)},${py.toFixed(1)})">${P.svg}</g></svg>`;
}

function steps(t) {
  const { nodes, edges, flows } = S.net;
  const byPair = new Map(edges.map((e, i) => [`${e.s}-${e.t}`, i]));
  const out = t.dijkstra.slice(1).map((b, i) => {
    const a = t.dijkstra[i], ei = byPair.get(`${a}-${b}`), e = edges[ei], f = flows[String(t.steps[i])];
    const pic = f && typeof f === 'object' ? scheme(f) : `<p class="small muted">No arrows: ${esc(f || 'not computed')}</p>`;
    return `<div class="step"><p class="small" style="margin:0 0 4px"><b>Step ${i + 1}</b> <span class="mono">${esc(nodes[a].id)} → ${esc(nodes[b].id)}</span> · barrier ${e.mu.toFixed(1)} ± ${e.sigma.toFixed(1)} · heat ${e.dH.toFixed(1)}${e.flags && e.flags.length ? ` · <span class="n">${esc(e.flags.join('; '))}</span>` : ''}</p>${pic}</div>`;
  });
  $('ex-steps').innerHTML = out.join('');
}

function wirePanZoom() {
  const svg = $('ex-svg'), tip = $('ex-tip');
  let drag = null;
  const toView = (ev) => { const b = svg.getBoundingClientRect(); return [(ev.clientX - b.left) * (1000 / b.width), (ev.clientY - b.top) * (1000 / b.height)]; };
  svg.addEventListener('wheel', (e) => {
    if (!(e.ctrlKey || e.metaKey)) return; // a plain scroll still moves the page
    e.preventDefault();
    const [px, py] = toView(e), v = S.view, k2 = Math.max(0.6, Math.min(8, v.k * Math.exp(-e.deltaY * 0.0015)));
    const cx = px - 500, cy = py - 500;
    S.view = { k: k2, x: cx - (cx - v.x) * (k2 / v.k), y: cy - (cy - v.y) * (k2 / v.k) };
    draw();
  }, { passive: false });
  svg.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, v: { ...S.view } }; });
  window.addEventListener('pointerup', () => { drag = null; });
  svg.addEventListener('pointermove', (e) => {
    if (drag) { const b = svg.getBoundingClientRect(), s = 1000 / b.width; S.view = { ...drag.v, x: drag.v.x + (e.clientX - drag.x) * s, y: drag.v.y + (e.clientY - drag.y) * s }; draw(); return; }
    const c = e.target.closest && e.target.closest('circle[data-i]');
    if (c) { const n = S.net.nodes[+c.dataset.i], b = svg.getBoundingClientRect(); tip.hidden = false; tip.style.left = `${e.clientX - b.left}px`; tip.style.top = `${e.clientY - b.top}px`; tip.textContent = `${n.id} · best ${n.cost == null ? '–' : n.cost.toFixed(1)} · ${S.hop[+c.dataset.i]} step(s)`; } else tip.hidden = true;
  });
  svg.addEventListener('dblclick', () => { S.view = { k: 1, x: 0, y: 0 }; draw(); });
}

// ---------- results cards (small hand-drawn SVG charts) ----------
function bars(items, { max, fmt = (x) => x.toFixed(1), unit = '', color = '#007273' }) {
  const W = 460, rowH = 26, L = 170, H = items.length * rowH + 10;
  const m = max || Math.max(...items.map((d) => d.v)) * 1.1;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img">${items.map((d, i) => {
    const w = ((W - L - 60) * d.v) / m, y = 5 + i * rowH;
    return `<text x="${L - 8}" y="${y + 16}" text-anchor="end" font-size="12" fill="#243838">${esc(d.k)}</text><rect x="${L}" y="${y + 4}" width="${Math.max(1, w).toFixed(1)}" height="16" rx="3" fill="${d.c || color}"/><text x="${L + w + 6}" y="${y + 16}" font-size="12" fill="#243838">${fmt(d.v)}${unit}</text>`;
  }).join('')}</svg>`;
}
function lines(series, { xlab, ylab }) {
  const W = 460, H = 230, L = 46, B = 30, T = 10, R = 12;
  const xs = series.flatMap((s) => s.pts.map((p) => p[0])), ys = series.flatMap((s) => s.pts.map((p) => p[1]));
  const x1 = Math.max(...xs), y1 = Math.max(...ys) * 1.08 || 1;
  const X = (x) => L + ((W - L - R) * x) / x1, Y = (y) => H - B - ((H - B - T) * y) / y1;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img"><line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" stroke="#5C7070"/><line x1="${L}" y1="${T}" x2="${L}" y2="${H - B}" stroke="#5C7070"/>`;
  s += `<text x="${(L + W) / 2}" y="${H - 4}" text-anchor="middle" font-size="11" fill="#4D5F5F">${esc(xlab)}</text><text x="12" y="${(H - B) / 2}" font-size="11" fill="#4D5F5F" transform="rotate(-90 12 ${(H - B) / 2})" text-anchor="middle">${esc(ylab)}</text>`;
  [0, 0.5, 1].forEach((f) => { s += `<text x="${L - 4}" y="${Y(y1 * f) + 4}" font-size="10" text-anchor="end" fill="#5C7070">${Math.round(y1 * f)}</text><text x="${X(x1 * f)}" y="${H - B + 14}" font-size="10" text-anchor="middle" fill="#5C7070">${Math.round(x1 * f)}</text>`; });
  series.forEach((sr) => { s += `<polyline fill="none" stroke="${sr.c}" stroke-width="${sr.w || 2}"${sr.dash ? ` stroke-dasharray="${sr.dash}"` : ''} points="${sr.pts.map((p) => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')}"/>`; });
  s += series.map((sr, i) => `<rect x="${L + 10}" y="${T + 4 + i * 16}" width="12" height="3" fill="${sr.c}"/><text x="${L + 28}" y="${T + 9 + i * 16}" font-size="11" fill="#243838">${esc(sr.k)}</text>`).join('');
  return s + '</svg>';
}
function results() {
  const s = S.sum, cal = s.calibration, rk = s.ranking, g = s.goal.summary, cs = s.continual_summary, ds = s.discovery_summary;
  const card = (title, body) => { // the picture first, the long words behind a tap
    const m = body.match(/^<p class="small">([\s\S]*?)<\/p>/);
    return `<div class="ex-card" style="margin:0"><h3>${title}</h3>${m ? body.slice(m[0].length) + `<details class="more-on" style="margin-top:12px"><summary>The numbers</summary><p>${m[1]}</p></details>` : body}</div>`;
  };
  const q = cal.mae_by_sigma_quintile;
  const c1 = card('The less sure it is, the more it misses', `<p class="small">On ${cal.n.toLocaleString()} held-out Grambow steps the model is off by ${cal.mae.toFixed(1)} kcal/mol on average. The ensemble spread is a median ${cal.sigma_median.toFixed(1)} kcal/mol, so the real error is about <b>${cal.sigma_scale_to_median_error.toFixed(1)}× the spread</b>. But the spread does rank the errors: the steps with the largest σ are off by ${(q[4] / q[0]).toFixed(1)}× as much as those with the smallest (Spearman ${cal.spearman_sigma_vs_error.toFixed(2)}).</p>` +
    bars(q.map((v, i) => ({ k: ['Most sure', 'Sure', 'In between', 'Less sure', 'Least sure'][i], v })), { unit: ' kcal/mol' }));
  const pk = rk.summary;
  const c2 = card('Picking which step to run first', `<p class="small">For ${rk.groups} held-out reactants (${rk.steps} steps) this ranked each reactant's steps and checked the DFT barrier of the step picked first. Median Spearman within a reactant: ${rk.median_rho.toFixed(2)}. Picking by μ + σ lands within 5 kcal/mol of the true best ${Math.round(100 * pk.mu_plus_sigma.within_5)}% of the time, by μ ${Math.round(100 * pk.mu.within_5)}%, by the optimistic μ − σ ${Math.round(100 * pk.mu_minus_sigma.within_5)}%, at random ${Math.round(100 * pk.random.within_5)}%.</p>` +
    bars([{ k: 'Hope for the best', v: pk.mu_minus_sigma.mean_regret, c: '#B33A1A' }, { k: 'Take the average', v: pk.mu.mean_regret }, { k: 'Play it safe', v: pk.mu_plus_sigma.mean_regret, c: '#1B7A43' }, { k: 'Pick at random', v: pk.random.mean_regret, c: '#5C7070' }], { unit: ' kcal/mol' }) +
    '<p class="small muted">How much harder the picked step was than the best one. Shorter is better.</p>');
  const order = ['full_graph', 'lazy_best_first', 'prior_best_first', 'beam5', 'mcts'];
  const nm = { full_graph: 'Check everything', lazy_best_first: 'Best first', prior_best_first: 'Best first, with a hunch', beam5: 'Keep the best 5', mcts: 'Monte Carlo tree' };
  const c3 = card('Looks needed for each path found', `<p class="small">Four starts, eight targets each (32 tasks), three steps at most. Lazy best-first is exact and needs ${Math.round(g.lazy_best_first.calls_per_success).toLocaleString()} calls per path against ${Math.round(g.full_graph.calls_per_success).toLocaleString()} for scoring the whole network. Ordering unscored steps with a prior learned during the search cuts that to ${Math.round(g.prior_best_first.calls_per_success).toLocaleString()} at a mean regret of ${g.prior_best_first.mean_regret.toFixed(1)} kcal/mol. Beam is cheapest but finds ${g.beam5.success}/${g.beam5.tasks}; MCTS with an 800-call budget finds ${g.mcts.success}/${g.mcts.tasks}.</p>` +
    bars(order.map((k) => ({ k: nm[k], v: g[k].calls_per_success, c: k === 'prior_best_first' ? '#1B7A43' : undefined })), { fmt: (x) => Math.round(x).toLocaleString(), unit: '' }) +
    `<div class="ex-tw"><table class="ex" style="margin-top:6px"><thead><tr><th>Search</th><th>Found</th><th>Missed by</th><th>Exact</th></tr></thead><tbody>${order.map((k) => `<tr><td>${nm[k]}</td><td>${g[k].success}/${g[k].tasks}</td><td>${g[k].mean_regret == null ? '–' : g[k].mean_regret.toFixed(1)}</td><td>${g[k].optimal_share == null ? '–' : Math.round(100 * g[k].optimal_share) + '%'}</td></tr>`).join('')}</tbody></table></div>`);
  const cc = s.continual;
  const cum = (rows) => { let t = 0; return rows.map((r, i) => [i + 1, (t += r.calls)]); };
  const c4 = card('Learning as it goes helps a little', `<p class="small">The prior starts empty and learns from every step the search scores. Carrying it from one task to the next (continual) vs. starting fresh each task, over the same ${cc.carried.length} tasks: ${Math.round(cs.carried.calls_mean).toLocaleString()} vs ${Math.round(cs.reset.calls_mean).toLocaleString()} calls per task, regret ${cs.carried.mean_regret.toFixed(1)} vs ${cs.reset.mean_regret.toFixed(1)} kcal/mol. A small gain: each task already scores over a thousand steps, which is plenty for a 256-feature linear prior to learn from.</p>` +
    lines([{ k: 'carried across tasks', c: '#1B7A43', pts: cum(cc.carried) }, { k: 'reset each task', c: '#5C7070', pts: cum(cc.reset) }], { xlab: 'task', ylab: 'looks so far' }));
  const d0 = Object.keys(s.discovery)[3] || Object.keys(s.discovery)[0], dd = s.discovery[d0];
  const c5 = card('Finding new molecules with no target', `<p class="small">No target: count distinct species reached with every step under ${s.discovery_settings.ceiling} kcal/mol and lower in enthalpy than the start, for ${s.discovery_settings.budget} calls. Averaged over four starts, cheapest-first finds ${ds.lazy_best_first.mean_found.toFixed(1)}, breadth-first with a cutoff (what a depth-N property filter does) ${ds.bfs_cutoff.mean_found.toFixed(1)}, and cheapest-first with a count-based novelty bonus ${ds.novelty.mean_found.toFixed(1)}. The novelty bonus did not help here. (Chart: one start; where the blue dashed line sits on the orange one, the two found the same species.)</p>` +
    lines([{ k: 'breadth-first + cutoff', c: '#5C7070', pts: dd.bfs_cutoff.curve }, { k: 'novelty bonus', c: '#E08A1E', w: 3.5, pts: dd.novelty.curve }, { k: 'cheapest-first', c: '#007273', dash: '6 4', pts: dd.lazy_best_first.curve }], { xlab: `looks (from ${d0})`, ylab: 'molecules found' }));
  $('ex-res').innerHTML = c1 + c2 + c3 + c4 + c5;
}
