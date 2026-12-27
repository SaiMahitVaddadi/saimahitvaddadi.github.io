// The first screen: one reaction (or molecule) on a stage, four ways to look at it, and a box to bring your own.
import { drawSide, arrowGeometry, sourceAtoms, loadOctet, octetReady, COLOURS, setDrawStyle, esc } from './mech-render.js?v=f17375fc';
import { arrowsScene, changesScene, centerScene, pair, playScene, playPhase, playArrows, stopArrows, changeItems, forExport, still } from './scene.js?v=f17375fc';
import { inferFlow, readSide, splitReaction } from './arrows.js?v=f17375fc';
import { autoMap, isMapped, balanceMessage, counts } from './automap.js?v=f17375fc';
import { FORMATS, detect, selfiesToSmiles, parseXYZ, molblockAtoms, is3D, viewer3d } from './formats.js?v=f17375fc';
import { loadJSON, loadRDKit, rdkitStarted, apiBase, apiReady, post } from './chem.js?v=f17375fc';

const $ = (id) => document.getElementById(id);
const strip = (s) => String(s || '').replace(/:\d+\]/g, ']');

// Arrow sets compared by hand with the textbook mechanism (30 Nov 2026). Everything else is labelled as worked out.
const RING = new Set(['diels_alder_butadiene_ethylene', 'claisen_allyl_vinyl_ether', 'retro_da_cyclohexene', 'cope_15_hexadiene', 'ene_reaction_propene_formaldehyde']);
const CHECKED = new Set([...RING, 'sn2_bromoethane_hydroxide', 'oh_h_abstraction_propane', 'ro2_15_h_shift_propylperoxy', 'bscission_npropyl', 'oh_addition_ethylene', 'ch3_recombination_o2']);
const TOOLS = { implicit_h: 'Without its hydrogens', rxnmapper: 'RXNMapper', rxnmapper_v2: 'RXNMapper v2', localmapper: 'LocalMapper', chython_rxnmap: 'chython', slapmapper: 'SLAPMapper', synkit_aamapper: 'SynKit', aamutils: 'AAMUtils' };
const NAMES = {
  sn2_bromoethane_hydroxide: 'Hydroxide swaps out bromide (SN2)', diels_alder_butadiene_ethylene: 'Diels–Alder: butadiene and ethylene', oh_h_abstraction_propane: 'OH radical takes H from propane',
  ro2_15_h_shift_propylperoxy: 'n-Propylperoxy 1,5 H-shift', claisen_allyl_vinyl_ether: 'Claisen rearrangement', benzene_nitration: 'Nitration of benzene', aspirin_acetylation: 'Aspirin from salicylic acid',
  aldol_addition_acetaldehyde: 'Aldol addition of two acetaldehydes', bscission_npropyl: 'n-Propyl radical β-scission', ro2_concerted_ho2_ethyl: 'Ethylperoxy loses HO₂', hat_ho2_methane: 'HO₂ takes H from methane',
  oh_addition_ethylene: 'OH adds to ethylene', ch3_recombination_o2: 'Methyl radical meets O₂', retro_da_cyclohexene: 'Retro-Diels–Alder of cyclohexene', cope_15_hexadiene: 'Cope rearrangement of 1,5-hexadiene', ene_reaction_propene_formaldehyde: 'Ene reaction: propene and formaldehyde',
};
const FIRST = [['sn2_bromoethane_hydroxide', 'SN2'], ['diels_alder_butadiene_ethylene', 'Diels–Alder'], ['oh_h_abstraction_propane', 'Radical'], ['claisen_allyl_vinyl_ether', 'Claisen'], ['aspirin_acetylation', 'Aspirin'], ['benzene_nitration', 'Nitration']];
const SETS = [['curated', 'Named reactions'], ['radical', 'Radicals and rings'], ['rgd1', 'RGD1 steps'], ['hstudy', 'Hidden hydrogens'], ['mol', 'Molecules']];

let ROWS = [], GAL = null, ABBREV = null;
let cur = null, view = 'arrows', source = 'gold', maps = false, electrons = false, style = 'acs1996', shot = '', tab = 'maps', k = 1, rest = 'whole', set = 'curated';
const play = { t: 0, on: false, raf: 0, last: 0 };
const RDOPTS = {
  acs1996: { bondLineWidth: 1.2, baseFontSize: 0.6, additionalAtomLabelPadding: 0.1, fixedBondLength: 22 },
  acs1996_bw: { bondLineWidth: 1.2, baseFontSize: 0.6, additionalAtomLabelPadding: 0.1, fixedBondLength: 22, atomColourPalette: { 0: [0, 0, 0], 7: [0, 0, 0], 8: [0, 0, 0], 16: [0, 0, 0], 9: [0, 0, 0], 17: [0, 0, 0] } },
};

// ------------------------------------------------------------ start
async function boot() {
  busy('Setting up');
  try {
    const [first] = await Promise.all([loadJSON('data/first.json').catch(() => null), loadOctet()]);
    const asked = readHash();
    if (first && !asked) show(asRow(first));
    [ROWS, GAL] = await Promise.all([loadJSON('data/mechanisms.json'), loadJSON('data/gallery.json').catch(() => null)]);
    $('all-n').textContent = ROWS.length + (GAL ? GAL.molecules.length : 0);
    $('all').disabled = false;
    if (asked) await openAsked(asked);
    else if (!cur) show(rowOf(FIRST[0][0]) || asRow(ROWS[0]));
    else if (cur.id === (first || {}).id) { cur = rowOf(cur.id) || cur; closer(); }
  } catch (e) {
    if (!cur) stageSay('That didn’t load.', 'Check your connection, then try again.', () => boot());
    console.error(e);
  }
}
const asRow = (r) => ({ ...r, kind: 'rxn', title: NAMES[r.id] || r.name, smiles: r.gold, art: GAL && GAL.reactions.find((g) => g.mech_id === r.id) });
const rowOf = (id) => { const r = ROWS.find((x) => x.id === id); return r ? asRow(r) : null; };
const molRow = (m) => ({ id: 'mol:' + m.name, kind: 'mol', title: m.name, smiles: m.smiles, info: m.info, art: m });

// #r=<example> and #rxn=<SMILES> open that reaction; the networks page links here this way
function readHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  return h.get('r') ? { id: h.get('r') } : h.get('rxn') ? { smi: h.get('rxn'), name: h.get('name') } : null;
}
async function openAsked(a) {
  const known = a.id ? rowOf(a.id) || (GAL && a.id.startsWith('mol:') && GAL.molecules.filter((m) => 'mol:' + m.name === a.id).map(molRow)[0]) : ROWS.filter((r) => strip(r.gold) === strip(a.smi)).map(asRow)[0];
  if (known) { show(known); return; }
  if (a.smi) { $('smi').value = a.smi; grow(); await bring(a.smi, 'auto', null, a.name); if (cur) return; }
  show(rowOf(FIRST[0][0]));
}
window.addEventListener('hashchange', () => { const a = readHash(); if (a && !(cur && a.id === cur.id)) openAsked(a); });

// ------------------------------------------------------------ the stage
const canvas = () => $('canvas');
function busy(text) { canvas().innerHTML = `<div class="loading" role="status"><svg viewBox="0 0 28 28" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path class="hk" pathLength="1" d="M8 8v7a6.5 6.5 0 0 0 13 0V8l-5 5"/></svg>${esc(text)}…</div>`; }
function stageSay(title, text, retry) {
  shot = ''; canvas().innerHTML = `<div class="say"><b>${esc(title)}</b>${esc(text)}${retry ? '<p style="margin:14px 0 0"><button type="button" class="btn" id="retry">Try again</button></p>' : ''}</div>`;
  if (retry) $('retry').onclick = retry;
}
function say(text, bad) { const m = $('msg'); m.className = 'status' + (bad ? ' err' : ''); m.textContent = text || ''; }

function show(c, { keepMessage = false } = {}) {
  if (!c) return;
  cur = c; source = 'gold'; play.t = 0; k = 1; rest = 'whole';
  if (!keepMessage) say('');
  if (c.kind === 'rxn' && c.id !== 'yours' && !document.activeElement?.matches('#smi')) { $('smi').value = strip(c.smiles); grow(); }
  if (c.kind === 'mol' && c.art) { $('smi').value = c.smiles; grow(); }
  const flow = flowNow(), can = flow && typeof flow !== 'string';
  if (c.kind !== 'rxn' || !can) view = 'plain'; else if (view === 'plain' && !c.plainFirst) view = 'arrows';
  if (c.id !== 'yours') { try { history.replaceState(null, '', location.pathname + location.search + (c.id === FIRST[0][0] ? '' : '#r=' + encodeURIComponent(c.id))); } catch { /* a local file has no history to write to */ } }
  $('chips').querySelectorAll('[data-r]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.r === c.id));
  draw(true); closer();
}
const flowNow = () => (!cur || cur.kind !== 'rxn' ? null : source !== 'gold' && cur.tools && cur.tools[source] ? cur.tools[source].flow : cur.flow);
const smilesNow = () => (source !== 'gold' && cur.tools && cur.tools[source] ? cur.tools[source].smiles : cur.smiles);

function draw(fresh) {
  cancelAnimationFrame(play.raf); play.on = false; stopArrows();
  const f = flowNow(), can = f && typeof f !== 'string', isRxn = cur.kind === 'rxn';
  $('view').querySelectorAll('button').forEach((b) => { b.setAttribute('aria-pressed', b.dataset.view === view); b.disabled = !can && b.dataset.view !== 'plain'; });
  $('view').hidden = !isRxn;
  $('replay').hidden = !(view === 'arrows' && can) || still;
  $('scrub').hidden = view !== 'play';
  $('title').textContent = cur.title;
  tag(f, can);
  const o = { maps, electrons, width: canvas().clientWidth || 900, label: spoken(f, can) };
  if (view === 'plain' || !can) plain(f);
  else if (view === 'play') { if (fresh) play.t = 0; playFrame(); if (fresh && !still) start(); }
  else {
    shot = view === 'changes' ? changesScene(f, o) : arrowsScene(f, o);
    canvas().innerHTML = shot;
    if (fresh) { canvas().classList.remove('is-in'); void canvas().offsetWidth; canvas().classList.add('is-in'); }
    if (view === 'arrows' && fresh) playArrows(canvas().querySelector('svg'));
  }
  foot(f, can);
}
function spoken(f, can) {
  if (!can) return cur.title;
  return `${cur.title}. ${changeItems(f, false).filter((c) => c.main).map((c) => c.text).join(', ')}. ${f.arrows.length} arrow${f.arrows.length === 1 ? '' : 's'}.`;
}
function tag(f, can) {
  const t = $('tag');
  t.hidden = cur.kind !== 'rxn';
  const wrong = source !== 'gold' && cur.tools[source] && !cur.tools[source].same, ok = source === 'gold' && CHECKED.has(cur.id);
  t.className = 'tag' + (ok ? ' is-ok' : '');
  t.textContent = !can ? 'No arrows' : wrong ? 'Wrong atom map' : ok ? 'Arrows checked by hand' : 'Arrows worked out';
}
function foot(f, can) {
  const list = $('changes');
  list.innerHTML = can && view !== 'plain' ? changeItems(f, maps).filter((c) => c.main).map((c) => `<li><i style="background:${c.col}"></i>${c.text}</li>`).join('') : '';
  list.hidden = !list.innerHTML;
  const I = cur.kind === 'mol' && cur.info;
  $('info').hidden = !I; if (I) $('info').innerHTML = infoRows(I);
  $('trust').hidden = !(can && view !== 'plain');
}
function infoRows(i) {
  const n = (v, d) => (v == null || v === '' ? null : (+v).toFixed(d));
  return [['Formula', i.formula], ['Weight', n(i.molecular_weight ?? i.amw, 2)], ['Heavy atoms', i.num_heavy_atoms ?? i.NumHeavyAtoms], ['Rings', i.num_rings ?? i.NumRings], ['Rotatable bonds', i.num_rotatable_bonds ?? i.NumRotatableBonds], ['logP', n(i.logp ?? i.CrippenClogP, 2)], ['TPSA', n(i.tpsa ?? i.TPSA, 1)]]
    .filter(([, v]) => v != null && v !== '').map(([a, v]) => `<div><b>${a}</b>${esc(v)}</div>`).join('');
}

// ---------- plain drawing: the stored one for an example, RDKit in the browser for the rest
let plainRun = 0;
async function plain(f) {
  const mine = ++plainRun, c = cur;
  const put = (svg) => { shot = svg; canvas().innerHTML = svg.replace(/<rect[^>]*(?:fill:#FFFFFF|fill="#fff")[^>]*>(?:\s*<\/rect>)?/i, ''); };
  if (c.art && !maps) { put(c.art.svg[style]); whyNot(f); return; }
  if (!rdkitStarted()) busy('Loading the chemistry engine, about 7 MB, once');
  try {
    const RD = await loadRDKit(); if (mine !== plainRun || c !== cur) return;
    const opt = { ...(RDOPTS[style] || {}), ...(style === 'chemdraw_classic' ? { bondLineWidth: 2, baseFontSize: 0.7 } : style === 'wireframe' ? { bondLineWidth: 0.8, baseFontSize: 0.5 } : style === 'presentation' ? { bondLineWidth: 3, baseFontSize: 0.9 } : {}) };
    put(rdDraw(RD, c, opt)); whyNot(f);
  } catch (e) { if (mine === plainRun && c === cur) stageSay('That can’t be drawn here.', plainError(e), /load RDKit|initRDKitModule|wasm/i.test(String(e)) ? () => draw(true) : null); }
}
function rdDraw(RD, c, opt) {
  const text = maps ? c.smiles : strip(c.smiles);
  if (c.kind === 'rxn' || c.kind === 'template') {
    const r = RD.get_rxn((c.kind === 'template' ? c.smiles : text).replace('<=>', '>>')); if (!r) throw new Error('RDKit could not read that reaction.');
    const s = r.get_svg_with_highlights(JSON.stringify({ ...opt, width: 900, height: 280 })); r.delete(); return s;
  }
  if (c.kind === 'query') { const q = RD.get_qmol(c.smiles); if (!q) throw new Error('RDKit could not read that SMARTS.'); const s = q.get_svg_with_highlights(JSON.stringify({ ...opt, width: 460, height: 340 })); q.delete(); return s; }
  const m = RD.get_mol(c.block || text); if (!m || !m.is_valid()) throw new Error('RDKit could not read that molecule. Check brackets, ring closures and charges.');
  if (c.block && m.has_coords() === 3) { try { m.set_new_coords(); } catch { /* keep the given ones */ } }
  try { m.remove_hs_in_place(); } catch { /* fine */ }
  const s = m.get_svg_with_highlights(JSON.stringify({ ...opt, width: 460, height: 340 })); m.delete(); return s;
}
const plainError = (e) => (/load RDKit|initRDKitModule|WebAssembly|wasm/i.test(String((e && e.message) || e)) ? 'The chemistry engine didn’t load, so only the examples can be drawn. Check your connection and try again.' : String((e && e.message) || e));
function whyNot(f) {
  if (typeof f !== 'string') return;
  say(/HydrogenBalance/.test(f) ? 'No arrows for this one: the two sides don’t carry the same hydrogens, so a species is missing.' : /not fully atom-mapped|Unmapped/.test(f) ? 'No arrows for this one: some atoms have no map number.' : f, true);
}

// ---------- play-through
function playFrame() {
  const f = flowNow(); shot = playScene(f, play.t, { maps, label: spoken(f, true), width: canvas().clientWidth });
  canvas().classList.remove('is-in'); canvas().innerHTML = shot; // no entrance: this runs on every frame
  $('t').value = Math.round(play.t * 200); $('phase').textContent = playPhase(f, play.t);
  $('go').setAttribute('aria-label', play.on ? 'Pause' : 'Play'); $('go').classList.toggle('is-on', play.on);
}
function start() {
  if (play.t >= 1) play.t = 0;
  play.on = true; play.last = 0;
  const step = (now) => {
    if (!play.on) return;
    if (play.last) play.t = Math.min(1, play.t + (now - play.last) / 4200);
    play.last = now; if (play.t >= 1) play.on = false;
    playFrame(); if (play.on) play.raf = requestAnimationFrame(step);
  };
  play.raf = requestAnimationFrame(step); playFrame();
}

// ------------------------------------------------------------ look closer: maps, center, formats, notes
const TABS = [['maps', 'Try another atom map'], ['center', 'Reaction center'], ['formats', 'Copy it out'], ['notes', 'How sure is this?']];
function closer() {
  const f = flowNow(), can = f && typeof f !== 'string';
  $('closer').hidden = !(cur.kind === 'rxn' && can);
  if ($('closer').hidden) return;
  const has = { maps: Object.keys(cur.tools || {}).length > 0, center: true, formats: true, notes: true };
  if (!has[tab]) tab = 'center';
  $('tabs').innerHTML = TABS.filter(([id]) => has[id]).map(([id, n]) => `<button type="button" role="tab" id="tab-${id}" aria-controls="tab-body" aria-selected="${id === tab}" tabindex="${id === tab ? 0 : -1}" data-tab="${id}">${n}</button>`).join('');
  $('tab-body').setAttribute('aria-labelledby', 'tab-' + tab);
  ({ maps: tabMaps, center: tabCenter, formats: tabFormats, notes: tabNotes })[tab](f);
}
function tabMaps() {
  const tools = Object.entries(cur.tools), ok = tools.filter(([, v]) => v.same).length, h = cur.set === 'hstudy';
  $('tab-body').innerHTML = `<p>${h ? 'The arrows depend on writing every hydrogen. See what happens when they are left out.' : `An atom map says which atom became which. We asked ${tools.length} programs for theirs, and <b>${ok} of ${tools.length}</b> got this one right. Pick one and watch the arrows change.`}</p>
    <div class="maps" role="group" aria-label="Atom map"><button type="button" data-src="gold" aria-pressed="${source === 'gold'}">${h ? 'As published' : 'The right map'}</button>${tools.map(([t, v]) => `<button type="button" data-src="${t}" aria-pressed="${source === t}">${TOOLS[t] || esc(t)} <span class="pill ${v.same ? 'ok' : 'bad'}">${v.same ? 'right' : 'wrong'}</span></button>`).join('')}</div>`;
}
function abbrevSide(side) { // stored abbreviation -> renderer side: unique keys, map numbers kept for display, R labels
  const key = (a) => (a.map > 0 ? a.map : 100000 + a.i), by = new Map(side.atoms.map((a) => [a.i, key(a)]));
  return { atoms: side.atoms.map((a) => ({ map: key(a), mapNum: a.map, el: a.el === '*' ? 'C' : a.el, label: a.label, x: a.x, y: a.y, charge: a.charge, radical: a.radical, role: a.role })), bonds: side.bonds.filter((b) => by.has(b.a) && by.has(b.b)).map((b) => ({ a: by.get(b.a), b: by.get(b.b), order: b.order })) };
}
async function tabCenter(f) {
  const c = cur; if (!ABBREV) ABBREV = await loadJSON('data/abbrev.json').catch(() => ({}));
  if (c !== cur || tab !== 'center') return;
  const ab = source === 'gold' ? ABBREV[cur.id] : null; if (rest === 'r' && !ab) rest = 'whole';
  const ks = rest === 'r' ? ab.map((_, i) => i) : [0, 1, 2, 3]; if (!ks.includes(k)) k = ks[ks.length - 1];
  const width = $('tab-body').clientWidth - 44; let svg;
  if (rest === 'r') {
    const R = abbrevSide(ab[k].reactants), P = abbrevSide(ab[k].products), halo = (s) => new Map(s.atoms.filter((a) => a.role).map((a) => [a.map, a.role === 'centre' ? COLOURS.centre : COLOURS.shell]));
    svg = pair(R, P, { maps, halo: halo(R) }, { maps, halo: halo(P) }, { tight: true, width, label: 'Reaction center, with the rest folded into R groups' });
  } else svg = centerScene(f, k, { maps, width, label: `Reaction center and atoms up to ${k} bonds away` });
  $('tab-body').innerHTML = `<div class="row" style="justify-content:space-between"><div class="row"><span class="lbl">Bonds out</span><div class="seg" role="group" aria-label="How many bonds out from the center">${ks.map((n) => `<button type="button" data-k="${n}" aria-pressed="${n === k}">${n}</button>`).join('')}</div></div>${ab ? `<label class="check"><input type="checkbox" data-rest ${rest === 'r' ? 'checked' : ''}> Fold the rest into R groups</label>` : ''}</div>${svg}
    <p class="small muted" style="margin:12px 0 0"><span class="sw" style="background:${COLOURS.centre}"></span>changes <span class="sw" style="background:${COLOURS.shell};margin-left:12px"></span>one bond away${rest === 'whole' ? ` <span class="sw" style="background:${COLOURS.shell2};margin-left:12px"></span>further out` : ' <span style="margin-left:12px">The same R is the same atoms on both sides.</span>'}</p>`;
}
function tabFormats() {
  const f = (source === 'gold' && cur.formats) || {}, box = (n, t, note) => (t ? `<h4>${n}</h4><div class="mono-wrap">${esc(t)}</div>${note ? `<p class="small muted" style="margin:-6px 0 10px">${note}</p>` : ''}` : '');
  const sm = (t, n) => (t && t.smirks ? box(n, t.smirks, t.reproduces_products ? 'Applied to the reactants, it gives the products.' : 'Applied to the reactants, it does not give the products. Radicals and some hydrogen moves can’t be written this way.') : '');
  $('tab-body').innerHTML = box('Mapped SMILES', smilesNow()) + (typeof f.rinchi === 'string' ? box('RInChI-style', f.rinchi, 'Built from standard InChIs. It carries no atom map.') : '') + sm(f.smirks0, 'SMIRKS, center only') + sm(f.smirks1, 'SMIRKS, center and one bond');
}
function tabNotes(f) {
  const n = [...(f.notes || [])], ok = source === 'gold' && CHECKED.has(cur.id);
  if (source !== 'gold' && cur.tools[source] && !cur.tools[source].same) n.unshift(`${TOOLS[source] || source}’s atom map is wrong here, so these arrows describe a different reaction. It still looks plausible.`);
  n.push(ok ? 'These arrows were compared with the textbook mechanism.' : 'These arrows come from the net change in the atom map. Nobody has checked them, and a reaction with several steps is drawn as one.');
  n.push(f.mode === 'radical' ? 'Half-headed arrows move one electron each.' : RING.has(cur.id) ? 'Each arrow moves a pair of electrons around one ring.' : 'Each arrow moves a pair of electrons.');
  if (cur.note) n.push(cur.note);
  $('tab-body').innerHTML = `<ul class="tight">${n.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><p style="margin:14px 0 0"><a href="benchmark.html">How often are atom maps right?</a></p>`;
}

// ------------------------------------------------------------ your own reaction or molecule
const LABEL = Object.fromEntries(FORMATS);
const RXN = ['reaction_smiles', 'rxnfile'];
function rxnfileSmiles(RD, text) { // each $MOL block through RDKit, joined back into reactants>>products
  const L = text.split(/\r?\n/), at = L.findIndex((x) => x.startsWith('$MOL')), counts = at > 0 ? L.slice(0, at).reverse().find((x) => /^\s*\d+\s+\d+/.test(x)) : null;
  if (!counts) return null;
  const [nr, np] = counts.trim().split(/\s+/).map(Number), blocks = L.slice(at).join('\n').split(/^\$MOL.*\n/m).slice(1);
  if (blocks.length < nr + np) return null;
  const smi = blocks.map((b) => { const m = RD.get_mol(b, JSON.stringify({ removeHs: false })); if (!m || !m.is_valid()) throw new Error('One of the structures in that RXN file could not be read.'); const s = m.get_smiles(); m.delete(); return s; });
  return smi.slice(0, nr).join('.') + '>>' + smi.slice(nr, nr + np).join('.');
}
async function bring(text, want, filename, name) {
  text = text.trim(); if (!text) { say('Paste a reaction first, or pick an example.', true); $('smi').focus(); return; }
  await apiReady;
  const base = apiBase(); let fmt = want && want !== 'auto' ? want : detect(text, filename); const notes = [];
  $('v3d').hidden = true; $('v3d').innerHTML = ''; say(''); $('stage').setAttribute('aria-busy', 'true');
  busy(rdkitStarted() ? 'Working it out' : 'Loading the chemistry engine, about 7 MB, once');
  if (matchMedia('(max-width:620px)').matches) $('stage').scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
  try {
    // a 3D view needs only the coordinates, so draw it first
    try { const g = fmt === 'xyz' ? parseXYZ(text) : fmt === 'molfile' ? molblockAtoms(text) : null; if (g && is3D(g.atoms)) { $('v3d').hidden = false; viewer3d($('v3d'), g, { label: 'Your structure in 3D' }); } } catch (e) { notes.push('No 3D view: ' + e.message); }
    let smiles = null, block = null;
    if (['inchi', 'pdb', 'mol2', 'xyz', 'rinchi', 'reactseq'].includes(fmt)) {
      if (base === null) {
        if (fmt === 'xyz' && !$('v3d').hidden) { cur = null; stageSay('Here it is in 3D, just below.', 'An XYZ file lists atoms without bonds, so there is no flat drawing of it here.'); headline('Your structure'); return; }
        throw new Error(`${LABEL[fmt]} can’t be read in the browser yet. Save it as SMILES, a molfile or an RXN file and paste that.`);
      }
      const d = await post('/api/molecule/convert', { text, format: fmt, filename });
      notes.push(...(d.notes || []));
      if (d.coords3d && $('v3d').hidden) { $('v3d').hidden = false; viewer3d($('v3d'), { atoms: d.coords3d, bonds: d.bonds3d || [] }, { label: 'Your structure in 3D' }); }
      if (d.kind === 'reaction') { fmt = 'reaction_smiles'; text = d.smiles; } else { block = d.molblock || null; smiles = d.smiles; fmt = 'smiles'; text = d.smiles; }
    }
    if (fmt === 'selfies') { const d = selfiesToSmiles(text); text = d.smiles; fmt = 'smiles'; notes.push('Read as SELFIES' + (d.stereoDropped ? ', without its stereo marks.' : '.')); }
    const RD = await loadRDKit();
    if (fmt === 'rxnfile') { const s = rxnfileSmiles(RD, text); if (!s) throw new Error('That RXN file could not be read.'); text = s; }
    if (RXN.includes(fmt)) { await bringReaction(RD, text.split(/\s+/)[0], name, notes); return; }
    if (fmt === 'smirks') { show({ id: 'yours', kind: 'template', title: 'Your reaction template', smiles: text }, { keepMessage: true }); say(['A template has no arrows, because it stands for many reactions.', ...notes].join(' ')); return; }
    if (fmt === 'smarts') { show({ id: 'yours', kind: 'query', title: 'Your search pattern', smiles: text }, { keepMessage: true }); say(['Drawn as a pattern, not as one molecule.', ...notes].join(' ')); return; }
    if (fmt === 'molfile') block = text;
    const m = RD.get_mol(block || text); if (!m || !m.is_valid()) { if (m) m.delete(); throw new Error('That could not be read. Check brackets, ring closures and charges.'); }
    let info = {}; try { info = JSON.parse(m.get_descriptors()); } catch { /* none */ }
    smiles = smiles || m.get_smiles(); m.delete();
    try { info.MolecularFormula = formula(counts(readSide(RD, smiles, 'molecule'))); } catch { /* the rest is still worth showing */ }
    show({ id: 'yours', kind: 'mol', title: 'Your molecule', smiles, block, info: { ...info, formula: info.MolecularFormula } }, { keepMessage: true });
    say(notes.join(' '));
  } catch (e) {
    const was = cur; stageSay('That didn’t work.', plainError(e)); say(plainError(e), true);
    if (!was || was.id === 'yours') headline('Your input');
    cur = null;
  } finally { $('stage').removeAttribute('aria-busy'); }
}
function formula({ c, q }) { // carbon, hydrogen, then the rest by name
  const keys = Object.keys(c).sort((a, b) => (c.C ? (a === 'C' ? -2 : a === 'H' ? -1 : 0) - (b === 'C' ? -2 : b === 'H' ? -1 : 0) : 0) || a.localeCompare(b));
  return keys.map((e) => e + (c[e] > 1 ? c[e] : '')).join('') + (q ? (Math.abs(q) > 1 ? Math.abs(q) : '') + (q > 0 ? '+' : '−') : '');
}
function headline(t) { $('title').textContent = t; $('tag').hidden = $('view').hidden = $('replay').hidden = $('scrub').hidden = $('changes').hidden = $('trust').hidden = $('info').hidden = $('closer').hidden = true; $('chips').querySelectorAll('[data-r]').forEach((b) => b.setAttribute('aria-pressed', false)); }

async function bringReaction(RD, smi, name, notes) {
  const title = name || 'Your reaction', mine = (o) => ({ id: 'yours', kind: 'rxn', title, smiles: smi, tools: {}, ...o });
  const known = ROWS.find((r) => strip(r.gold) === strip(smi)); if (known) { show(asRow(known)); return; }
  await new Promise((r) => setTimeout(r, 20)); // let the stage say it is working before the search starts
  let out, how = [];
  try {
    if (apiBase() !== null) {
      const d = await post('/api/mapping/electron-flow', { reaction: smi }); if (!d.available) throw new Error(d.reason);
      out = mine({ flow: d.flow, smiles: d.mapped_reaction_smiles }); how.push(`Atoms matched by ${d.mapping_source}${d.mapping_confidence ? ` (${d.mapping_confidence})` : ''}.`);
    } else {
      let text = smi.replace('<=>', '>>'); const p = splitReaction(text), off = balanceMessage(readSide(RD, p.reactants, 'reactants'), readSide(RD, p.products, 'products'));
      if (off) throw new Error(off);
      if (isMapped(RD, text)) how.push('Your own atom map was used.');
      else {
        const m = autoMap(RD, text); text = m.smiles;
        how.push('Atoms were matched by changing the fewest bonds, which is a guess.' + (m.ties > 1 ? ` ${m.ties}${m.ties >= 50 ? ' or more' : ''} answers tie, and this is one of them.` : '') + (m.finished ? '' : ' The search ran out of time, so a simpler match may exist.') + ' Add map numbers to be sure.');
      }
      out = mine({ flow: inferFlow(RD, text), smiles: text });
    }
    view = 'arrows';
  } catch (e) { // still draw it, and say what stopped the arrows
    show(mine({ flow: null }), { keepMessage: true }); say(e && e.message ? e.message : String(e), true); return;
  }
  show(out, { keepMessage: true }); say([...how, ...notes].join(' '));
}

// ------------------------------------------------------------ copying and saving
async function copy(text, what) { try { await navigator.clipboard.writeText(text); toast(`${what} copied`); } catch { toast('Copying is blocked here'); } }
let toastT = 0; function toast(t) { const e = $('toast'); e.textContent = t; clearTimeout(toastT); toastT = setTimeout(() => { e.textContent = ''; }, 2600); }
function save(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
const fileName = () => (cur && cur.id !== 'yours' ? cur.id.replace(/[^\w-]+/g, '_') : 'reaction');
async function cdxml() {
  const O = await loadOctet(), f = flowNow(); if (!O || !f || typeof f === 'string') return toast('No arrows to copy');
  // the reactants with their arrows, tied to atoms, lone pairs and bonds, in Octet's own units
  const side = f.reactants, idx = new Map(side.atoms.map((a, i) => [a.map, i])), R = drawSide(side, { electrons, lpAtoms: sourceAtoms(f.arrows) }), mol = JSON.parse(JSON.stringify(R.mol));
  mol.arrows = arrowGeometry(f.arrows, R, side).map((g, i) => {
    const A = f.arrows[i], tie = (e) => (e.bond ? { bond: e.bond.map((m) => idx.get(m)) } : { atom: idx.get(e.atom) });
    return { id: i + 1, kind: g.kind, from: [g.from[0] / R.scale, -g.from[1] / R.scale], to: [g.to[0] / R.scale, -g.to[1] / R.scale], bend: g.sign * O.sweepBend(110), fromOn: tie(A.from), toOn: tie(A.to) };
  });
  copy(O.toCdxml(mol, O.DEFAULT_STYLE), 'ChemDraw XML');
}
const OUT = {
  svg: () => copy(forExport(shot), 'SVG'), file: () => save(fileName() + '.svg', forExport(shot), 'image/svg+xml'), cdxml,
  rxn: () => (cur.formats && typeof cur.formats.rxnfile === 'string' ? save(fileName() + '.rxn', cur.formats.rxnfile, 'chemical/x-mdl-rxnfile') : toast('Only the examples carry an RXN file')),
  smiles: () => copy(smilesNow(), 'SMILES'),
  link: () => copy(location.origin + location.pathname + (cur.id === 'yours' ? '#rxn=' + encodeURIComponent(cur.smiles) : '#r=' + encodeURIComponent(cur.id)), 'Link'),
};

// ------------------------------------------------------------ every example, in a side sheet
function sheet() {
  const q = $('find').value.trim().toLowerCase();
  $('sets').innerHTML = SETS.filter(([id]) => id !== 'mol' || GAL).map(([id, n]) => `<button type="button" class="chip" data-set="${id}" aria-pressed="${!q && id === set}">${n}</button>`).join('');
  const rows = [...ROWS.map((r) => ({ id: r.id, set: r.set, n: NAMES[r.id] || r.name, d: r.domain, e: typeof r.flow === 'string' ? 'no arrows' : `${r.flow.arrows.length} arrows` })), ...(GAL ? GAL.molecules.map((m) => ({ id: 'mol:' + m.name, set: 'mol', n: m.name, d: 'molecule', e: m.info.formula || '' })) : [])]
    .filter((r) => (q ? `${r.n} ${r.d} ${r.id}`.toLowerCase().includes(q) : r.set === set));
  $('list').innerHTML = rows.map((r) => `<button type="button" data-id="${esc(r.id)}" aria-pressed="${!!cur && cur.id === r.id}">${esc(r.n)}<small>${esc(tidy(r))}</small><em>${esc(r.e)}</em></button>`).join('') || '<p class="status" style="padding:12px">Nothing matches. Try “radical”, “SN2” or “Claisen”.</p>';
}
const tidy = (r) => (r.set === 'rgd1' ? r.d.replace(/^RGD1 (\w+)\|.*\|b(\S+?)f(\S+)$/, (_, o, b, f) => `${o === 'open' ? 'radical' : 'closed-shell'} step, ${b} bonds break, ${f} form`) : r.d.replace(' · explicit vs implicit H', ''));

// ------------------------------------------------------------ wiring
const grow = () => { const t = $('smi'); t.style.height = 'auto'; t.style.height = Math.min(180, Math.max(42, t.scrollHeight)) + 'px'; };
let filename = null;
function wire() {
  $('chips').insertAdjacentHTML('afterbegin', FIRST.map(([id, n]) => `<button type="button" class="chip" data-r="${id}" aria-pressed="false">${n}</button>`).join(''));
  $('chips').addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) { $('v3d').hidden = true; if (view === 'plain') view = 'arrows'; show(rowOf(b.dataset.r)); } });
  $('fmt').innerHTML = FORMATS.map(([v, n]) => `<option value="${v}">${v === 'auto' ? 'Work it out for me' : esc(n)}</option>`).join('');
  $('ask').addEventListener('submit', (e) => { e.preventDefault(); bring($('smi').value, $('fmt').value, filename); });
  $('smi').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('ask').requestSubmit(); } });
  $('smi').addEventListener('input', () => { filename = null; grow(); });
  $('smi').addEventListener('focus', () => { $('smi').select(); loadRDKit().catch(() => {}); }); // someone about to type will need the engine
  const read = async (f) => { if (!f) return; filename = f.name; $('smi').value = await f.text(); grow(); $('fmt').value = 'auto'; bring($('smi').value, 'auto', f.name); };
  $('file').addEventListener('change', (e) => { read(e.target.files[0]); e.target.value = ''; });
  const st = $('stage');
  st.addEventListener('dragover', (e) => e.preventDefault()); st.addEventListener('drop', (e) => { if (e.dataTransfer.files[0]) { e.preventDefault(); read(e.dataTransfer.files[0]); } });
  $('view').addEventListener('click', (e) => { const b = e.target.closest('[data-view]'); if (b) { view = b.dataset.view; if (cur.kind === 'rxn') cur.plainFirst = view === 'plain'; draw(true); } });
  $('replay').addEventListener('click', () => { draw(false); playArrows(canvas().querySelector('svg'), { wait: 60 }); });
  $('go').addEventListener('click', () => { if (play.on) { play.on = false; cancelAnimationFrame(play.raf); playFrame(); } else start(); });
  $('t').addEventListener('input', (e) => { play.on = false; cancelAnimationFrame(play.raf); play.t = +e.target.value / 200; playFrame(); });
  $('style').addEventListener('change', (e) => { style = e.target.value; setDrawStyle(style); if (cur) { draw(false); if (tab === 'center') closer(); } });
  $('maps').addEventListener('change', (e) => { maps = e.target.checked; if (cur) { draw(false); if (tab === 'center') closer(); } });
  $('elec').addEventListener('change', (e) => { electrons = e.target.checked; if (cur) draw(false); });
  $('pop-save').addEventListener('click', (e) => { const b = e.target.closest('[data-out]'); if (b) { if (cur) OUT[b.dataset.out](); $('save').click(); $('save').focus(); } });
  $('tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; closer(); } });
  $('tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const b = [...$('tabs').children], i = b.findIndex((x) => x.dataset.tab === tab); tab = b[(i + (e.key === 'ArrowRight' ? 1 : b.length - 1)) % b.length].dataset.tab; closer(); $('tab-' + tab).focus();
  });
  $('tab-body').addEventListener('click', (e) => {
    const s = e.target.closest('[data-src]'), n = e.target.closest('[data-k]');
    if (s) { source = s.dataset.src; if (view === 'plain') view = 'arrows'; draw(true); closer(); $('tab-body').querySelector(`[data-src="${source}"]`).focus(); }
    if (n) { k = +n.dataset.k; closer(); }
  });
  $('tab-body').addEventListener('change', (e) => { if (e.target.matches('[data-rest]')) { rest = e.target.checked ? 'r' : 'whole'; closer(); } });
  $('all').addEventListener('click', () => { sheet(); $('sheet').showModal(); $('find').focus(); });
  $('sets').addEventListener('click', (e) => { const b = e.target.closest('[data-set]'); if (b) { set = b.dataset.set; $('find').value = ''; sheet(); $('list').scrollTop = 0; } });
  $('find').addEventListener('input', sheet);
  $('list').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (!b) return; $('sheet').close(); $('v3d').hidden = true; const id = b.dataset.id; if (view === 'plain') view = 'arrows'; show(rowOf(id) || GAL.molecules.filter((m) => 'mol:' + m.name === id).map(molRow)[0]); });
  $('sheet').addEventListener('click', (e) => { if (e.target === $('sheet') || e.target.closest('[data-close]')) $('sheet').close(); });
  let w = innerWidth, rt = 0; window.addEventListener('resize', () => { if (innerWidth === w) return; w = innerWidth; clearTimeout(rt); rt = setTimeout(() => { grow(); if (cur) { draw(false); if (tab === 'center') closer(); } }, 160); });
}
// old links into the one-page version
const MOVED = { networks: 'networks.html', benchmark: 'benchmark.html', run: 'about.html#code', why: 'about.html#others', credits: 'about.html#credits', writing: '../blog/', pages: '#more' }, old = MOVED[location.hash.slice(1)];
if (old) location.replace(old); else { wire(); boot(); }
