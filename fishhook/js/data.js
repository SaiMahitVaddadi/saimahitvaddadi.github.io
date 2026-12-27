// Data page: the Hugging Face collection, read from hf_datasets/ by site/build_data.py.
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const TIER = { 1: ['p1', '1 · public'], 2: ['p2', '2 · gated'], 3: ['p3', '3 · private'] };
const mb = (b) => (b ? (b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`) : '');
const isBuilt = (r) => r.bytes > 0;

let D;
const sortState = { dt: { k: 'tier', dir: 1 }, sv: { k: 'Class', dir: 1 } };

(async () => {
  D = await (await fetch('data/datasets.json')).json();
  $('dt-note').textContent = D.note;
  tiers(); folders(); spaces(); survey();
})();

function tiers() {
  const by = (t) => D.tiers.filter((r) => r.tier === t);
  const desc = {
    1: 'Open licenses. Use them, and give credit.',
    2: 'No license, or one with limits. You accept the terms first.',
    3: 'Can’t be shared. Only the scripts are kept.',
  };
  const has = [1, 2, 3].filter((t) => by(t).length); // the public copy lists open datasets only
  if (has.length === 1) $('dt-tier').closest('label').hidden = true;
  $('dt-tiers').innerHTML = has.map((t) => {
    const rs = by(t), built = rs.filter(isBuilt).length;
    return `<div class="dt-tier t${t}"><div class="n">${rs.length}</div><h3>${['open', 'to ask for', 'private'][t - 1]} dataset${rs.length === 1 ? '' : 's'}</h3><p>${desc[t]} ${built} ready${rs.length - built ? `, ${rs.length - built} need a download first` : ''}.</p></div>`;
  }).join('');
}

function sortRows(rows, st) {
  return [...rows].sort((a, b) => {
    const x = a[st.k], y = b[st.k];
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), undefined, { numeric: true });
    return c * st.dir;
  });
}
function header(cols, st, id) {
  return `<thead><tr>${cols.map(([k, l]) => `<th data-k="${esc(k)}" data-t="${id}" aria-sort="${st.k === k ? (st.dir > 0 ? 'ascending' : 'descending') : 'none'}" scope="col">${esc(l)}</th>`).join('')}</tr></thead>`;
}
function bindSort(table, id, redraw) {
  table.onclick = (e) => { const th = e.target.closest('th[data-k]'); if (!th) return; const st = sortState[id]; st.dir = st.k === th.dataset.k ? -st.dir : 1; st.k = th.dataset.k; redraw(); };
}

function folders() {
  const draw = () => {
    const q = $('dt-q').value.trim().toLowerCase(), t = $('dt-tier').value, b = $('dt-built').value;
    const rows = D.tiers.filter((r) => (!t || String(r.tier) === t) && (!b || (b === 'built') === isBuilt(r)) &&
      (!q || [r.folder, r.licence, r.what, r.pretty_name].join(' ').toLowerCase().includes(q)));
    const cols = [['tier', 'Tier'], ['pretty_name', 'Dataset'], ['what', 'What is in it'], ['licence', 'License'], ['links', 'Source'], ['bytes', 'Status'], ['folder', 'Folder']];
    const st = sortState.dt;
    $('dt-table').innerHTML = header(cols, st, 'dt') + `<tbody>${sortRows(rows, st).map((r) => `<tr>
      <td><span class="pill ${TIER[r.tier][0]}">${TIER[r.tier][1]}</span></td>
      <td><b style="font-family:var(--disp)">${esc(r.pretty_name || r.folder)}</b></td>
      <td>${esc(r.what)}</td>
      <td>${esc(r.licence)}${r.gated ? ' · <i>gated</i>' : ''}</td>
      <td>${(r.links || []).filter((l) => !/huggingface\.co\/(settings|docs)/.test(l)).slice(0, 2).map((l) => `<a href="${esc(l)}" rel="noopener">${esc(l.replace(/^https?:\/\//, '').slice(0, 34))}</a>`).join('<br>')}</td>
      <td>${isBuilt(r) ? `<span class="built">ready</span> · ${mb(r.bytes)}` : `<span class="script">${esc(r.data || 'needs a download')}</span>`}</td>
      <td class="mono">${esc(r.folder)}</td>
    </tr>`).join('')}</tbody>`;
    $('dt-count').textContent = `${rows.length} of ${D.tiers.length}`;
  };
  ['dt-q', 'dt-tier', 'dt-built'].forEach((id) => $(id).addEventListener('input', draw));
  bindSort($('dt-table'), 'dt', draw);
  draw();
}

function spaces() {
  $('sp-table').innerHTML = `<thead><tr><th>Space</th><th>Model</th><th>License</th><th>Status</th></tr></thead><tbody>${D.spaces.map((s) => {
    const ok = /tested here/i.test(s.status) && !/untested/i.test(s.status);
    return `<tr><td class="mono">${esc(s.Space)}</td><td>${esc(s.model)}</td><td>${esc(s.licence)}</td><td>${ok ? '<span class="built">tested</span>, ' : '<span class="script">untested</span>, '}${esc(s.status)}</td></tr>`;
  }).join('')}</tbody>`;
  $('sp-models').textContent = `Models: ${D.models.join(', ')}.`;
}

function survey() {
  const inv = D.inventory, classes = [...new Set(inv.map((r) => r.Class))];
  if (D.survey_doc) { $('sv-doc').href = D.survey_doc; $('sv-docwrap').hidden = false; }
  $('sv-class').innerHTML += classes.map((c) => `<option>${esc(c)}</option>`).join('');
  // tier mix per class
  const col = { 1: '#1B7A43', 2: '#E5A92F', 3: '#B33A1A' };
  $('sv-bars').innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px 24px;margin:10px 0">${classes.map((c) => {
    const rs = inv.filter((r) => r.Class === c);
    const tier = (r) => (String(r.Tier).trim().startsWith('3') ? 3 : String(r.Tier).trim().startsWith('2') ? 2 : 1);
    const n = [1, 2, 3].map((t) => rs.filter((r) => tier(r) === t).length);
    return `<div><div class="small"><b>${esc(c)}</b> · ${rs.length}</div><div class="dt-bar" title="tier 1 / 2 / 3: ${n.join(' / ')}">${n.map((k, i) => (k ? `<span style="flex:${k};background:${col[i + 1]}"></span>` : '')).join('')}</div></div>`;
  }).join('')}</div><p class="small" style="color:var(--muted)">Green: open. Amber: unclear or asks you first. Red: can’t be shared.</p>`;
  const draw = () => {
    const q = $('sv-q').value.trim().toLowerCase(), c = $('sv-class').value;
    const rows = inv.filter((r) => (!c || r.Class === c) && (!q || Object.values(r).join(' ').toLowerCase().includes(q)));
    const cols = D.inventory_columns.map((k) => [k, k === 'Licence' ? 'License' : k]);
    $('sv-table').innerHTML = header(cols, sortState.sv, 'sv') + `<tbody>${sortRows(rows, sortState.sv).map((r) => `<tr>${D.inventory_columns.map((k) => `<td>${esc(r[k])}</td>`).join('')}</tr>`).join('')}</tbody>`;
    $('sv-count').textContent = `${rows.length} of ${inv.length}`;
  };
  ['sv-q', 'sv-class'].forEach((id) => $(id).addEventListener('input', draw));
  bindSort($('sv-table'), 'sv', draw);
  draw();
}
